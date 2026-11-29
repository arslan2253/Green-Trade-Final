// ============================================================
// Verification Engine
// ============================================================
// Computes a 0-100 confidence score for a land plot submission from
// multiple independent signals, and produces:
//   - flagReasons  : serious issues → status = 'flagged', admin must review
//   - warningReasons: advisory notes → status stays 'pending', admin sees them
//
// Signals used:
//   1. CNIC match        - does the farmer's CNIC match the land record?          → FLAG
//   2. Boundary check    - is the farmer's drawn polygon inside the land record?  → FLAG
//   3. Area check        - is the drawn area smaller than the registered area?    → WARNING only
//                          (farmer may only have bamboo on part of their land)
//   4. NDVI check        - real Google Earth Engine (Sentinel-2) or simulated     → FLAG
//   5. Duplicate claim   - same land claimed by a different account?              → FLAG
// ============================================================

const crypto = require('crypto');

const ACRE_TO_M2 = 4046.8564224;
const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:8000';

/**
 * Shoelace formula for polygon area, using a simple planar approximation
 * (degrees -> meters via local latitude scale factor). Accurate enough
 * for small land plots like these; a production system would use a
 * proper geodesic library for very large or high-latitude parcels.
 */
function shoelaceAreaAcres(geojsonPolygon, refLat) {
  const ring = geojsonPolygon.coordinates[0];
  const metersPerDegLat = 111320;
  const metersPerDegLng = 111320 * Math.cos((refLat * Math.PI) / 180);

  const pts = ring.map(([lng, lat]) => [lng * metersPerDegLng, lat * metersPerDegLat]);

  let area = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    area += x1 * y2 - x2 * y1;
  }
  const areaM2 = Math.abs(area) / 2;
  return areaM2 / ACRE_TO_M2;
}

/**
 * Ray-casting point-in-polygon test.
 * point = [lng, lat], ring = [[lng, lat], ...]
 */
function pointInPolygon(point, ring) {
  const [px, py] = point;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Returns true if ALL vertices of the drawn polygon sit inside
 * (or on the edge of) the land record boundary polygon.
 * We test every drawn vertex against the land boundary ring.
 */
function isPolygonInsideBoundary(drawnGeoJson, boundaryGeoJson) {
  const boundaryRing = boundaryGeoJson.coordinates[0];
  const drawnRing    = drawnGeoJson.coordinates[0];
  // Skip the closing repeated point
  const pointsToTest = drawnRing.slice(0, drawnRing.length - 1);
  return pointsToTest.every(pt => pointInPolygon(pt, boundaryRing));
}

/** Deterministic pseudo-random in [0, 1) from a string seed. */
function seededRandom(seedStr) {
  const hash = crypto.createHash('sha256').update(seedStr).digest('hex');
  const intVal = parseInt(hash.slice(0, 8), 16);
  return intVal / 0xffffffff;
}

/**
 * FALLBACK ONLY - used if the real Earth Engine call (below) fails or
 * isn't configured yet. Deterministic per record_ref so results are
 * reproducible across repeated submissions/demos. One record (LR-0004)
 * is deliberately forced low so you have a guaranteed way to demonstrate
 * the NDVI-flag path even before/without Earth Engine set up.
 */
function simulateNdvi(landRecord) {
  if (landRecord.record_ref === 'LR-0004') {
    return 0.22;
  }
  const r = seededRandom(landRecord.record_ref);
  return Math.round((0.55 + r * 0.35) * 1000) / 1000;
}

/**
 * Tries the REAL Earth Engine NDVI check first (via ml-service). Falls
 * back to the simulated value if that call fails for any reason - ml-
 * service not running, Earth Engine not configured, network hiccup, etc.
 * Always returns { value, source } so the caller/admin can see which one
 * was actually used for this submission.
 */
async function getNdvi(landRecord, drawnBoundary) {
  // Use the farmer's drawn polygon if provided — it represents the actual
  // bamboo area they're claiming, so NDVI should reflect that specific area.
  // Fall back to the land record boundary if no polygon was drawn.
  const boundaryToCheck = (drawnBoundary && drawnBoundary.coordinates && drawnBoundary.coordinates[0])
    ? drawnBoundary
    : landRecord.boundary_geojson;

  const coordinates = boundaryToCheck.coordinates[0];

  try {
    const res = await fetch(`${ML_SERVICE_URL}/ndvi`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ coordinates }),
      signal: AbortSignal.timeout(15000), // Earth Engine calls can be slow
    });

    if (!res.ok) {
      throw new Error(`ml-service /ndvi returned ${res.status}`);
    }

    const data = await res.json();
    return { value: data.ndvi_value, source: 'earth_engine_sentinel2' };
  } catch (err) {
    console.warn(`Real NDVI check unavailable (${err.message}), using simulated fallback.`);
    return { value: simulateNdvi(landRecord), source: 'simulated_fallback' };
  }
}

// ────────────────────────────────────────────────────────────────────────────
// NDVI HISTORY ANALYSIS — bamboo age verification via satellite timeline
// ────────────────────────────────────────────────────────────────────────────
// Pulls NDVI readings at 6-month intervals and compares the vegetation
// establishment timeline against the farmer's claimed bamboo age.
//
// Detection logic:
//   1. Seasonal oscillation  → annual crop, not bamboo (FLAG)
//   2. Vegetation pre-exists claimed age → bamboo is older than claimed (WARNING)
//   3. Vegetation appeared after claimed planting date → bamboo younger than claimed (FLAG)
//   4. Timeline consistent with claim → pass silently
// ────────────────────────────────────────────────────────────────────────────

const SEASONAL_OSCILLATION_THRESHOLD = 0.25; // NDVI swing high→low > this = seasonal crop
const BARE_GROUND_THRESHOLD = 0.35;          // NDVI below this = bare/sparse ground
const ESTABLISHED_VEGETATION = 0.5;           // NDVI above this = established green cover

async function getNdviHistory(coordinates, claimedAgeYears) {
  // Pull enough history to see before the claimed planting date
  // e.g. if farmer claims 3-year bamboo, pull 5 years so we can see
  // the 2 years before planting plus the 3 claimed years.
  const yearsBack = Math.max(5, Math.ceil(claimedAgeYears) + 2);

  try {
    const res = await fetch(`${ML_SERVICE_URL}/ndvi-history`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ coordinates, years_back: yearsBack }),
      signal: AbortSignal.timeout(30000), // multiple EE calls, give it time
    });

    if (!res.ok) {
      throw new Error(`ml-service /ndvi-history returned ${res.status}`);
    }

    const data = await res.json();
    return {
      readings: data.readings || [],
      source: data.source || 'earth_engine_sentinel2',
      yearsBack,
    };
  } catch (err) {
    console.warn(`NDVI history unavailable (${err.message}), skipping age verification.`);
    return { readings: [], source: 'unavailable', yearsBack };
  }
}

/**
 * Analyzes NDVI history readings against the farmer's claimed bamboo age.
 *
 * @param {Array} readings  — [{date, ndvi, available}, ...] oldest→newest
 * @param {number} claimedAgeYears
 * @returns {{flags: Array<{text,key,params}>, warnings: Array<{text,key,params}>, consistent: boolean|null}}
 *   Each reason carries the English `text` plus a stable `key` (English template
 *   with {{placeholders}}) and `params`, so farmers can read it in their language.
 *   consistent: true = timeline matches claim, false = contradicts claim,
 *               null = insufficient data to tell
 */
function analyzeNdviTimeline(readings, claimedAgeYears) {
  const flags = [];
  const warnings = [];

  // Filter to only available readings
  const available = readings.filter(r => r.available && r.ndvi !== null);

  if (available.length < 4) {
    // Not enough satellite data to draw conclusions (common for remote/cloudy areas)
    return { flags, warnings, consistent: null, note: 'Insufficient historical NDVI data for age verification.' };
  }

  const now = new Date();
  const claimedPlantingDate = new Date(now);
  claimedPlantingDate.setFullYear(now.getFullYear() - Math.ceil(claimedAgeYears));

  // Split readings into "before claimed planting" and "after claimed planting"
  const beforePlanting = [];
  const afterPlanting = [];

  for (const r of available) {
    const readingDate = new Date(r.date);
    if (readingDate < claimedPlantingDate) {
      beforePlanting.push(r);
    } else {
      afterPlanting.push(r);
    }
  }

  // ── Check 1: Seasonal oscillation (indicates annual crop, not bamboo) ────
  // Bamboo, once established, maintains high NDVI year-round. Annual crops
  // (wheat, rice) show dramatic seasonal swings — high in growing season,
  // near-zero after harvest. We detect this by looking for large NDVI
  // swings between consecutive readings.
  let maxSwing = 0;
  for (let i = 1; i < available.length; i++) {
    const swing = Math.abs(available[i].ndvi - available[i - 1].ndvi);
    if (swing > maxSwing) maxSwing = swing;
  }

  // Also check for repeating high-low-high pattern across the full series
  let seasonalDrops = 0;
  for (let i = 2; i < available.length; i++) {
    const prev = available[i - 1].ndvi;
    const curr = available[i].ndvi;
    // A "drop" = NDVI falls below BARE_GROUND_THRESHOLD from a healthy reading
    if (prev > ESTABLISHED_VEGETATION && curr < BARE_GROUND_THRESHOLD) {
      seasonalDrops++;
    }
  }

  if (maxSwing > SEASONAL_OSCILLATION_THRESHOLD && seasonalDrops >= 1) {
    flags.push({
      text: `Seasonal vegetation pattern detected: NDVI shows dramatic swings (max change ${maxSwing.toFixed(2)} between readings) ` +
        `with ${seasonalDrops} drop(s) to near-bare ground. This pattern is characteristic of annual crops (wheat, rice) ` +
        `harvested and replanted, NOT perennial bamboo which maintains stable high NDVI year-round. ` +
        `The claimed land may not actually contain bamboo.`,
      key: 'Seasonal vegetation pattern detected: NDVI shows dramatic swings (max change {{swing}} between readings) with {{drops}} drop(s) to near-bare ground. This pattern is characteristic of annual crops (wheat, rice) harvested and replanted, NOT perennial bamboo which maintains stable high NDVI year-round. The claimed land may not actually contain bamboo.',
      params: { swing: maxSwing.toFixed(2), drops: seasonalDrops },
    });
  }

  // ── Check 2: Vegetation pre-exists the claimed planting date ─────────────
  // If the farmer claims 3-year-old bamboo but NDVI was already high 4-5
  // years ago, the vegetation is older than claimed — or it's not bamboo
  // at all (could be pre-existing forest). This is a warning, not a hard
  // flag, because the farmer might simply be wrong about the exact age
  // while the bamboo is still real.
  if (beforePlanting.length >= 2) {
    const avgBeforeNdvi = beforePlanting.reduce((s, r) => s + r.ndvi, 0) / beforePlanting.length;
    if (avgBeforeNdvi > ESTABLISHED_VEGETATION) {
      warnings.push({
        text: `Vegetation detected before claimed planting date: NDVI averaged ${avgBeforeNdvi.toFixed(2)} ` +
          `in the period before the claimed ${claimedAgeYears}-year bamboo age. The vegetation on this plot ` +
          `may be older than the farmer reported, or it may be pre-existing non-bamboo cover. ` +
          `Admin should verify the actual planting date with the farmer.`,
        key: 'Vegetation detected before claimed planting date: NDVI averaged {{avg}} in the period before the claimed {{age}}-year bamboo age. The vegetation on this plot may be older than the farmer reported, or it may be pre-existing non-bamboo cover. Admin should verify the actual planting date with the farmer.',
        params: { avg: avgBeforeNdvi.toFixed(2), age: claimedAgeYears },
      });
    }
  }

  // ── Check 3: Vegetation appeared AFTER the claimed planting date ────────
  // If the farmer claims 3-year-old bamboo but NDVI was bare ground 2 years
  // ago and only turned green 1 year ago, the bamboo is actually 1 year old,
  // not 3. This inflates the carbon estimate and is a serious fraud signal.
  if (afterPlanting.length >= 3) {
    // Find when vegetation first appeared (first reading above threshold)
    let firstGreenIdx = -1;
    let firstGreenDate = null;
    for (let i = 0; i < available.length; i++) {
      if (available[i].ndvi > ESTABLISHED_VEGETATION) {
        firstGreenIdx = i;
        firstGreenDate = new Date(available[i].date);
        break;
      }
    }

    if (firstGreenDate) {
      const monthsSinceGreen = (now - firstGreenDate) / (1000 * 60 * 60 * 24 * 30);
      const claimedMonths = claimedAgeYears * 12;

      // If vegetation only appeared recently but farmer claims older bamboo
      // Allow a 6-month tolerance for satellite detection delay
      if (monthsSinceGreen < claimedMonths - 6) {
        const discrepancy = Math.round((claimedMonths - monthsSinceGreen) / 12 * 10) / 10;
        flags.push({
          text: `Bamboo age inconsistency: satellite data shows vegetation first appeared ~${Math.round(monthsSinceGreen)} months ago, ` +
            `but the farmer claims ${claimedAgeYears} years (${Math.round(claimedMonths)} months). ` +
            `The bamboo appears to be ${discrepancy} year(s) younger than claimed. ` +
            `This would inflate the carbon sequestration estimate. ` +
            `Admin should confirm the actual planting date before approving.`,
          key: 'Bamboo age inconsistency: satellite data shows vegetation first appeared ~{{months}} months ago, but the farmer claims {{age}} years ({{claimedMonths}} months). The bamboo appears to be {{discrepancy}} year(s) younger than claimed. This would inflate the carbon sequestration estimate. Admin should confirm the actual planting date before approving.',
          params: { months: Math.round(monthsSinceGreen), age: claimedAgeYears, claimedMonths: Math.round(claimedMonths), discrepancy },
        });
      }
    }

    // ── Check 4: No vegetation appeared at all (bare ground throughout) ───
    const allReadingsLow = available.every(r => r.ndvi < BARE_GROUND_THRESHOLD);
    if (allReadingsLow) {
      flags.push({
        text: `No vegetation history: NDVI readings have consistently been below ${BARE_GROUND_THRESHOLD} ` +
          `across all ${available.length} historical readings. This plot appears to have been bare ground ` +
          `throughout the entire period, contradicting the claim of established bamboo.`,
        key: 'No vegetation history: NDVI readings have consistently been below {{threshold}} across all {{count}} historical readings. This plot appears to have been bare ground throughout the entire period, contradicting the claim of established bamboo.',
        params: { threshold: BARE_GROUND_THRESHOLD, count: available.length },
      });
    }
  }

  // ── Determine overall consistency ────────────────────────────────────────
  const consistent = flags.length === 0 && warnings.length === 0 ? true : (flags.length === 0 ? null : false);

  return { flags, warnings, consistent };
}

/**
 * Runs all verification checks and returns the combined result.
 * `pool` is passed in so the duplicate-claim check can query the DB.
 */
async function runVerification(pool, { farmerId, landRecord, cnicMatch, drawnBoundary = null, ageYears = null }) {
  const flagReasons    = [];   // serious → status = 'flagged' (English sentences, stored)
  const warningReasons = [];   // advisory → status stays 'pending' (English sentences, stored)
  const flagCodes      = [];   // same reasons as { key, params } for farmer-facing i18n
  const warningCodes   = [];
  // Push one reason into both the English list and the code list, keeping them index-aligned.
  const addReason = (list, codes, entry) => {
    const { text, key, params } = typeof entry === 'string' ? { text: entry, key: null, params: null } : entry;
    list.push(text);
    codes.push(key ? { key, params: params || {} } : null);
  };
  let score = 100;

  const hasDrawnPolygon = !!(drawnBoundary && drawnBoundary.coordinates && drawnBoundary.coordinates[0]);

  // --- 1. CNIC match (already computed by the route, just scored here) ---
  if (!cnicMatch) {
    score -= 50;
    addReason(flagReasons, flagCodes, {
      text: 'CNIC mismatch: this land is on file under a different CNIC than the one submitted.',
      key: 'CNIC mismatch: this land is on file under a different CNIC than the one submitted.',
    });
  }

  // --- 2. Boundary containment check (FLAG) ---
  // If the farmer drew a custom polygon, every vertex must sit inside the
  // registered land boundary. Drawing outside means they are claiming land
  // they don't own — that is a serious fraud signal.
  if (hasDrawnPolygon) {
    const inside = isPolygonInsideBoundary(drawnBoundary, landRecord.boundary_geojson);
    if (!inside) {
      score -= 40;
      addReason(flagReasons, flagCodes, {
        text: 'Boundary violation: one or more points of your drawn polygon fall outside the registered land boundary. ' +
          'You can only register bamboo within your own land parcel.',
        key: 'Boundary violation: one or more points of your drawn polygon fall outside the registered land boundary. You can only register bamboo within your own land parcel.',
      });
    }
  }

  // --- 3. Area check (WARNING only) ---
  // It is completely normal for a farmer to have bamboo on only part of
  // their land. A smaller drawn area is expected and is NOT a fraud signal.
  // We only warn if the drawn area is larger than the registered area
  // (which would mean they are overclaiming), or if no polygon was drawn
  // and the stored boundary doesn't match the registered figure.
  const polygonForArea = hasDrawnPolygon ? drawnBoundary : landRecord.boundary_geojson;
  const ringCoords     = polygonForArea.coordinates[0];
  const refLatDerived  = ringCoords.reduce((sum, [, lat]) => sum + lat, 0) / ringCoords.length;
  const calculatedAreaAcres = shoelaceAreaAcres(polygonForArea, refLatDerived);
  const registeredAreaAcres = parseFloat(landRecord.registered_area_acres);

  const areaDiffPct =
    registeredAreaAcres > 0
      ? ((calculatedAreaAcres - registeredAreaAcres) / registeredAreaAcres) * 100
      : 0;

  // Drawn area is notably LARGER than registered → warn (possible overclaim)
  if (areaDiffPct > 15) {
    score -= 10;
    addReason(warningReasons, warningCodes, {
      text: `Area note: the drawn area (${calculatedAreaAcres.toFixed(2)} acres) is larger than the registered land area ` +
        `(${registeredAreaAcres} acres) by ${areaDiffPct.toFixed(1)}%. Please confirm the boundary is correct.`,
      key: 'Area note: the drawn area ({{drawn}} acres) is larger than the registered land area ({{registered}} acres) by {{diff}}%. Please confirm the boundary is correct.',
      params: { drawn: calculatedAreaAcres.toFixed(2), registered: registeredAreaAcres, diff: areaDiffPct.toFixed(1) },
    });
  }
  // Drawn area is smaller → completely normal, just note it for the admin
  else if (areaDiffPct < -5 && hasDrawnPolygon) {
    addReason(warningReasons, warningCodes, {
      text: `Area note: farmer is registering ${calculatedAreaAcres.toFixed(2)} acres of bamboo out of ` +
        `${registeredAreaAcres} registered acres — the rest of the land may not have bamboo yet.`,
      key: 'Area note: farmer is registering {{drawn}} acres of bamboo out of {{registered}} registered acres — the rest of the land may not have bamboo yet.',
      params: { drawn: calculatedAreaAcres.toFixed(2), registered: registeredAreaAcres },
    });
  }

  const areaMatchPct = Math.max(0, 100 - Math.abs(areaDiffPct));

  // --- 4. NDVI check (FLAG) ---
  // The stored English sentence carries a "[source: …]" suffix for admins; the
  // farmer-facing key/params never include it (clients strip it from legacy text).
  const { value: ndviValue, source: ndviSource } = await getNdvi(landRecord, drawnBoundary);
  if (ndviValue < 0.4) {
    score -= 30;
    addReason(flagReasons, flagCodes, {
      text: `Low vegetation detected: NDVI reading is ${ndviValue.toFixed(2)} (healthy bamboo typically reads 0.6–0.9). ` +
        `No significant bamboo cover was detected in this area. [source: ${ndviSource}]`,
      key: 'Low vegetation detected: NDVI reading is {{ndvi}} (healthy bamboo typically reads 0.6–0.9). No significant bamboo cover was detected in this area.',
      params: { ndvi: ndviValue.toFixed(2) },
    });
  } else if (ndviValue < 0.55) {
    score -= 10;
    addReason(flagReasons, flagCodes, {
      text: `Borderline vegetation: NDVI reading is ${ndviValue.toFixed(2)}, which is lower than expected for healthy bamboo. ` +
        `Admin should verify on-ground. [source: ${ndviSource}]`,
      key: 'Borderline vegetation: NDVI reading is {{ndvi}}, which is lower than expected for healthy bamboo. Admin should verify on-ground.',
      params: { ndvi: ndviValue.toFixed(2) },
    });
  }

  // --- 5. Duplicate claim check (FLAG) ---
  const dupResult = await pool.query(
    `SELECT id FROM land_plots
     WHERE land_record_id = $1
       AND farmer_id != $2
       AND status IN ('pending', 'flagged', 'verified')
     LIMIT 1`,
    [landRecord.id, farmerId]
  );
  if (dupResult.rows.length > 0) {
    score -= 100; // effectively forces flagged — serious fraud signal
    addReason(flagReasons, flagCodes, {
      text: 'Duplicate claim: this land already has an active registration under a different farmer account.',
      key: 'Duplicate claim: this land already has an active registration under a different farmer account.',
    });
  }

  // --- 6. NDVI history / bamboo age verification (FLAG or WARNING) ---
  // Pulls historical satellite readings and compares the vegetation
  // establishment timeline against the farmer's claimed bamboo age.
  // Only runs if Earth Engine is available and the farmer provided age_years.
  let ndviHistoryReadings = [];
  let ndviHistorySource = 'skipped';
  let ageConsistent = null;

  if (ageYears && ageYears > 0) {
    const historyBoundary = hasDrawnPolygon
      ? drawnBoundary
      : landRecord.boundary_geojson;
    const historyCoords = historyBoundary.coordinates[0];

    const historyResult = await getNdviHistory(historyCoords, ageYears);

    if (historyResult.readings.length >= 4) {
      ndviHistoryReadings = historyResult.readings;
      ndviHistorySource = historyResult.source;

      const analysis = analyzeNdviTimeline(historyResult.readings, ageYears);
      ageConsistent = analysis.consistent;

      // Flags from timeline analysis → serious fraud signals
      for (const f of analysis.flags) {
        score -= 35;
        addReason(flagReasons, flagCodes, { ...f, text: f.text + ` [source: ${historyResult.source}]` });
      }

      // Warnings from timeline analysis → advisory, not blocking
      for (const w of analysis.warnings) {
        score -= 5;
        addReason(warningReasons, warningCodes, w);
      }
    } else if (historyResult.readings.length > 0) {
      // Some data available but not enough for a definitive analysis
      ndviHistorySource = historyResult.source;
      addReason(warningReasons, warningCodes, {
        text: `Limited satellite history: only ${historyResult.readings.length} readings available ` +
          `for this area. Bamboo age verification could not be completed — admin should verify planting date manually.`,
        key: 'Limited satellite history: only {{count}} readings available for this area. Bamboo age verification could not be completed — admin should verify planting date manually.',
        params: { count: historyResult.readings.length },
      });
    }
    // If 0 readings, the service was unavailable — skip silently (fail-open)
  }

  score = Math.max(0, Math.min(100, score));

  // Only hard flags push to 'flagged'. Warnings alone keep status as 'pending'
  // so the admin sees them as informational, not as a block on the submission.
  const status = flagReasons.length > 0 ? 'flagged' : 'pending';

  return {
    calculatedAreaAcres: Math.round(calculatedAreaAcres * 100) / 100,
    areaMatchPct: Math.round(areaMatchPct * 100) / 100,
    ndviValue,
    ndviSource,
    confidenceScore: Math.round(score),
    flagReasons,
    warningReasons,
    // Same length and order as flagReasons/warningReasons (null where a reason has no key)
    flagCodes,
    warningCodes,
    status,
    // NDVI history verification results
    ndviHistoryReadings,
    ndviHistorySource,
    ageConsistent,
  };
}

module.exports = { runVerification, shoelaceAreaAcres, simulateNdvi };
