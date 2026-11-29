const express = require('express');
const pool = require('../db/pool');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

// GET /api/admin/analytics
// Returns all dashboard stats in one query batch for the admin analytics screen.
router.get('/', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const [
      overviewRes,
      co2ByRegionRes,
      farmersByRegionRes,
      revenueByMonthRes,
      topSpeciesRes,
      queueRes,
    ] = await Promise.all([

      // ── 1. Platform overview numbers ──────────────────────────────
      pool.query(`
        SELECT
          (SELECT COUNT(*) FROM users WHERE role = 'farmer')                         AS total_farmers,
          (SELECT COUNT(*) FROM users WHERE role = 'buyer')                          AS total_buyers,
          (SELECT COUNT(*) FROM land_plots WHERE status = 'verified')                AS verified_plots,
          (SELECT COUNT(*) FROM land_plots WHERE status IN ('pending','flagged'))     AS pending_queue,
          (SELECT COUNT(*) FROM credits)                                              AS total_credits,
          (SELECT COUNT(*) FROM credits WHERE status = 'sold')                       AS sold_credits,
          (SELECT COALESCE(SUM(sequestration_estimate_tons),0) FROM credits)         AS total_co2_tons,
          (SELECT COALESCE(SUM(listed_price),0) FROM credits WHERE status = 'sold')  AS total_revenue_usd,
          (SELECT COALESCE(SUM(farmer_amount),0) FROM credits WHERE status = 'sold' AND payout_status = 'pending') AS pending_payouts_usd
      `),

      // ── 2. CO2 sequestered by region ──────────────────────────────
      pool.query(`
        SELECT lr.region,
               ROUND(COALESCE(SUM(c.sequestration_estimate_tons),0)::numeric, 2) AS co2_tons,
               COUNT(DISTINCT lp.farmer_id) AS farmer_count
        FROM land_records lr
        JOIN land_plots lp ON lp.land_record_id = lr.id AND lp.status = 'verified'
        LEFT JOIN credits c ON c.plot_id = lp.id
        GROUP BY lr.region
        ORDER BY co2_tons DESC
      `),

      // ── 3. Active farmers by region ───────────────────────────────
      pool.query(`
        SELECT lr.region,
               COUNT(DISTINCT lp.farmer_id) AS active_farmers
        FROM land_records lr
        JOIN land_plots lp ON lp.land_record_id = lr.id
        WHERE lp.status IN ('pending','flagged','verified')
        GROUP BY lr.region
        ORDER BY active_farmers DESC
      `),

      // ── 4. Revenue by month (last 6 months) ───────────────────────
      pool.query(`
        SELECT TO_CHAR(sold_at, 'Mon YYYY')   AS month,
               DATE_TRUNC('month', sold_at)   AS month_ts,
               COUNT(*)                        AS sales,
               ROUND(SUM(listed_price)::numeric, 2) AS revenue_usd,
               ROUND(SUM(sequestration_estimate_tons)::numeric, 2) AS co2_tons
        FROM credits
        WHERE status = 'sold'
          AND sold_at >= NOW() - INTERVAL '6 months'
        GROUP BY month, month_ts
        ORDER BY month_ts ASC
      `),

      // ── 5. Top bamboo species by CO2 ─────────────────────────────
      pool.query(`
        SELECT lp.bamboo_species,
               COUNT(DISTINCT lp.id)                                        AS plot_count,
               ROUND(COALESCE(SUM(c.sequestration_estimate_tons),0)::numeric,2) AS co2_tons,
               ROUND(COALESCE(AVG(lp.ndvi_value),0)::numeric, 3)            AS avg_ndvi
        FROM land_plots lp
        LEFT JOIN credits c ON c.plot_id = lp.id
        WHERE lp.status = 'verified'
        GROUP BY lp.bamboo_species
        ORDER BY co2_tons DESC
        LIMIT 6
      `),

      // ── 6. Pending queue breakdown ────────────────────────────────
      pool.query(`
        SELECT status, COUNT(*) AS count
        FROM land_plots
        WHERE status IN ('pending','flagged','verified','rejected')
        GROUP BY status
      `),
    ]);

    const overview = overviewRes.rows[0];

    res.json({
      overview: {
        total_farmers:      parseInt(overview.total_farmers),
        total_buyers:       parseInt(overview.total_buyers),
        verified_plots:     parseInt(overview.verified_plots),
        pending_queue:      parseInt(overview.pending_queue),
        total_credits:      parseInt(overview.total_credits),
        sold_credits:       parseInt(overview.sold_credits),
        total_co2_tons:     parseFloat(overview.total_co2_tons),
        total_revenue_usd:  parseFloat(overview.total_revenue_usd),
        pending_payouts_usd: parseFloat(overview.pending_payouts_usd),
      },
      co2_by_region:      co2ByRegionRes.rows,
      farmers_by_region:  farmersByRegionRes.rows,
      revenue_by_month:   revenueByMonthRes.rows,
      top_species:        topSpeciesRes.rows,
      queue_breakdown:    queueRes.rows,
      generated_at:       new Date().toISOString(),
    });
  } catch (err) {
    console.error('Analytics error:', err.message);
    res.status(500).json({ error: 'Could not load analytics' });
  }
});

module.exports = router;
