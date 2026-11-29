"""Run with python -m unittest test_carbon_price -v from ml-service."""
import hashlib
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import joblib
import numpy as np
import pandas as pd
from fastapi.testclient import TestClient

import carbon_price as price
from main import app
from train_carbon_price import DEFAULT_DATASET, load_dataset, metrics


class CarbonPriceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data, cls.dictionary = load_dataset(DEFAULT_DATASET)
        cls.model, cls.metadata = price.load_artifacts()
        cls.inputs = cls.data.iloc[0][price.FEATURES].to_dict()
        cls.client = TestClient(app)

    def test_exact_workbook_and_dictionary(self):
        self.assertEqual(len(self.data), 1500)
        self.assertEqual(hashlib.sha256(DEFAULT_DATASET.read_bytes()).hexdigest(),
                         '9f2ff102d5b827e431b5876c963eabbafb6487206c09213560082ca828aad526')
        params = self.dictionary.set_index('Toy parameter')['Value']
        for key, expected in {'Base price': 6, 'Age coefficient': .30, 'Age cap': 10,
                              'Density coefficient': .0004, 'Area coefficient': .02,
                              'pH penalty': .40, 'Rainfall coefficient': .001,
                              'Irrigation bonus': .50}.items():
            self.assertAlmostEqual(params[key], expected)

    def test_split_and_no_leakage(self):
        train = set(self.metadata['train_record_ids'])
        test = set(self.metadata['test_record_ids'])
        self.assertEqual((len(train), len(test)), (1200, 300))
        self.assertFalse(train & test)
        self.assertEqual(train | test, set(self.data.record_id))
        self.assertEqual(list(self.model.feature_names_in_), price.FEATURES)
        self.assertFalse(set(price.FEATURES) & set(price.EXCLUDED))
        transformed = self.model.named_steps['preprocess'].get_feature_names_out()
        self.assertFalse(any(f in name for name in transformed for f in price.EXCLUDED))
        best = min(self.metadata['candidates'], key=lambda n: self.metadata['candidates'][n]['cv_mae'])
        self.assertEqual(best, self.metadata['model_name'])

    def test_saved_pipeline_and_reported_holdout_metrics(self):
        model = joblib.load(price.ARTIFACT_DIR / 'pipeline.joblib')
        indexed = self.data.set_index('record_id')
        heldout = indexed.loc[self.metadata['test_record_ids']]
        actual = metrics(heldout[price.TARGET], model.predict(heldout[price.FEATURES]))
        for name, value in actual.items():
            self.assertAlmostEqual(value, self.metadata['metrics'][name], places=10)
        self.assertTrue(np.isfinite(model.predict(self.data[price.FEATURES])).all())

    def test_imputation_and_encoder_safety(self):
        row = dict(self.inputs)
        row[price.NUMERIC[0]] = np.nan
        row[price.CATEGORICAL[0]] = np.nan
        self.assertTrue(np.isfinite(self.model.predict(pd.DataFrame([row]))[0]))
        row[price.CATEGORICAL[0]] = 'Unknown species'
        self.assertTrue(np.isfinite(self.model.predict(pd.DataFrame([row]))[0]))

    def test_actual_row_prediction_and_contract(self):
        response = self.client.post('/carbon-price/predict', json=self.inputs)
        self.assertEqual(response.status_code, 200)
        body = response.json()
        expected = float(self.model.predict(pd.DataFrame([self.inputs]))[0])
        self.assertEqual(body['estimated_price_usd_per_tco2e'], expected)
        self.assertEqual(body['prediction_type'], 'estimated_current_price')
        self.assertEqual(body['data_type'], 'synthetic_prototype')
        self.assertEqual(body['currency'], 'USD')
        self.assertEqual(body['unit'], 'tCO2e')
        self.assertIn('synthetic', body['disclaimer'])
        self.assertFalse(any('forecast' in key for key in body))

    def test_numeric_validation(self):
        for field in price.NUMERIC:
            bounds = self.metadata['input_schema']['numeric'][field]
            for invalid in [None, '', 'abc', True, -1, 0, bounds['min'] - .01, bounds['max'] + .01]:
                with self.subTest(field=field, value=invalid):
                    result = self.client.post('/carbon-price/predict', json={**self.inputs, field: invalid})
                    self.assertEqual(result.status_code, 422)
                    self.assertIn(field, result.json()['detail'])
            for value in [float('nan'), float('inf')]:
                with self.assertRaises(ValueError):
                    price.validate_inputs({**self.inputs, field: value}, self.metadata['input_schema'])

    def test_missing_extra_unknown_categories(self):
        for field in price.FEATURES:
            row = dict(self.inputs)
            del row[field]
            self.assertEqual(self.client.post('/carbon-price/predict', json=row).status_code, 422)
        for field in price.CATEGORICAL:
            for value in ['', 'Unknown', None, 3]:
                self.assertEqual(self.client.post('/carbon-price/predict', json={**self.inputs, field: value}).status_code, 422)
        for field in price.EXCLUDED:
            self.assertEqual(self.client.post('/carbon-price/predict', json={**self.inputs, field: 1}).status_code, 422)

    def test_observed_boundaries_and_schema(self):
        self.assertEqual(self.client.get('/carbon-price/schema').status_code, 200)
        for field, bounds in self.metadata['input_schema']['numeric'].items():
            for value in bounds.values():
                self.assertEqual(self.client.post('/carbon-price/predict', json={**self.inputs, field: value}).status_code, 200)

    def test_missing_artifacts_returns_503(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(price, 'ARTIFACT_DIR', Path(tmp)):
            price.load_artifacts.cache_clear()
            for method, url in [('post', '/carbon-price/predict'), ('get', '/carbon-price/schema')]:
                response = getattr(self.client, method)(url, **({'json': self.inputs} if method == 'post' else {}))
                self.assertEqual(response.status_code, 503)
                self.assertNotIn('Traceback', response.text)
        price.load_artifacts.cache_clear()

    def test_inference_failure_is_sanitized(self):
        with patch.object(price, 'load_artifacts', side_effect=RuntimeError('private path')):
            self.assertEqual(self.client.post('/carbon-price/predict', json=self.inputs).status_code, 503)
        with patch.object(self.model, 'predict', side_effect=RuntimeError('private path')):
            with patch.object(price, 'load_artifacts', return_value=(self.model, self.metadata)):
                result = self.client.post('/carbon-price/predict', json=self.inputs)
                self.assertEqual(result.status_code, 500)
                self.assertNotIn('private path', result.text)

    def test_existing_ml_routes(self):
        self.assertEqual(self.client.get('/health').status_code, 200)
        result = self.client.post('/predict', json={'bamboo_species': 'Moso', 'density_per_acre': 400,
                                                    'age_years': 3, 'area_acres': 5})
        self.assertEqual(result.status_code, 200)
        self.assertIn('sequestration_estimate_tons', result.json())
        self.assertIn('/ndvi', self.client.get('/openapi.json').json()['paths'])


if __name__ == '__main__':
    unittest.main()
