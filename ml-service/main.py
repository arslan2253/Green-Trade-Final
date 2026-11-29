"""
GreenTrade ML Service - Carbon Sequestration Prediction + NDVI Check
"""

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from typing import List, Tuple, Optional

from ndvi import get_ndvi_for_polygon, get_ndvi_history_for_polygon, EarthEngineNotConfigured
from carbon_price import router as carbon_price_router

app = FastAPI(title="GreenTrade ML Service", version="0.3.0")
app.include_router(carbon_price_router)


class PredictionRequest(BaseModel):
    bamboo_species: str
    density_per_acre: int = Field(..., gt=0)
    age_years: float = Field(..., ge=0)
    area_acres: float = Field(..., gt=0)


class PredictionResponse(BaseModel):
    sequestration_estimate_tons: float
    note: str


class NdviRequest(BaseModel):
    coordinates: List[Tuple[float, float]]


class NdviResponse(BaseModel):
    ndvi_value: float
    source: str
    note: str


class NdviHistoryRequest(BaseModel):
    coordinates: List[Tuple[float, float]]
    years_back: int = Field(default=5, ge=1, le=10)


class NdviReading(BaseModel):
    date: str
    ndvi: Optional[float] = None
    available: bool


class NdviHistoryResponse(BaseModel):
    readings: List[NdviReading]
    source: str
    note: str


PLACEHOLDER_RATES = {
    "moso": 8.5,
    "guadua": 7.2,
    "bambusa vulgaris": 6.0,
    "default": 6.5,
}


@app.get("/health")
def health():
    return {"status": "ok", "service": "greentrade-ml-service"}


@app.post("/predict", response_model=PredictionResponse)
def predict(req: PredictionRequest):
    species_key = req.bamboo_species.strip().lower()
    base_rate = PLACEHOLDER_RATES.get(species_key, PLACEHOLDER_RATES["default"])

    density_factor = min(req.density_per_acre / 500, 1.5)
    age_factor = min(req.age_years / 5, 1.2)

    estimate = base_rate * req.area_acres * density_factor * (0.5 + age_factor)

    return PredictionResponse(
        sequestration_estimate_tons=round(estimate, 2),
        note=(
            "Placeholder formula, not a trained model yet. "
            "Replace with a scikit-learn regression trained on real bamboo "
            "growth data before using these numbers in your final report/demo."
        ),
    )


@app.post("/ndvi", response_model=NdviResponse)
def ndvi(req: NdviRequest):
    try:
        value = get_ndvi_for_polygon(req.coordinates)
        return NdviResponse(
            ndvi_value=round(value, 3),
            source="earth_engine_sentinel2",
            note="Real satellite reading (Sentinel-2, most recent low-cloud composite).",
        )
    except EarthEngineNotConfigured as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"NDVI lookup failed: {e}")


@app.post("/ndvi-history", response_model=NdviHistoryResponse)
def ndvi_history(req: NdviHistoryRequest):
    """
    Pull NDVI readings at 6-month intervals for the past N years.
    Used by the verification engine to check if the claimed bamboo age
    is consistent with the satellite vegetation timeline.
    """
    try:
        readings = get_ndvi_history_for_polygon(req.coordinates, req.years_back)
        return NdviHistoryResponse(
            readings=[NdviReading(**r) for r in readings],
            source="earth_engine_sentinel2",
            note=(
                f"Historical NDVI time series ({len(readings)} readings at ~6-month intervals "
                f"over {req.years_back} years). Used to verify claimed bamboo age against "
                f"actual vegetation establishment timeline."
            ),
        )
    except EarthEngineNotConfigured as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"NDVI history lookup failed: {e}")