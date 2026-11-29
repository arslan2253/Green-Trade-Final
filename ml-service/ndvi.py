"""
Real NDVI computation via Google Earth Engine + Sentinel-2 satellite imagery.
Includes historical time-series for bamboo age verification.
"""

import os
import json
from datetime import datetime, timedelta

import ee
from dotenv import load_dotenv

load_dotenv()

_initialized = False
_init_error = None


class EarthEngineNotConfigured(Exception):
    pass


def _try_init():
    global _initialized, _init_error
    if _initialized:
        return
    if _init_error is not None:
        raise EarthEngineNotConfigured(_init_error)

    key_path = os.path.join(os.path.dirname(__file__), "earth-engine-key.json")
    project_id = os.getenv("EE_PROJECT_ID")

    if not os.path.exists(key_path):
        _init_error = (
            "Earth Engine not configured: earth-engine-key.json not found in "
            "ml-service/. See docs/EARTH_ENGINE_SETUP.md."
        )
        raise EarthEngineNotConfigured(_init_error)

    if not project_id:
        _init_error = (
            "Earth Engine not configured: EE_PROJECT_ID missing from ml-service/.env."
        )
        raise EarthEngineNotConfigured(_init_error)

    try:
        with open(key_path) as f:
            key_data = json.load(f)
        service_account = key_data["client_email"]
        credentials = ee.ServiceAccountCredentials(service_account, key_path)
        ee.Initialize(credentials, project=project_id)
        _initialized = True
    except Exception as e:
        _init_error = f"Earth Engine initialization failed: {e}"
        raise EarthEngineNotConfigured(_init_error)


def get_ndvi_for_polygon(coordinates):
    _try_init()

    region = ee.Geometry.Polygon([coordinates])

    end_date = datetime.utcnow()
    start_date = end_date - timedelta(days=15)

    collection = (
        ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
        .filterBounds(region)
        .filterDate(start_date.strftime("%Y-%m-%d"), end_date.strftime("%Y-%m-%d"))
        .filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", 20))
        .sort("CLOUDY_PIXEL_PERCENTAGE")
    )

    image = collection.first()
    if image is None:
        raise RuntimeError(
            "No low-cloud Sentinel-2 imagery found for this area in the last 90 days."
        )

    ndvi_image = image.normalizedDifference(["B8", "B4"])

    stats = ndvi_image.reduceRegion(
        reducer=ee.Reducer.mean(),
        geometry=region,
        scale=10,
        maxPixels=1e9,
    )

    value = stats.get("nd").getInfo()
    if value is None:
        raise RuntimeError("Earth Engine returned no NDVI value for this region.")

    return float(value)


def get_ndvi_history_for_polygon(coordinates, years_back=5):
    """
    Pull NDVI readings at ~6-month intervals for the past `years_back` years.

    Returns a list of dicts: [{"date": "2023-06-01", "ndvi": 0.72, "available": True}, ...]

    For each 6-month window we pick the least-cloudy Sentinel-2 image and compute
    mean NDVI over the polygon. If no imagery is available for a window (clouds,
    off-season), the reading is marked available=False so the caller can skip it.
    """
    _try_init()

    region = ee.Geometry.Polygon([coordinates])

    # Build a list of target dates from oldest to newest at 6-month steps
    now = datetime.utcnow()
    total_months = years_back * 12
    target_dates = []
    for m in range(total_months, -1, -6):
        target = now - timedelta(days=m * 30)
        target_dates.append(target)

    readings = []

    for i, target_date in enumerate(target_dates):
        # Search a 45-day window centered on the target date
        window_start = target_date - timedelta(days=45)
        window_end = target_date + timedelta(days=45)

        # Don't go into the future
        if window_start > now:
            readings.append({
                "date": target_date.strftime("%Y-%m-%d"),
                "ndvi": None,
                "available": False,
            })
            continue

        if window_end > now:
            window_end = now

        try:
            collection = (
                ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
                .filterBounds(region)
                .filterDate(
                    window_start.strftime("%Y-%m-%d"),
                    window_end.strftime("%Y-%m-%d"),
                )
                .filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", 30))
                .sort("CLOUDY_PIXEL_PERCENTAGE")
            )

            image = collection.first()

            if image is None:
                readings.append({
                    "date": target_date.strftime("%Y-%m-%d"),
                    "ndvi": None,
                    "available": False,
                })
                continue

            ndvi_image = image.normalizedDifference(["B8", "B4"])

            stats = ndvi_image.reduceRegion(
                reducer=ee.Reducer.mean(),
                geometry=region,
                scale=10,
                maxPixels=1e9,
            )

            value = stats.get("nd").getInfo()

            if value is None:
                readings.append({
                    "date": target_date.strftime("%Y-%m-%d"),
                    "ndvi": None,
                    "available": False,
                })
            else:
                readings.append({
                    "date": target_date.strftime("%Y-%m-%d"),
                    "ndvi": round(float(value), 4),
                    "available": True,
                })

        except Exception:
            # If a single time point fails, continue to the next
            readings.append({
                "date": target_date.strftime("%Y-%m-%d"),
                "ndvi": None,
                "available": False,
            })

    return readings