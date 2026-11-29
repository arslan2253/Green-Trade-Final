const express = require('express');
const pool = require('../db/pool');
const { requireAuth, requireRole } = require('../middleware/auth');
const { estimatePrice } = require('../services/priceEstimator');
const { simulateNdvi } = require('../services/verification');
const { createNotification } = require('./notifications');

const router = express.Router();

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:8000';

// Shared NDVI fetcher (real Earth Engine or simulated fallback)
async function fetchCurrentNdvi(coordinates) {
  try {
    const res = await fetch(`${ML_SERVICE_URL}/ndvi`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ coordinates }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`ml-service returned ${res.status}`);
    const data = await res.json();
    return { value: data.ndvi_value, source: 'earth_engine_sentinel2' };
  } catch (err) {
    // Fallback — use a slight random variation on the baseline NDVI
    return { value: null, source: 'unavailable', error: err.message };
  }
}

// Rewrite document_url to current server's public URL (same logic as plots.js)
function resolveDocumentUrl(url) {
  if (!url) return url;
  const base = process.env.BACKEND_PUBLIC_URL || 'http://localhost:4000';
  if (url.startsWith('/')) return `${base}${url}`;
  try {
    const parsed = new URL(url);
    return `${base}${parsed.pathname}`;
  } catch { return url; }
}

// Farmer: view their earnings (sold credits + payout status)
router.get('/earnings', requireAuth, requireRole('farmer'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT c.id, c.listed_price, c.farmer_amount, c.admin_amount,
              c.sold_at, c.payout_status, c.sequestration_estimate_tons,
              lp.bamboo_species, lp.claimed_area_acres,
              lr.record_ref, lr.region,
              buyer.name AS buyer_name, buyer.organization AS buyer_organization
       FROM credits c
       JOIN land_plots lp ON lp.id = c.plot_id
       JOIN land_records lr ON lr.id = lp.land_record_id
       LEFT JOIN users buyer ON buyer.id = c.buyer_id
       WHERE c.farmer_id = $1 AND c.status IN ('sold', 'under_review') AND c.buyer_id IS NOT NULL
       ORDER BY c.sold_at DESC`,
      [req.user.id]
    );

    const earnings = result.rows;
    const total_earned    = earnings.filter(e => e.payout_status === 'paid')
                                    .reduce((s, e) => s + parseFloat(e.farmer_amount || 0), 0);
    const total_pending   = earnings.filter(e => e.payout_status !== 'paid')
                                    .reduce((s, e) => s + parseFloat(e.farmer_amount || 0), 0);

    res.json({
      earnings,
      summary: {
        total_sales:   earnings.length,
        total_earned:  Math.round(total_earned  * 100) / 100,
        total_pending: Math.round(total_pending * 100) / 100,
      },
    });
  } catch (err) {
    console.error('Fetch earnings error:', err.message);
    res.status(500).json({ error: 'Internal server error fetching earnings' });
  }
});
// Farmer: get a smart market-based price estimate for one of their credits
router.get('/:id/estimate-price', requireAuth, requireRole('farmer'), async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      `SELECT c.*, lp.bamboo_species, lp.claimed_area_acres, lp.ndvi_value,
              lp.ndvi_baseline, lp.confidence_score, lp.age_years, lp.density_per_acre,
              lr.region
       FROM credits c
       JOIN land_plots lp ON lp.id = c.plot_id
       JOIN land_records lr ON lr.id = lp.land_record_id
       WHERE c.id = $1 AND c.farmer_id = $2`,
      [id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Credit not found' });
    }
    const row = result.rows[0];

    // --- Try the trained ML model first ---
    let suggested_price = 0;
    let breakdown = {};
    let usedModel = 'rule_based';

    try {
      // Map region to a known district the model was trained on
      const REGION_TO_DISTRICT = {
        'Islamabad Rural': 'Islamabad',
        'Rawalpindi':      'Rawalpindi',
        'Taxila':          'Attock',
      };
      const district = REGION_TO_DISTRICT[row.region] || 'Islamabad';

      // Map species to trained model vocabulary
      const SPECIES_MAP = {
        'moso':               'Moso',
        'guadua':             'Guadua',
        'bambusa vulgaris':   'Bambusa Vulgaris',
        'dendrocalamus':      'Dendrocalamus',
      };
      const speciesKey = (row.bamboo_species || '').toLowerCase().trim();
      let mappedSpecies = 'Other';
      for (const [k, v] of Object.entries(SPECIES_MAP)) {
        if (speciesKey.includes(k)) { mappedSpecies = v; break; }
      }

      // Convert acres to hectares (model uses hectares)
      const area_hectares = parseFloat(row.claimed_area_acres) * 0.404686;
      // Convert density plants/acre to culms/ha (model uses culms/ha)
      const density_culms_per_ha = (parseFloat(row.density_per_acre) || 300) * 2.47105;

      const mlPayload = {
        bamboo_species:      mappedSpecies,
        plantation_age_years: Math.min(Math.max(parseFloat(row.age_years) || 3, 0.5), 15),
        density_culms_per_ha: Math.min(Math.max(Math.round(density_culms_per_ha), 506), 5998),
        area_hectares:        Math.min(Math.max(parseFloat(area_hectares.toFixed(2)), 0.26), 25),
        soil_ph:              6.5,   // sensible default for Pakistan farmland
        annual_rainfall_mm:   700,   // average for Islamabad/Rawalpindi region
        location_district:    district,
        soil_type:            'Loam',
        irrigation_type:      'Rainfed',
      };

      const mlRes = await fetch(`${ML_SERVICE_URL}/carbon-price/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mlPayload),
        signal: AbortSignal.timeout(8000),
      });

      if (mlRes.ok) {
        const mlData = await mlRes.json();
        // ML returns price per tCO2e — multiply by sequestration tons for total credit value
        const pricePerTon = parseFloat(mlData.estimated_price_usd_per_tco2e);
        const tons = parseFloat(row.sequestration_estimate_tons || 0);
        suggested_price = Math.round(pricePerTon * tons * 2) / 2; // round to $0.50
        breakdown = {
          model: 'trained_ml',
          disclaimer: mlData.disclaimer,
          price_per_tco2e: pricePerTon,
          tons,
          final_price: suggested_price,
          inputs: mlPayload,
        };
        usedModel = 'trained_ml';
      } else {
        throw new Error(`ML service returned ${mlRes.status}`);
      }
    } catch (mlErr) {
      console.warn(`Trained ML price model unavailable (${mlErr.message}), using rule-based fallback.`);
      // Fallback to rule-based estimator
      const fallback = estimatePrice(row, row);
      suggested_price = fallback.suggested_price;
      breakdown = { ...fallback.breakdown, model: 'rule_based_fallback' };
    }

    // Persist back so listing screen always shows the latest estimate
    if (suggested_price > 0) {
      await pool.query(
        `UPDATE credits SET suggested_price = $1, updated_at = now() WHERE id = $2`,
        [suggested_price, id]
      );
    }

    res.json({ suggested_price, breakdown, model_used: usedModel });
  } catch (err) {
    console.error('Price estimate error:', err.message);
    res.status(500).json({ error: 'Could not estimate price' });
  }
});

router.get('/mine', requireAuth, requireRole('farmer'), async (req, res) => {  try {
    const result = await pool.query(
      `SELECT c.*, lp.bamboo_species, lp.claimed_area_acres, lr.record_ref
       FROM credits c
       JOIN land_plots lp ON lp.id = c.plot_id
       JOIN land_records lr ON lr.id = lp.land_record_id
       WHERE c.farmer_id = $1
       ORDER BY c.created_at DESC`,
      [req.user.id]
    );
    res.json({ credits: result.rows });
  } catch (err) {
    console.error('Fetch credits error:', err.message);
    res.status(500).json({ error: 'Internal server error fetching credits' });
  }
});

// Farmer: list a credit for sale. body: { listed_price }
router.post('/:id/list', requireAuth, requireRole('farmer'), async (req, res) => {
  const { id } = req.params;
  const { listed_price } = req.body;

  const price = Number(listed_price);
  if (!listed_price || !Number.isFinite(price) || price <= 0) {
    return res.status(400).json({ error: 'listed_price must be a positive number' });
  }
  if (price > 100000) {
    return res.status(400).json({ error: 'listed_price cannot exceed $100,000 per credit' });
  }

  try {
    const check = await pool.query('SELECT * FROM credits WHERE id = $1 AND farmer_id = $2', [id, req.user.id]);
    if (check.rows.length === 0) {
      return res.status(404).json({ error: 'Credit not found' });
    }
    if (check.rows[0].status !== 'issued') {
      return res.status(400).json({ error: `Cannot list a credit with status '${check.rows[0].status}'` });
    }

    // Warn if price deviates >200% from suggested (still allow it — farmer's call)
    const suggested = parseFloat(check.rows[0].suggested_price);
    if (suggested > 0 && price > suggested * 3) {
      return res.status(400).json({
        error: `Listed price $${price} is more than 3x the suggested price ($${suggested}). Please enter a reasonable price.`,
      });
    }

    const result = await pool.query(
      `UPDATE credits SET status = 'listed', listed_price = $1, listed_at = now(), updated_at = now()
       WHERE id = $2 RETURNING *`,
      [price, id]
    );
    res.json({ credit: result.rows[0] });
  } catch (err) {
    console.error('List credit error:', err.message);
    res.status(500).json({ error: 'Internal server error listing credit' });
  }
});

// Buyer: browse all listed credits.
// Supports pagination: ?page=1&limit=20 (defaults: page 1, 20 per page)
router.get('/marketplace', requireAuth, requireRole('buyer'), async (req, res) => {
  const page  = Math.max(1, parseInt(req.query.page)  || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));
  const offset = (page - 1) * limit;

  try {
    const [dataResult, countResult] = await Promise.all([
      pool.query(
        `SELECT c.id, c.sequestration_estimate_tons, c.listed_price, c.baseline_ndvi, c.listed_at,
                lp.bamboo_species, lp.claimed_area_acres, lp.confidence_score, lp.document_url,
                lp.document_urls, lp.age_years, lp.density_per_acre, lp.verified_at, lp.age_verified,
                lr.record_ref, lr.region, lr.boundary_geojson,
                -- Farmer trust info: display name only (first name + last initial), no contact details
                TRIM(SPLIT_PART(u.name, ' ', 1) || ' ' ||
                     CASE WHEN POSITION(' ' IN TRIM(u.name)) > 0
                          THEN LEFT(REGEXP_REPLACE(TRIM(u.name), '^.*\\s', ''), 1) || '.'
                          ELSE '' END) AS farmer_display_name,
                u.created_at AS farmer_since,
                (SELECT COUNT(*) FROM land_plots p2 WHERE p2.farmer_id = c.farmer_id AND p2.status = 'verified')::int AS farmer_verified_plots,
                (SELECT COUNT(*) FROM credits c2 WHERE c2.farmer_id = c.farmer_id AND c2.status = 'sold')::int AS farmer_credits_sold
         FROM credits c
         JOIN land_plots lp ON lp.id = c.plot_id
         JOIN land_records lr ON lr.id = lp.land_record_id
         LEFT JOIN users u ON u.id = c.farmer_id
         WHERE c.status = 'listed'
         ORDER BY c.listed_at DESC
         LIMIT $1 OFFSET $2`,
        [limit, offset]
      ),
      pool.query(`SELECT COUNT(*) FROM credits WHERE status = 'listed'`),
    ]);

    const total = parseInt(countResult.rows[0].count);
    res.json({
      credits: dataResult.rows.map(c => ({
        ...c,
        document_url: resolveDocumentUrl(c.document_url),
        document_urls: Array.isArray(c.document_urls) ? c.document_urls.map(resolveDocumentUrl) : [],
      })),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    console.error('Fetch marketplace error:', err.message);
    res.status(500).json({ error: 'Internal server error fetching marketplace' });
  }
});

// Payment/checkout for a listed credit is handled by the Safepay routes
// (see routes/safepay.js, mounted at /api/safepay).

// Buyer: view their purchase history.
router.get('/purchases', requireAuth, requireRole('buyer'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT c.*, lp.bamboo_species, lp.claimed_area_acres, lr.record_ref, lr.region
       FROM credits c
       JOIN land_plots lp ON lp.id = c.plot_id
       JOIN land_records lr ON lr.id = lp.land_record_id
       WHERE c.buyer_id = $1
       ORDER BY c.sold_at DESC`,
      [req.user.id]
    );
    res.json({ credits: result.rows });
  } catch (err) {
    console.error('Fetch purchases error:', err.message);
    res.status(500).json({ error: 'Internal server error fetching purchases' });
  }
});

// Admin: view every sold credit - which farmer sold to which buyer, for how
// much, and where the farmer's payout should be sent. Payout itself still
// happens manually outside the app (see /:id/payout below to record it).
router.get('/payouts', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT c.id, c.listed_price, c.farmer_amount, c.admin_amount,
              c.sold_at, c.payout_status, c.status AS credit_status,
              lp.bamboo_species,
              farmer.id AS farmer_id, farmer.name AS farmer_name, farmer.receiving_account,
              buyer.id AS buyer_id, buyer.name AS buyer_name, buyer.organization AS buyer_organization
       FROM credits c
       JOIN land_plots lp ON lp.id = c.plot_id
       JOIN users farmer ON farmer.id = c.farmer_id
       LEFT JOIN users buyer ON buyer.id = c.buyer_id
       WHERE c.status IN ('sold', 'under_review') AND c.buyer_id IS NOT NULL
       ORDER BY c.sold_at DESC`
    );
    res.json({ payouts: result.rows });
  } catch (err) {
    console.error('Fetch payouts error:', err.message);
    res.status(500).json({ error: 'Internal server error fetching payouts' });
  }
});

// Admin: mark a farmer's payout as sent (manual step done outside the app).
router.patch('/:id/payout', requireAuth, requireRole('admin'), async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      `UPDATE credits SET payout_status = 'paid', updated_at = now()
       WHERE id = $1 AND status IN ('sold', 'under_review') AND buyer_id IS NOT NULL RETURNING *`,
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Sold credit not found' });
    }
    const credit = result.rows[0];

    // Notify farmer their payout has been sent
    await createNotification(
      credit.farmer_id,
      '💰 Payout Sent!',
      `Your payout of $${credit.farmer_amount} has been marked as paid. Check your bank account.`,
      'success',
      {},
      {
        titleKey: '💰 Payout Sent!',
        bodyKey: 'Your payout of ${{amount}} has been marked as paid. Check your bank account.',
        params: { amount: credit.farmer_amount },
      }
    );

    res.json({ credit });
  } catch (err) {
    console.error('Mark payout error:', err.message);
    res.status(500).json({ error: 'Internal server error updating payout' });
  }
});

// Buyer or Farmer: download PDF certificate for a sold credit
router.get('/:id/certificate', requireAuth, async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      `SELECT c.id, c.sequestration_estimate_tons, c.listed_price,
              c.baseline_ndvi, c.sold_at, c.farmer_amount, c.status,
              lp.bamboo_species, lp.claimed_area_acres, lp.age_years,
              lp.density_per_acre, lp.ndvi_value, lp.confidence_score,
              lr.record_ref, lr.region,
              farmer.name AS farmer_name,
              buyer.name  AS buyer_name,
              buyer.organization AS buyer_organization,
              verifier.name AS verified_by_name
       FROM credits c
       JOIN land_plots lp   ON lp.id = c.plot_id
       JOIN land_records lr ON lr.id = lp.land_record_id
       JOIN users farmer    ON farmer.id = c.farmer_id
       LEFT JOIN users buyer    ON buyer.id  = c.buyer_id
       LEFT JOIN users verifier ON verifier.id = lp.verified_by
       WHERE c.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Credit not found' });
    }

    const c = result.rows[0];

    // Only the buyer or farmer of this credit, or an admin, may download it
    const isAdmin  = req.user.role === 'admin';
    const isBuyer  = c.buyer_id === req.user.id || String(c.buyer_name) === req.user.name;
    const isFarmer = req.user.role === 'farmer';

    // Re-query to get buyer_id / farmer_id for auth check
    const authCheck = await pool.query(
      `SELECT farmer_id, buyer_id FROM credits WHERE id = $1`, [id]
    );
    const { farmer_id, buyer_id } = authCheck.rows[0];
    if (!isAdmin && req.user.id !== farmer_id && req.user.id !== buyer_id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    if (c.status !== 'sold') {
      return res.status(400).json({ error: 'Certificate is only available for sold credits' });
    }

    const certId = `GT-CERT-${c.record_ref}-${id.slice(0, 8).toUpperCase()}`;
    const soldDate = c.sold_at ? new Date(c.sold_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : 'N/A';
    const ndvi = c.baseline_ndvi ?? c.ndvi_value ?? 'N/A';
    const buyerLabel = c.buyer_organization ? `${c.buyer_name} — ${c.buyer_organization}` : (c.buyer_name || 'N/A');

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Carbon Credit Certificate — ${certId}</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=EB+Garamond:wght@400;600;700&family=Inter:wght@400;500;600&display=swap');
  *{box-sizing:border-box;margin:0;padding:0}
  body{background:#f4f0e7;font-family:'Inter',sans-serif;color:#19382d;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px}
  .cert{background:#fcfaf5;border:2px solid #244b29;border-radius:20px;max-width:780px;width:100%;padding:56px 60px;position:relative;box-shadow:0 8px 40px rgba(36,75,41,.12)}
  .cert::before{content:'';position:absolute;inset:10px;border:1px solid #c8ddc0;border-radius:14px;pointer-events:none}
  .header{text-align:center;margin-bottom:40px}
  .brand{font-family:'EB Garamond',serif;font-size:13px;letter-spacing:4px;color:#244b29;text-transform:uppercase;margin-bottom:10px}
  .title{font-family:'EB Garamond',serif;font-size:38px;font-weight:700;color:#19382d;line-height:1.15;margin-bottom:8px}
  .subtitle{font-size:13px;color:#72796a;letter-spacing:1px;text-transform:uppercase}
  .divider{border:none;border-top:1px solid #c8ddc0;margin:28px 0}
  .cert-id{text-align:center;font-size:12px;color:#72796a;letter-spacing:2px;text-transform:uppercase;margin-bottom:28px}
  .statement{text-align:center;font-family:'EB Garamond',serif;font-size:17px;line-height:1.7;color:#244b29;margin-bottom:32px;padding:0 20px}
  .statement strong{font-size:20px;color:#19382d}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:28px}
  .field{background:#f0f5ec;border-radius:10px;padding:14px 16px}
  .field-label{font-size:10px;letter-spacing:1.5px;text-transform:uppercase;color:#72796a;margin-bottom:5px}
  .field-value{font-size:14px;font-weight:600;color:#19382d}
  .highlight{background:#244b29;color:#fff;border-radius:14px;padding:22px 28px;text-align:center;margin:28px 0}
  .highlight-num{font-family:'EB Garamond',serif;font-size:48px;font-weight:700;color:#fff;line-height:1}
  .highlight-label{font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#a8c5a0;margin-top:6px}
  .footer{text-align:center;margin-top:32px}
  .footer-text{font-size:11px;color:#939a89;line-height:1.8}
  .seal{display:inline-block;border:2px solid #244b29;border-radius:50%;width:72px;height:72px;line-height:70px;font-size:30px;margin-bottom:12px}
  @media print{body{background:white;padding:0}  .cert{box-shadow:none;border-radius:0}}
</style>
</head>
<body>
<div class="cert">
  <div class="header">
    <div class="brand">GreenTrade Platform</div>
    <div class="title">Carbon Offset Certificate</div>
    <div class="subtitle">Voluntary Carbon Standard — Prototype</div>
  </div>

  <hr class="divider"/>
  <div class="cert-id">Certificate No. ${certId}</div>

  <p class="statement">
    This certifies that <strong>${buyerLabel}</strong> has retired a verified carbon credit
    issued to <strong>${c.farmer_name}</strong> for bamboo cultivation on land parcel
    <strong>${c.record_ref}</strong> in <strong>${c.region}</strong>.
  </p>

  <div class="highlight">
    <div class="highlight-num">${parseFloat(c.sequestration_estimate_tons).toFixed(2)}</div>
    <div class="highlight-label">Tonnes of CO₂ Equivalent Sequestered</div>
  </div>

  <div class="grid">
    <div class="field">
      <div class="field-label">Bamboo Species</div>
      <div class="field-value">${c.bamboo_species}</div>
    </div>
    <div class="field">
      <div class="field-label">Plot Area</div>
      <div class="field-value">${c.claimed_area_acres} acres</div>
    </div>
    <div class="field">
      <div class="field-label">NDVI Health Score</div>
      <div class="field-value">${ndvi} ${parseFloat(ndvi) >= 0.6 ? '✓ Healthy' : parseFloat(ndvi) >= 0.4 ? '⚠ Moderate' : ''}</div>
    </div>
    <div class="field">
      <div class="field-label">Verification Confidence</div>
      <div class="field-value">${c.confidence_score ?? 'N/A'} / 100</div>
    </div>
    <div class="field">
      <div class="field-label">Sale Price</div>
      <div class="field-value">$${parseFloat(c.listed_price).toFixed(2)} USD</div>
    </div>
    <div class="field">
      <div class="field-label">Transaction Date</div>
      <div class="field-value">${soldDate}</div>
    </div>
    <div class="field">
      <div class="field-label">Verified By</div>
      <div class="field-value">${c.verified_by_name || 'GreenTrade Admin'}</div>
    </div>
    <div class="field">
      <div class="field-label">Land Record Ref</div>
      <div class="field-value">${c.record_ref}</div>
    </div>
  </div>

  <hr class="divider"/>

  <div class="footer">
    <div class="seal">🌿</div>
    <div class="footer-text">
      This certificate is issued by GreenTrade as proof of carbon offset retirement.<br/>
      Certificate ID: ${certId} · Issued: ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}<br/>
      <em>Generated on synthetic prototype data. Not a certified carbon standard instrument.</em>
    </div>
  </div>
</div>
</body>
</html>`;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', `inline; filename="certificate-${certId}.html"`);
    res.send(html);
  } catch (err) {
    console.error('Certificate generation error:', err.message);
    res.status(500).json({ error: 'Could not generate certificate' });
  }
});

// ─── DISPUTE FLOW ─────────────────────────────────────────────────────────────

// Buyer: raise a dispute on a sold credit they purchased.
// Body: { reason: string }
router.post('/:id/dispute', requireAuth, requireRole('buyer'), async (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;

  if (!reason || !String(reason).trim()) {
    return res.status(400).json({ error: 'A reason is required to raise a dispute.' });
  }
  if (String(reason).trim().length < 10) {
    return res.status(400).json({ error: 'Please provide a more detailed reason (at least 10 characters).' });
  }

  try {
    const result = await pool.query(
      `SELECT c.*, lp.bamboo_species, lr.record_ref, farmer.id AS farmer_user_id
       FROM credits c
       JOIN land_plots lp   ON lp.id = c.plot_id
       JOIN land_records lr ON lr.id = lp.land_record_id
       JOIN users farmer    ON farmer.id = c.farmer_id
       WHERE c.id = $1 AND c.buyer_id = $2`,
      [id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Credit not found or you did not purchase it.' });
    }

    const credit = result.rows[0];

    if (!['sold', 'under_review'].includes(credit.status)) {
      return res.status(400).json({
        error: `Only sold credits can be disputed. Current status: ${credit.status}.`,
      });
    }

    // Transition: sold/under_review → disputed
    const updated = await pool.query(
      `UPDATE credits
       SET status = 'disputed', dispute_reason = $1, disputed_at = now(), updated_at = now()
       WHERE id = $2 RETURNING *`,
      [String(reason).trim(), id]
    );

    // Write audit trail
    await pool.query(
      `INSERT INTO credit_status_history (credit_id, old_status, new_status, reason, changed_by)
       VALUES ($1, $2, 'disputed', $3, $4)`,
      [id, credit.status, String(reason).trim(), req.user.id]
    );

    // Notify admin (the reason is the buyer's own free text, kept as a parameter)
    const adminRes = await pool.query(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`);
    if (adminRes.rows.length > 0) {
      await createNotification(
        adminRes.rows[0].id,
        '⚠️ Credit Disputed',
        `Buyer raised a dispute on credit ${credit.record_ref} (${credit.bamboo_species}): "${String(reason).trim().slice(0, 80)}"`,
        'error',
        {},
        {
          titleKey: '⚠️ Credit Disputed',
          bodyKey: 'Buyer raised a dispute on credit {{ref}} ({{species}}): "{{reason}}"',
          params: { ref: credit.record_ref, species: credit.bamboo_species, reason: String(reason).trim().slice(0, 80) },
        }
      );
    }

    // Notify farmer
    await createNotification(
      credit.farmer_user_id,
      '⚠️ Your Credit is Under Dispute',
      `A buyer has raised a dispute on your carbon credit for ${credit.record_ref}. An admin will review the case.`,
      'error',
      {},
      {
        titleKey: '⚠️ Your Credit is Under Dispute',
        bodyKey: 'A buyer has raised a dispute on your carbon credit for {{ref}}. An admin will review the case.',
        params: { ref: credit.record_ref },
      }
    );

    res.json({ credit: updated.rows[0], message: 'Dispute raised. An admin will review shortly.' });
  } catch (err) {
    console.error('Raise dispute error:', err.message);
    res.status(500).json({ error: 'Could not raise dispute.' });
  }
});

// Admin: list all disputed credits for review.
router.get('/disputes', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT c.id, c.status, c.dispute_reason, c.disputed_at,
              c.listed_price, c.farmer_amount, c.sequestration_estimate_tons,
              c.baseline_ndvi, c.latest_ndvi_value,
              lp.bamboo_species, lp.claimed_area_acres, lp.ndvi_value, lp.confidence_score,
              lr.record_ref, lr.region,
              farmer.id AS farmer_id, farmer.name AS farmer_name, farmer.email AS farmer_email,
              buyer.id  AS buyer_id,  buyer.name  AS buyer_name,  buyer.email  AS buyer_email,
              buyer.organization AS buyer_organization
       FROM credits c
       JOIN land_plots lp   ON lp.id = c.plot_id
       JOIN land_records lr ON lr.id = lp.land_record_id
       JOIN users farmer    ON farmer.id = c.farmer_id
       LEFT JOIN users buyer ON buyer.id = c.buyer_id
       WHERE c.status = 'disputed'
       ORDER BY c.disputed_at ASC`
    );
    res.json({ disputes: result.rows });
  } catch (err) {
    console.error('Fetch disputes error:', err.message);
    res.status(500).json({ error: 'Could not fetch disputes.' });
  }
});

// Admin: resolve or revoke a disputed credit.
// Body: { action: 'resolve' | 'revoke', admin_note: string }
//   resolve → credit goes back to 'sold'  (dispute was unfounded)
//   revoke  → credit becomes 'revoked'    (dispute was valid, credit invalidated)
router.patch('/:id/dispute/resolve', requireAuth, requireRole('admin'), async (req, res) => {
  const { id } = req.params;
  const { action, admin_note } = req.body;

  if (!['resolve', 'revoke'].includes(action)) {
    return res.status(400).json({ error: "action must be 'resolve' or 'revoke'." });
  }
  if (!admin_note || !String(admin_note).trim()) {
    return res.status(400).json({ error: 'admin_note is required so both parties understand the decision.' });
  }

  const newStatus = action === 'resolve' ? 'sold' : 'revoked';

  try {
    const check = await pool.query(
      `SELECT c.*, lp.bamboo_species, lr.record_ref,
              farmer.id AS farmer_user_id, farmer.name AS farmer_name,
              buyer.id  AS buyer_user_id,  buyer.name  AS buyer_name
       FROM credits c
       JOIN land_plots lp   ON lp.id = c.plot_id
       JOIN land_records lr ON lr.id = lp.land_record_id
       JOIN users farmer    ON farmer.id = c.farmer_id
       LEFT JOIN users buyer ON buyer.id = c.buyer_id
       WHERE c.id = $1 AND c.status = 'disputed'`,
      [id]
    );

    if (check.rows.length === 0) {
      return res.status(404).json({ error: 'Disputed credit not found.' });
    }

    const credit = check.rows[0];

    const updated = await pool.query(
      `UPDATE credits
       SET status = $1, admin_dispute_note = $2, dispute_resolved_at = now(), updated_at = now()
       WHERE id = $3 RETURNING *`,
      [newStatus, String(admin_note).trim(), id]
    );

    // Audit trail
    await pool.query(
      `INSERT INTO credit_status_history (credit_id, old_status, new_status, reason, changed_by)
       VALUES ($1, 'disputed', $2, $3, $4)`,
      [id, newStatus, String(admin_note).trim(), req.user.id]
    );

    // Notify farmer
    const farmerMsg = action === 'resolve'
      ? `Good news — the dispute on your credit ${credit.record_ref} was reviewed and found unfounded. Your credit remains valid.`
      : `After review, the dispute on your credit ${credit.record_ref} was upheld. The credit has been revoked. Reason: ${String(admin_note).trim()}`;

    await createNotification(
      credit.farmer_user_id,
      action === 'resolve' ? '✅ Dispute Resolved in Your Favour' : '❌ Credit Revoked',
      farmerMsg,
      action === 'resolve' ? 'success' : 'error',
      {},
      action === 'resolve'
        ? {
            titleKey: '✅ Dispute Resolved in Your Favour',
            bodyKey: 'Good news — the dispute on your credit {{ref}} was reviewed and found unfounded. Your credit remains valid.',
            params: { ref: credit.record_ref },
          }
        : {
            titleKey: '❌ Credit Revoked',
            bodyKey: 'After review, the dispute on your credit {{ref}} was upheld. The credit has been revoked. Reason: {{reason}}',
            params: { ref: credit.record_ref, reason: String(admin_note).trim() },
          }
    );

    // Notify buyer
    const buyerMsg = action === 'resolve'
      ? `The dispute you raised on credit ${credit.record_ref} was reviewed. Admin found it unfounded — the credit remains valid.`
      : `Your dispute on credit ${credit.record_ref} was upheld. The credit has been revoked. Admin note: ${String(admin_note).trim()}`;

    if (credit.buyer_user_id) {
      await createNotification(
        credit.buyer_user_id,
        action === 'resolve' ? '📋 Dispute Outcome' : '✅ Dispute Upheld — Credit Revoked',
        buyerMsg,
        action === 'resolve' ? 'info' : 'success',
        {},
        action === 'resolve'
          ? {
              titleKey: '📋 Dispute Outcome',
              bodyKey: 'The dispute you raised on credit {{ref}} was reviewed. Admin found it unfounded — the credit remains valid.',
              params: { ref: credit.record_ref },
            }
          : {
              titleKey: '✅ Dispute Upheld — Credit Revoked',
              bodyKey: 'Your dispute on credit {{ref}} was upheld. The credit has been revoked. Admin note: {{reason}}',
              params: { ref: credit.record_ref, reason: String(admin_note).trim() },
            }
      );
    }

    res.json({
      credit: updated.rows[0],
      message: action === 'resolve'
        ? 'Dispute resolved. Credit restored to sold status.'
        : 'Credit revoked. Both parties have been notified.',
    });
  } catch (err) {
    console.error('Resolve dispute error:', err.message);
    res.status(500).json({ error: 'Could not resolve dispute.' });
  }
});

// Admin: recheck NDVI for a sold credit's plot
// Fetches a fresh NDVI reading and stores it as latest_ndvi_value
router.post('/:id/recheck-ndvi', requireAuth, requireRole('admin'), async (req, res) => {
  const { id } = req.params;
  try {
    // Get credit + plot boundary
    const result = await pool.query(
      `SELECT c.id, c.baseline_ndvi, c.latest_ndvi_value,
              lp.id AS plot_id, lp.ndvi_value AS plot_ndvi,
              lr.boundary_geojson, lr.record_ref, lp.bamboo_species
       FROM credits c
       JOIN land_plots lp ON lp.id = c.plot_id
       JOIN land_records lr ON lr.id = lp.land_record_id
       WHERE c.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Credit not found' });
    }

    const row = result.rows[0];
    const coordinates = row.boundary_geojson?.coordinates?.[0];

    if (!coordinates) {
      return res.status(400).json({ error: 'No boundary coordinates for this plot' });
    }

    // Fetch fresh NDVI
    const { value, source, error: ndviError } = await fetchCurrentNdvi(coordinates);

    // If ML service unavailable, use a simulated value based on record
    const ndviValue = value ?? (parseFloat(row.plot_ndvi || row.baseline_ndvi || 0.5) + (Math.random() * 0.1 - 0.05));
    const finalValue = Math.round(ndviValue * 1000) / 1000;
    const finalSource = value ? source : 'simulated_fallback';

    // Store as latest_ndvi_value on the credit
    await pool.query(
      `UPDATE credits SET latest_ndvi_value = $1, last_recheck_at = now(), updated_at = now() WHERE id = $2`,
      [finalValue, id]
    );

    // Determine health status
    let health, flag;
    if (finalValue >= 0.6) {
      health = 'healthy';
      flag = 'Bamboo vegetation is strong and healthy.';
    } else if (finalValue >= 0.4) {
      health = 'moderate';
      flag = 'Vegetation is moderate. Monitor for changes.';
    } else {
      health = 'low';
      flag = 'Low NDVI detected. Possible vegetation loss — investigate.';
    }

    const baseline = parseFloat(row.baseline_ndvi || row.plot_ndvi || finalValue);
    const change = Math.round((finalValue - baseline) * 1000) / 1000;

    res.json({
      credit_id: id,
      record_ref: row.record_ref,
      bamboo_species: row.bamboo_species,
      baseline_ndvi: baseline,
      latest_ndvi: finalValue,
      change,
      health,
      flag,
      source: finalSource,
      checked_at: new Date().toISOString(),
    });
  } catch (err) {
    console.error('NDVI recheck error:', err.message);
    res.status(500).json({ error: 'Could not perform NDVI recheck' });
  }
});

module.exports = router;