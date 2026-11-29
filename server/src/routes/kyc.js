const express = require('express');
const pool = require('../db/pool');
const { requireAuth, requireRole } = require('../middleware/auth');
const { createNotification } = require('./notifications');

const router = express.Router();

// ─── Farmer: submit KYC ───────────────────────────────────────────────────────
// Body: { selfie_url, cnic_front_url, cnic_back_url, selfie_video_url? }
router.post('/', requireAuth, requireRole('farmer'), async (req, res) => {
  const { selfie_url, cnic_front_url, cnic_back_url, selfie_video_url } = req.body;

  if (!selfie_url || !cnic_front_url || !cnic_back_url) {
    return res.status(400).json({
      error: 'selfie_url, cnic_front_url, and cnic_back_url are all required.',
    });
  }

  try {
    // Only one active KYC per farmer at a time
    const existing = await pool.query(
      `SELECT id, status FROM kyc_submissions
       WHERE farmer_id = $1 AND status IN ('pending', 'approved')
       LIMIT 1`,
      [req.user.id]
    );
    if (existing.rows.length > 0) {
      const s = existing.rows[0].status;
      return res.status(409).json({
        error: `You already have a ${s} KYC submission. ${s === 'approved' ? 'Your identity is already verified.' : 'Please wait for admin review.'}`,
      });
    }

    const result = await pool.query(
      `INSERT INTO kyc_submissions (farmer_id, selfie_url, cnic_front_url, cnic_back_url, selfie_video_url, status)
       VALUES ($1, $2, $3, $4, $5, 'pending')
       RETURNING *`,
      [req.user.id, selfie_url, cnic_front_url, cnic_back_url, selfie_video_url || null]
    );

    // Notify admin
    const adminRes = await pool.query(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`);
    if (adminRes.rows.length > 0) {
      await createNotification(
        adminRes.rows[0].id,
        '🪪 New KYC submission',
        `A farmer has submitted identity documents for review.`,
        'info',
        {},
        {
          titleKey: '🪪 New KYC submission',
          bodyKey: 'A farmer has submitted identity documents for review.',
        }
      );
    }

    res.status(201).json({ kyc: result.rows[0] });
  } catch (err) {
    console.error('KYC submit error:', err.message);
    res.status(500).json({ error: 'Could not submit KYC' });
  }
});

// ─── Farmer: get own KYC status ───────────────────────────────────────────────
router.get('/me', requireAuth, requireRole('farmer'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, status, admin_note, created_at, reviewed_at
       FROM kyc_submissions
       WHERE farmer_id = $1
       ORDER BY created_at DESC LIMIT 1`,
      [req.user.id]
    );
    res.json({ kyc: result.rows[0] || null });
  } catch (err) {
    res.status(500).json({ error: 'Could not fetch KYC status' });
  }
});

// ─── Admin: list all KYC submissions ─────────────────────────────────────────
router.get('/', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT k.id, k.status, k.selfie_url, k.cnic_front_url, k.cnic_back_url,
              k.selfie_video_url,
              k.admin_note, k.created_at, k.reviewed_at,
              u.id AS farmer_id, u.name AS farmer_name, u.email AS farmer_email,
              u.cnic AS farmer_cnic, u.phone AS farmer_phone
       FROM kyc_submissions k
       JOIN users u ON u.id = k.farmer_id
       ORDER BY
         CASE k.status WHEN 'pending' THEN 0 ELSE 1 END,
         k.created_at DESC`
    );
    res.json({ submissions: result.rows });
  } catch (err) {
    console.error('KYC list error:', err.message);
    res.status(500).json({ error: 'Could not fetch KYC submissions' });
  }
});

// ─── Admin: approve or reject a KYC submission ───────────────────────────────
// Body: { action: 'approve' | 'reject', admin_note?: string }
router.patch('/:id', requireAuth, requireRole('admin'), async (req, res) => {
  const { id } = req.params;
  const { action, admin_note } = req.body;

  if (!['approve', 'reject'].includes(action)) {
    return res.status(400).json({ error: "action must be 'approve' or 'reject'" });
  }
  if (action === 'reject' && !admin_note?.trim()) {
    return res.status(400).json({ error: 'admin_note is required when rejecting so the farmer knows what to fix.' });
  }

  const newStatus = action === 'approve' ? 'approved' : 'rejected';

  try {
    const result = await pool.query(
      `UPDATE kyc_submissions
       SET status = $1, admin_note = $2, reviewed_by = $3, reviewed_at = now()
       WHERE id = $4 AND status = 'pending'
       RETURNING *, farmer_id`,
      [newStatus, admin_note?.trim() || null, req.user.id, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'KYC submission not found or already reviewed.' });
    }

    const kyc = result.rows[0];

    // Notify farmer (the rejection reason is the admin's own free text, kept as a parameter)
    await createNotification(
      kyc.farmer_id,
      action === 'approve' ? '✅ Identity Verified!' : '❌ KYC Rejected',
      action === 'approve'
        ? 'Your identity has been verified. You can now register your land and submit plots.'
        : `Your KYC submission was rejected. Reason: ${admin_note?.trim()}. Please resubmit with correct documents.`,
      action === 'approve' ? 'success' : 'error',
      {},
      action === 'approve'
        ? {
            titleKey: '✅ Identity Verified!',
            bodyKey: 'Your identity has been verified. You can now register your land and submit plots.',
          }
        : {
            titleKey: '❌ KYC Rejected',
            bodyKey: 'Your KYC submission was rejected. Reason: {{reason}}. Please resubmit with correct documents.',
            params: { reason: admin_note?.trim() || '' },
          }
    );

    res.json({ kyc });
  } catch (err) {
    console.error('KYC review error:', err.message);
    res.status(500).json({ error: 'Could not review KYC submission' });
  }
});

module.exports = router;
