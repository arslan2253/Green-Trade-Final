"""Reproducible model selection on the supplied workbook; no generated rows or targets."""
import argparse
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
import scipy
import openpyxl
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import ExtraTreesRegressor, RandomForestRegressor, GradientBoostingRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import KFold, cross_validate, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler, SplineTransformer

from carbon_price import NUMERIC, CATEGORICAL, FEATURES, TARGET, EXCLUDED, ARTIFACT_DIR, DISCLAIMER

SEED = 42
DEFAULT_DATASET = Path(__file__).resolve().parent / 'data' / 'GreenTrade-1500 (1).xlsx'


def load_dataset(path):
    data = pd.read_excel(path, sheet_name='Synthetic data', engine='openpyxl')
    dictionary = pd.read_excel(path, sheet_name='Data dictionary', engine='openpyxl')
    if len(data) != 1500 or not set(FEATURES + EXCLUDED).issubset(data.columns):
        raise ValueError('Expected the supplied 1,500-row workbook and its original columns.')
    if not data['is_synthetic'].eq(True).all() or not data['record_id'].is_unique:
        raise ValueError('Dataset provenance or record IDs do not match the expected data.')
    if data[TARGET].isna().any() or not np.isfinite(data[TARGET]).all():
        raise ValueError('Missing/nonfinite target; targets will not be changed or imputed.')
    for field in NUMERIC:
        if not pd.api.types.is_numeric_dtype(data[field]) or np.isinf(data[field]).any():
            raise ValueError(f'Invalid numerical column: {field}')
    return data, dictionary


def pipeline(estimator, splines=False):
    numeric_steps = [('impute', SimpleImputer(strategy='median'))]
    if splines:
        numeric_steps.append(('splines', SplineTransformer(n_knots=5, degree=3, include_bias=False)))
    numeric_steps.append(('scale', StandardScaler()))
    preprocess = ColumnTransformer([
        ('numeric', Pipeline(numeric_steps), NUMERIC),
        ('categorical', Pipeline([
            ('impute', SimpleImputer(strategy='most_frequent')),
            ('onehot', OneHotEncoder(handle_unknown='ignore', sparse_output=False)),
        ]), CATEGORICAL),
    ], remainder='drop')
    return Pipeline([('preprocess', preprocess), ('regressor', estimator)])


def metrics(y, predicted):
    return {'mae': float(mean_absolute_error(y, predicted)),
            'rmse': float(np.sqrt(mean_squared_error(y, predicted))),
            'r2': float(r2_score(y, predicted))}


def train(dataset, output):
    data, dictionary = load_dataset(dataset)
    X, y = data[FEATURES], data[TARGET]
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=SEED)
    candidates = {
        'Ridge': pipeline(Ridge(alpha=10)),
        'SplineRidge': pipeline(Ridge(alpha=10), splines=True),
        'RandomForest': pipeline(RandomForestRegressor(n_estimators=200, min_samples_leaf=5,
                                                       random_state=SEED, n_jobs=1)),
        'ExtraTrees': pipeline(ExtraTreesRegressor(n_estimators=200, min_samples_leaf=5,
                                                  random_state=SEED, n_jobs=1)),
        'GradientBoosting': pipeline(GradientBoostingRegressor(n_estimators=150, max_depth=2,
                                                               learning_rate=0.05, random_state=SEED)),
    }
    results = {}
    cv = KFold(n_splits=5, shuffle=True, random_state=SEED)
    for name, model in candidates.items():
        scores = cross_validate(model, X_train, y_train, cv=cv, n_jobs=1,
                                scoring={'mae': 'neg_mean_absolute_error',
                                         'rmse': 'neg_root_mean_squared_error', 'r2': 'r2'})
        results[name] = {'cv_mae': float(-scores['test_mae'].mean()),
                         'cv_rmse': float(-scores['test_rmse'].mean()),
                         'cv_r2': float(scores['test_r2'].mean()),
                         'cv_mae_std': float(scores['test_mae'].std())}
        print(name, results[name], flush=True)
    selected = min(results, key=lambda name: results[name]['cv_mae'])
    # The selection is fixed BEFORE inspecting the test set. No tuning on test scores.
    for name, model in candidates.items():
        model.fit(X_train, y_train)
        results[name]['test'] = metrics(y_test, model.predict(X_test))
    model = candidates[selected]
    schema = {
        'numeric': {f: {'min': float(data[f].min()), 'max': float(data[f].max())} for f in NUMERIC},
        'categorical': {f: sorted(data[f].dropna().unique().tolist()) for f in CATEGORICAL},
    }
    metadata = {
        'model_version': '1.0.0', 'model_name': selected, 'dataset': dataset.name,
        'dataset_sha256': hashlib.sha256(dataset.read_bytes()).hexdigest(),
        'sheet': 'Synthetic data', 'records': len(data), 'training_size': len(X_train),
        'testing_size': len(X_test), 'train_test_split': '80/20', 'random_seed': SEED,
        'features': FEATURES, 'excluded_predictors': EXCLUDED, 'target': TARGET,
        'data_type': 'synthetic', 'prediction_type': 'estimated_current_price',
        'trained_at': datetime.now(timezone.utc).isoformat(), 'sklearn_version': sklearn.__version__,
        'runtime_versions': {'scikit-learn': sklearn.__version__, 'numpy': np.__version__,
                             'scipy': scipy.__version__, 'pandas': pd.__version__,
                             'joblib': joblib.__version__, 'openpyxl': openpyxl.__version__},
        'metrics': results[selected]['test'], 'candidates': results,
        'selection': 'Lowest mean MAE in 5-fold cross-validation on the 1200 training rows only.',
        'artifact_training_records': len(X_train), 'input_schema': schema,
        'input_policy': 'Observed feature minima/maxima and categorical domain; no target-derived constraints.',
        'missing_values': data[FEATURES].isna().sum().to_dict(), 'disclaimer': DISCLAIMER,
        'train_record_ids': data.loc[X_train.index, 'record_id'].tolist(),
        'test_record_ids': data.loc[X_test.index, 'record_id'].tolist(),
    }
    output.mkdir(parents=True, exist_ok=True)
    joblib.dump(model, output / 'pipeline.joblib', compress=3)
    (output / 'metadata.json').write_text(json.dumps(metadata, indent=2), encoding='utf-8')
    (output / 'test_row.json').write_text(data.iloc[0][FEATURES].to_json(indent=2), encoding='utf-8')
    # Preserve the actual dictionary as provenance, not executable prediction logic.
    (output / 'data_dictionary.json').write_text(dictionary.to_json(orient='records', indent=2), encoding='utf-8')
    rows = ['| Model | CV MAE | CV RMSE | CV R² | Test MAE | Test RMSE | Test R² |',
            '|---|---:|---:|---:|---:|---:|---:|']
    for name, r in results.items():
        t = r['test']
        rows.append(f"| {name} | {r['cv_mae']:.4f} | {r['cv_rmse']:.4f} | {r['cv_r2']:.4f} | {t['mae']:.4f} | {t['rmse']:.4f} | {t['r2']:.4f} |")
    report = f'''# Current carbon-credit price model evaluation

Dataset: `{dataset.name}`, sheet `Synthetic data`, {len(data)} unmodified records.
SHA-256: `{metadata['dataset_sha256']}`.
Training: {len(X_train)} rows. Held-out testing: {len(X_test)} rows. Random seed: {SEED}.
Features: {', '.join(FEATURES)}.
Target: `{TARGET}` (USD/tCO2e).
Excluded predictors: {', '.join(EXCLUDED)}.

Selected model: **{selected}** by lowest training-only 5-fold CV MAE.
All candidates use median numeric imputation and most-frequent categorical imputation,
with one-hot encoding inside each fitted pipeline. SplineRidge learns additive spline
relationships with regularization; it contains no dictionary coefficients or pricing formula.
All preprocessing is fitted within each training fold. The test set did not select the model.
The saved pipeline remains fitted on 1,200 training rows, so these holdout scores describe
the deployed artifact. All 1,500 supplied records participate in training or held-out evaluation.

{chr(10).join(rows)}

MAE and RMSE are USD/tCO2e; R² is dimensionless. {DISCLAIMER}
These scores measure recovery of the supplied synthetic relationship, not real market accuracy.
The dictionary describes arbitrary base/species, age, density, area, pH, rainfall and irrigation
contributions plus uniform noise of roughly ±$2. The noise is excluded from predictors and
limits achievable generalization. District and soil texture do not enter the documented rule.
The actual dictionary is preserved in `data_dictionary.json`.

Input validation uses observed feature ranges and category vocabulary. This domain contract
uses no target information; encoders and imputers still learn exclusively from training folds.
Unknown categories are rejected at the API, even though the encoder safely supports them.
There are no observed market prices or temporal observations in this workbook.
No future-price functionality is implemented.
'''
    (output / 'evaluation.md').write_text(report, encoding='utf-8')
    print(json.dumps({'selected': selected, 'test': metadata['metrics'], 'artifact': str(output)}, indent=2))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--dataset', type=Path, default=DEFAULT_DATASET)
    parser.add_argument('--output', type=Path, default=ARTIFACT_DIR)
    args = parser.parse_args()
    train(args.dataset, args.output)
