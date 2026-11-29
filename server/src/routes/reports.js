const express = require('express');
const pool = require('../db/pool');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Rewrite document_url to always use the current server's public URL.
// Strips any old hardcoded IP and replaces with BACKEND_PUBLIC_URL from env.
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

// GET /api/reports/plots
// Admin: list all plots with basic info for report selection
// Farmer: list only their own plots
router.get('/plots', requireAuth, async (req, res) => {
  try {
    const isAdmin = req.user.role === 'admin';
    const query = isAdmin
      ? `SELECT lp.id, lp.status, lp.bamboo_species, lp.claimed_area_acres,
                lp.ndvi_value, lp.confidence_score, lp.created_at,
                lr.record_ref, lr.region,
                u.name AS farmer_name, u.email AS farmer_email
         FROM land_plots lp
         JOIN land_records lr ON lr.id = lp.land_record_id
         JOIN users u ON u.id = lp.farmer_id
         ORDER BY lp.created_at DESC`
      : `SELECT lp.id, lp.status, lp.bamboo_species, lp.claimed_area_acres,
                lp.ndvi_value, lp.confidence_score, lp.created_at,
                lr.record_ref, lr.region,
                u.name AS farmer_name, u.email AS farmer_email
         FROM land_plots lp
         JOIN land_records lr ON lr.id = lp.land_record_id
         JOIN users u ON u.id = lp.farmer_id
         WHERE lp.farmer_id = $1
         ORDER BY lp.created_at DESC`;

    const result = isAdmin
      ? await pool.query(query)
      : await pool.query(query, [req.user.id]);

    res.json({ plots: result.rows });
  } catch (err) {
    console.error('Reports plots list error:', err.message);
    res.status(500).json({ error: 'Could not fetch plots for reporting' });
  }
});

// GET /api/reports/:plotId
// Full compliance report data for a single plot
// Admin can access any; farmer only their own
router.get('/:plotId', requireAuth, async (req, res) => {
  const { plotId } = req.params;
  const isAdmin = req.user.role === 'admin';

  try {
    // ── 1. Plot + land record + farmer ──────────────────────────
    const plotResult = await pool.query(
      `SELECT lp.*,
              lr.record_ref, lr.owner_name_on_file, lr.registered_area_acres,
              lr.region, lr.owner_cnic_on_file,
              u.name AS farmer_name, u.email AS farmer_email,
              u.phone AS farmer_phone, u.cnic AS farmer_cnic,
              u.receiving_account,
              v.name AS verified_by_name, v.email AS verified_by_email
       FROM land_plots lp
       JOIN land_records lr ON lr.id = lp.land_record_id
       JOIN users u ON u.id = lp.farmer_id
       LEFT JOIN users v ON v.id = lp.verified_by
       WHERE lp.id = $1 ${isAdmin ? '' : 'AND lp.farmer_id = $2'}`,
      isAdmin ? [plotId] : [plotId, req.user.id]
    );

    if (plotResult.rows.length === 0) {
      return res.status(404).json({ error: 'Plot not found or access denied' });
    }
    const plot = plotResult.rows[0];

    // ── 2. Credits issued for this plot ─────────────────────────
    const creditsResult = await pool.query(
      `SELECT c.*,
              buyer.name AS buyer_name, buyer.organization AS buyer_organization,
              buyer.email AS buyer_email
       FROM credits c
       LEFT JOIN users buyer ON buyer.id = c.buyer_id
       WHERE c.plot_id = $1
       ORDER BY c.created_at ASC`,
      [plotId]
    );
    const credits = creditsResult.rows;

    // ── 3. Credit status history (audit trail) ──────────────────
    const historyResult = await pool.query(
      `SELECT csh.*, u.name AS changed_by_name, u.role AS changed_by_role
       FROM credit_status_history csh
       LEFT JOIN users u ON u.id = csh.changed_by
       WHERE csh.credit_id = ANY(
         SELECT id FROM credits WHERE plot_id = $1
       )
       ORDER BY csh.changed_at ASC`,
      [plotId]
    );
    const statusHistory = historyResult.rows;

    // ── 4. Transactions summary ──────────────────────────────────
    const soldCredits = credits.filter(c => ['sold', 'under_review'].includes(c.status) && c.buyer_id);
    const totalRevenue = soldCredits.reduce((s, c) => s + parseFloat(c.listed_price || 0), 0);
    const totalFarmerAmount = soldCredits.reduce((s, c) => s + parseFloat(c.farmer_amount || c.listed_price * 0.8 || 0), 0);
    const totalAdminAmount = soldCredits.reduce((s, c) => s + parseFloat(c.admin_amount || c.listed_price * 0.2 || 0), 0);
    const totalTons = credits.reduce((s, c) => s + parseFloat(c.sequestration_estimate_tons || 0), 0);

    // ── 5. Build audit trail events ──────────────────────────────
    const auditTrail = [];

    // Plot creation
    auditTrail.push({
      timestamp: plot.created_at,
      event: 'PLOT_SUBMITTED',
      actor: plot.farmer_name,
      role: 'farmer',
      detail: `Land plot submitted for ${plot.bamboo_species} on ${plot.claimed_area_acres} acres (${plot.record_ref})`,
    });

    // NDVI verification
    if (plot.ndvi_value != null) {
      auditTrail.push({
        timestamp: plot.created_at,
        event: 'NDVI_CALCULATED',
        actor: 'System (Earth Engine)',
        role: 'system',
        detail: `NDVI value calculated: ${plot.ndvi_value} | Confidence score: ${plot.confidence_score}/100`,
      });
    }

    // Flags
    if (Array.isArray(plot.flag_reasons) && plot.flag_reasons.length > 0) {
      auditTrail.push({
        timestamp: plot.created_at,
        event: 'FLAGS_RAISED',
        actor: 'System',
        role: 'system',
        detail: `${plot.flag_reasons.length} flag(s) raised: ${plot.flag_reasons.join('; ')}`,
      });
    }

    // Admin verification
    if (plot.verified_at) {
      auditTrail.push({
        timestamp: plot.verified_at,
        event: plot.status === 'verified' ? 'PLOT_APPROVED' : 'PLOT_REJECTED',
        actor: plot.verified_by_name || 'Admin',
        role: 'admin',
        detail: plot.status === 'verified'
          ? `Plot approved and verified by ${plot.verified_by_name || 'Admin'}`
          : `Plot rejected by ${plot.verified_by_name || 'Admin'}${plot.review_comment ? ': ' + plot.review_comment : ''}`,
      });
    }

    // Credit events
    credits.forEach(c => {
      auditTrail.push({
        timestamp: c.created_at,
        event: 'CREDIT_ISSUED',
        actor: 'System',
        role: 'system',
        detail: `Carbon credit issued: ${c.sequestration_estimate_tons} tCO₂e | Suggested price: $${c.suggested_price || 'N/A'}`,
      });

      if (c.listed_at) {
        auditTrail.push({
          timestamp: c.listed_at,
          event: 'CREDIT_LISTED',
          actor: plot.farmer_name,
          role: 'farmer',
          detail: `Credit listed on marketplace at $${c.listed_price}`,
        });
      }

      if (c.sold_at) {
        auditTrail.push({
          timestamp: c.sold_at,
          event: 'CREDIT_SOLD',
          actor: c.buyer_name || 'Buyer',
          role: 'buyer',
          detail: `Credit purchased by ${c.buyer_name || 'Unknown'}${c.buyer_organization ? ` (${c.buyer_organization})` : ''} for $${c.listed_price} | Farmer: $${c.farmer_amount || (c.listed_price * 0.8).toFixed(2)} | Platform: $${c.admin_amount || (c.listed_price * 0.2).toFixed(2)}`,
        });
      }

      if (c.payout_status === 'paid' && c.sold_at) {
        auditTrail.push({
          timestamp: c.updated_at,
          event: 'PAYOUT_COMPLETED',
          actor: 'Platform Admin',
          role: 'admin',
          detail: `Farmer payout confirmed: $${c.farmer_amount || (c.listed_price * 0.8).toFixed(2)} sent to ${plot.receiving_account || 'account on file'}`,
        });
      }
    });

    // Status history from DB
    statusHistory.forEach(h => {
      auditTrail.push({
        timestamp: h.changed_at,
        event: 'STATUS_CHANGE',
        actor: h.changed_by_name || 'System',
        role: h.changed_by_role || 'system',
        detail: `Credit status changed: ${h.old_status || 'N/A'} → ${h.new_status}${h.reason ? ' | ' + h.reason : ''}`,
      });
    });

    // Sort audit trail by timestamp
    auditTrail.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

    // ── 6. Compose report ────────────────────────────────────────
    const report = {
      generated_at: new Date().toISOString(),
      report_id: `GT-RPT-${plot.record_ref}-${Date.now()}`,
      standard_framework: 'Voluntary Carbon Standard (VCS) / Gold Standard Compatible',

      project: {
        plot_id: plot.id,
        record_ref: plot.record_ref,
        region: plot.region,
        status: plot.status,
        bamboo_species: plot.bamboo_species,
        claimed_area_acres: plot.claimed_area_acres,
        calculated_area_acres: plot.calculated_area_acres,
        density_per_acre: plot.density_per_acre,
        age_years: plot.age_years,
        registered_area_acres: plot.registered_area_acres,
        submission_date: plot.created_at,
        verification_date: plot.verified_at,
        document_url: resolveDocumentUrl(plot.document_url),
      },

      verification: {
        ndvi_value: plot.ndvi_value,
        ndvi_baseline: plot.ndvi_baseline,
        confidence_score: plot.confidence_score,
        cnic_match: plot.cnic_match,
        flag_reasons: plot.flag_reasons || [],
        review_comment: plot.review_comment,
        verified_by: plot.verified_by_name,
        verified_by_email: plot.verified_by_email,
      },

      farmer: {
        name: plot.farmer_name,
        email: plot.farmer_email,
        phone: plot.farmer_phone,
        cnic: plot.farmer_cnic,
        receiving_account: plot.receiving_account,
      },

      land_record: {
        record_ref: plot.record_ref,
        owner_on_file: plot.owner_name_on_file,
        cnic_on_file: plot.owner_cnic_on_file,
        registered_area_acres: plot.registered_area_acres,
        region: plot.region,
      },

      credits,

      transactions: {
        total_credits_issued: credits.length,
        total_credits_sold: soldCredits.length,
        total_sequestration_tons: Math.round(totalTons * 100) / 100,
        total_revenue_usd: Math.round(totalRevenue * 100) / 100,
        farmer_total_usd: Math.round(totalFarmerAmount * 100) / 100,
        platform_total_usd: Math.round(totalAdminAmount * 100) / 100,
      },

      audit_trail: auditTrail,
    };

    res.json({ report });
  } catch (err) {
    console.error('Report generation error:', err.message);
    res.status(500).json({ error: 'Could not generate compliance report' });
  }
});

module.exports = router;
