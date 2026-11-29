const express = require('express');
const pool = require('../db/pool');
const { requireAuth, requireRole } = require('../middleware/auth');
const { runVerification } = require('../services/verification');
const { createNotification } = require('./notifications');

const router = express.Router();

// Rewrite document_url to always use the current server's public URL.
function resolveDocumentUrl(url) {
  if (!url) return url;
  const base = process.env.BACKEND_PUBLIC_URL || 'http://localhost:4000';
  if (url.startsWith('/')) return `${base}${url}`;
  try {
    const parsed = new URL(url);
    return `${base}${parsed.pathname}`;
  } catch {
    return url;
  }
}

// Resolves a single URL or an array of URLs
function resolveUrls(urlOrArray) {
  if (!urlOrArray) return [];
  if (Array.isArray(urlOrArray)) return urlOrArray.map(resolveDocumentUrl).filter(Boolean);
  return [resolveDocumentUrl(urlOrArray)];
}

function fixPlot(plot) {
  if (!plot) return plot;
  // Build a unified document_urls array from both the legacy field and the new array field
  const legacy = plot.document_url ? [resolveDocumentUrl(plot.document_url)] : [];
  const multi  = resolveUrls(plot.document_urls);
  const seen   = new Set();
  const merged = [...multi, ...legacy].filter(u => {
    if (!u) return false;
    const key = u.split('/').pop();
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
  return {
    ...plot,
    document_url:  merged[0] || null,   // backward compat
    document_urls: merged,              // all files
  };
}

router.get('/land-records', requireAuth, async (req, res) => {
  const { cnic } = req.query;
  try {
    // Normalize CNIC to XXXXX-XXXXXXX-X before querying so it matches
    // the seed data format regardless of how the user typed it.
    const normalize = (raw) => {
      const d = raw.replace(/\D/g, '');
      if (d.length !== 13) return raw;
      return `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}`;
    };
    const result = cnic
      ? await pool.query(
          `SELECT id, record_ref, owner_name_on_file, registered_area_acres,
                  boundary_geojson, region
           FROM land_records WHERE owner_cnic_on_file = $1 ORDER BY record_ref`,
          [normalize(cnic)]
        )
      : await pool.query(
          `SELECT id, record_ref, owner_name_on_file, registered_area_acres,
                  boundary_geojson, region FROM land_records ORDER BY record_ref`
        );
    res.json({ land_records: result.rows });
  } catch (err) {
    console.error('Fetch land records error:', err.message);
    res.status(500).json({ error: 'Internal server error fetching land records' });
  }
});

router.post('/', requireAuth, requireRole('farmer'), async (req, res) => {
  const { land_record_id, claimed_cnic, bamboo_species, density_per_acre, age_years, document_url, document_urls, claimed_boundary_geojson } = req.body;

  if (!land_record_id || !claimed_cnic || !bamboo_species) {
    return res.status(400).json({ error: 'land_record_id, claimed_cnic, and bamboo_species are required' });
  }

  if (density_per_acre !== undefined && density_per_acre !== null) {
    const d = Number(density_per_acre);
    if (!Number.isFinite(d) || d < 0 || d > 5000) {
      return res.status(400).json({ error: 'density_per_acre must be between 0 and 5,000 plants/acre' });
    }
  }
  if (age_years !== undefined && age_years !== null) {
    const a = Number(age_years);
    if (!Number.isFinite(a) || a < 0 || a > 50) {
      return res.status(400).json({ error: 'age_years must be between 0 and 50' });
    }
  }

  try {
    const recordResult = await pool.query('SELECT * FROM land_records WHERE id = $1', [land_record_id]);
    if (recordResult.rows.length === 0) {
      return res.status(404).json({ error: 'Selected land record not found' });
    }

    // Block re-submission: same farmer cannot register the same land record
    // if they already have a pending, flagged, or verified plot for it.
    const existingPlot = await pool.query(
      `SELECT id, status FROM land_plots
       WHERE land_record_id = $1 AND farmer_id = $2
         AND status IN ('pending', 'flagged', 'verified')
       LIMIT 1`,
      [land_record_id, req.user.id]
    );
    if (existingPlot.rows.length > 0) {
      const existing = existingPlot.rows[0];
      return res.status(409).json({
        error: `You already have a ${existing.status} registration for this land. You cannot submit it again until the existing one is rejected.`,
      });
    }

    const landRecord = recordResult.rows[0];
    const cnicMatch = landRecord.owner_cnic_on_file === claimed_cnic;

    const verification = await runVerification(pool, {
      farmerId: req.user.id,
      landRecord,
      cnicMatch,
      drawnBoundary: claimed_boundary_geojson || null,
      ageYears: age_years ? Number(age_years) : null,
    });

    const result = await pool.query(
      `INSERT INTO land_plots
        (farmer_id, land_record_id, claimed_cnic, cnic_match,
         claimed_boundary_geojson, claimed_area_acres, calculated_area_acres,
         bamboo_species, density_per_acre, age_years, document_url, document_urls,
         ndvi_value, confidence_score, flag_reasons, warning_reasons, status,
         ndvi_history, age_verified, ndvi_source, flag_codes, warning_codes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22)
       RETURNING *`,
      [
        req.user.id, land_record_id, claimed_cnic, cnicMatch,
        claimed_boundary_geojson ? JSON.stringify(claimed_boundary_geojson) : JSON.stringify(landRecord.boundary_geojson),
        verification.calculatedAreaAcres,
        verification.calculatedAreaAcres,
        bamboo_species, density_per_acre || null, age_years || null,
        // legacy single field — first image for backward compat
        (Array.isArray(document_urls) && document_urls.length > 0) ? document_urls[0] : (document_url || null),
        // new array field — all uploaded files
        JSON.stringify(Array.isArray(document_urls) && document_urls.length > 0 ? document_urls : (document_url ? [document_url] : [])),
        verification.ndviValue, verification.confidenceScore,
        JSON.stringify(verification.flagReasons),
        JSON.stringify(verification.warningReasons),
        verification.status,
        // NDVI history timeline (satellite evidence for age verification)
        JSON.stringify(verification.ndviHistoryReadings || []),
        verification.ageConsistent === true ? 'verified'
          : verification.ageConsistent === false ? 'inconsistent'
          : verification.ndviHistorySource === 'skipped' ? 'skipped'
          : 'insufficient_data',
        verification.ndviSource || null,
        // i18n: the same reasons as { key, params } so farmers can read them in their language
        JSON.stringify(verification.flagCodes || []),
        JSON.stringify(verification.warningCodes || []),
      ]
    );
    res.status(201).json({ plot: result.rows[0] });
  } catch (err) {
    console.error('Create plot error:', err.message);
    res.status(500).json({ error: 'Internal server error creating land plot' });
  }
});

router.get('/mine', requireAuth, requireRole('farmer'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT lp.*, lr.record_ref, lr.region
       FROM land_plots lp
       LEFT JOIN land_records lr ON lr.id = lp.land_record_id
       WHERE lp.farmer_id = $1
       ORDER BY lp.created_at DESC`,
      [req.user.id]
    );
    res.json({ plots: result.rows.map(fixPlot) });
  } catch (err) {
    console.error('Fetch plots error:', err.message);
    res.status(500).json({ error: 'Internal server error fetching plots' });
  }
});

// One plot with everything the detail screen needs: land record, the credits
// issued from it, and every NDVI reading we actually have (no invented points).
// Farmer: own plots only. Admin: any plot.
router.get('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(404).json({ error: 'Plot not found' });
  const isAdmin = req.user.role === 'admin';
  if (!isAdmin && req.user.role !== 'farmer') return res.status(403).json({ error: 'Forbidden' });
  try {
    const plotResult = await pool.query(
      `SELECT lp.*, lr.record_ref, lr.region, lr.registered_area_acres
       FROM land_plots lp
       LEFT JOIN land_records lr ON lr.id = lp.land_record_id
       WHERE lp.id = $1 ${isAdmin ? '' : 'AND lp.farmer_id = $2'}`,
      isAdmin ? [id] : [id, req.user.id]
    );
    if (plotResult.rows.length === 0) return res.status(404).json({ error: 'Plot not found' });
    const plot = fixPlot(plotResult.rows[0]);

    const creditsResult = await pool.query(
      `SELECT id, status, sequestration_estimate_tons, suggested_price, listed_price,
              created_at, listed_at, sold_at, baseline_ndvi, latest_ndvi_value, last_recheck_at,
              payout_status
       FROM credits WHERE plot_id = $1 ORDER BY created_at ASC`,
      [id]
    );
    const credits = creditsResult.rows;

    // NDVI readings, oldest → newest, each tagged with where it came from.
    const readings = [];
    const history = Array.isArray(plot.ndvi_history) ? plot.ndvi_history : [];
    for (const r of history) {
      const v = r && r.ndvi != null ? Number(r.ndvi) : null;
      if (r && r.available !== false && Number.isFinite(v) && r.date) {
        readings.push({ date: r.date, ndvi: v, source: 'history' });
      }
    }
    if (plot.ndvi_value != null) {
      readings.push({ date: plot.created_at, ndvi: Number(plot.ndvi_value), source: 'submission', provider: plot.ndvi_source || null });
    }
    for (const c of credits) {
      if (c.latest_ndvi_value != null && c.last_recheck_at) {
        readings.push({ date: c.last_recheck_at, ndvi: Number(c.latest_ndvi_value), source: 'recheck' });
      }
    }
    readings.sort((a, b) => new Date(a.date) - new Date(b.date));

    res.json({ plot, credits, ndvi_readings: readings });
  } catch (err) {
    console.error('Fetch plot detail error:', err.message);
    res.status(500).json({ error: 'Internal server error fetching plot' });
  }
});

// Admin: all plots, farmer info attached. Pending/flagged shown first so
// the queue naturally surfaces what needs attention.
router.get('/', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT lp.*, u.name AS farmer_name, u.email AS farmer_email, u.phone AS farmer_phone,
              lr.record_ref, lr.owner_name_on_file
       FROM land_plots lp
       JOIN users u ON u.id = lp.farmer_id
       JOIN land_records lr ON lr.id = lp.land_record_id
       ORDER BY
         CASE lp.status WHEN 'flagged' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END,
         lp.created_at DESC`
    );
    res.json({ plots: result.rows.map(fixPlot) });
  } catch (err) {
    console.error('Fetch all plots error:', err.message);
    res.status(500).json({ error: 'Internal server error fetching plots' });
  }
});

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:8000';

// Inline sequestration estimator — mirrors the ML service /predict formula.
// Used as fallback when the ML service is unreachable so credits are never
// issued with 0 tons.
const PLACEHOLDER_RATES = {
  'moso': 8.5, 'guadua': 7.2, 'bambusa vulgaris': 6.0,
  'dendrocalamus': 7.0, 'default': 6.5,
};
function estimateSequestration(bamboo_species, density_per_acre, age_years, area_acres) {
  const key = (bamboo_species || '').toLowerCase().trim();
  let base_rate = PLACEHOLDER_RATES.default;
  for (const [k, v] of Object.entries(PLACEHOLDER_RATES)) {
    if (k !== 'default' && key.includes(k)) { base_rate = v; break; }
  }
  const density_factor = Math.min((density_per_acre || 300) / 500, 1.5);
  const age_factor     = Math.min((age_years || 1) / 5, 1.2);
  return Math.round(base_rate * area_acres * density_factor * (0.5 + age_factor) * 100) / 100;
}

// Price suggestion: tons x base_rate x ndvi_quality_multiplier. NOT based
// on confidence_score - once a plot is approved it's trusted, full stop.
// base_rate informed by real 2026 voluntary carbon market data (nature-
// based credits trade $5-24/ton, Verra/Gold Standard research). Quality
// multiplier reflects actual vegetation health, not fraud-risk.
const BASE_RATE_PER_TON = 8;
function suggestPrice(tons, ndvi) {
  const quality = Math.max(0.9, Math.min(1.1, 0.9 + (ndvi || 0) * 0.2222));
  return Math.round(tons * BASE_RATE_PER_TON * quality * 100) / 100;
}

// Admin: approve or reject a plot after reviewing the verification evidence.
// On approval, calls the ML service for a sequestration estimate and
// issues a real credit row - this is what turns a verified plot into
// something the farmer can actually list on the marketplace later.
// body: { action: 'approve' | 'reject', comment?: string }
router.patch('/:id/review', requireAuth, requireRole('admin'), async (req, res) => {
  const { id } = req.params;
  const { action, comment } = req.body;

  if (!['approve', 'reject'].includes(action)) {
    return res.status(400).json({ error: "action must be 'approve' or 'reject'" });
  }

  // Rejection requires a reason so the farmer knows what to fix
  if (action === 'reject' && (!comment || !comment.trim())) {
    return res.status(400).json({ error: 'A reason is required when rejecting a plot' });
  }

  const newStatus = action === 'approve' ? 'verified' : 'rejected';

  try {
    const result = await pool.query(
      `UPDATE land_plots
       SET status = $1, verified_by = $2, verified_at = now(), updated_at = now(),
           review_comment = $4
       WHERE id = $3
       RETURNING *`,
      [newStatus, req.user.id, id, comment ? comment.trim() : null]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Plot not found' });
    }

    const plot = result.rows[0];
    let credit = null;

    if (action === 'approve') {
      let sequestrationTons = 0;
      try {
        const predictRes = await fetch(`${ML_SERVICE_URL}/predict`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            bamboo_species: plot.bamboo_species,
            density_per_acre: plot.density_per_acre || 300,
            age_years: plot.age_years || 1,
            area_acres: plot.claimed_area_acres,
          }),
          signal: AbortSignal.timeout(10000),
        });
        const predictData = await predictRes.json();
        sequestrationTons = predictData.sequestration_estimate_tons || 0;
      } catch (err) {
        console.warn(`ML service unreachable (${err.message}), using inline estimator.`);
      }

      // ML service returned 0 or was unreachable — use inline formula as fallback
      if (!sequestrationTons || sequestrationTons <= 0) {
        sequestrationTons = estimateSequestration(
          plot.bamboo_species,
          plot.density_per_acre,
          plot.age_years,
          plot.claimed_area_acres
        );
        console.log(`Inline sequestration estimate for plot ${plot.id}: ${sequestrationTons} tons`);
      }

      const suggestedPrice = suggestPrice(sequestrationTons, plot.ndvi_value);

      const creditResult = await pool.query(
        `INSERT INTO credits (plot_id, farmer_id, sequestration_estimate_tons, status, baseline_ndvi, suggested_price)
         VALUES ($1, $2, $3, 'issued', $4, $5)
         RETURNING *`,
        [plot.id, plot.farmer_id, sequestrationTons, plot.ndvi_value, suggestedPrice]
      );
      credit = creditResult.rows[0];

      // Notify farmer — plot approved, credit issued
      await createNotification(
        plot.farmer_id,
        '✅ Plot Approved!',
        `Your plot (${plot.bamboo_species}, ${plot.claimed_area_acres} acres) has been verified. You have been issued ${sequestrationTons} tCO₂e in carbon credits. Go to My Credits to list them.`,
        'success',
        {},
        {
          titleKey: '✅ Plot Approved!',
          bodyKey: 'Your plot ({{species}}, {{acres}} acres) has been verified. You have been issued {{tons}} tCO₂e in carbon credits. Go to My Credits to list them.',
          params: { species: plot.bamboo_species, acres: plot.claimed_area_acres, tons: sequestrationTons },
        }
      );
    } else {
      // Notify farmer — plot rejected with reason (the reason is the admin's own
      // free text, kept as a parameter; it shows exactly as they wrote it)
      await createNotification(
        plot.farmer_id,
        '❌ Plot Rejected',
        `Your plot submission was rejected. Reason: ${comment.trim()}. Please review and resubmit.`,
        'error',
        {},
        {
          titleKey: '❌ Plot Rejected',
          bodyKey: 'Your plot submission was rejected. Reason: {{reason}}. Please review and resubmit.',
          params: { reason: comment.trim() },
        }
      );
    }

    res.json({ plot: fixPlot(plot), credit });
  } catch (err) {
    console.error('Review plot error:', err.message);
    res.status(500).json({ error: 'Internal server error reviewing plot' });
  }
});

module.exports = router;
