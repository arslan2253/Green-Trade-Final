const express = require('express');
const pool = require('../db/pool');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function isValidCnic(cnic) {
  return typeof cnic === 'string' && cnic.replace(/\D/g, '').length === 13;
}

// Normalize to XXXXX-XXXXXXX-X regardless of how the user typed it
function normalizeCnic(cnic) {
  const digits = cnic.replace(/\D/g, '');
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}

// ============================================================
// GET /api/users/me
// Returns the logged-in user's own profile, including cnic (may be
// null if they haven't completed it yet). Used by the mobile app to
// decide whether to show the "complete your profile" gate before
// letting a farmer register land.
// ============================================================
router.get('/me', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, email, role, phone, organization, cnic, receiving_account, bank_name, branch_code, language, created_at
       FROM users WHERE id = $1`,
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ user: result.rows[0] });
  } catch (err) {
    console.error('Fetch profile error:', err.message);
    res.status(500).json({ error: 'Internal server error fetching profile' });
  }
});

// ============================================================
// PATCH /api/users/me
// Updates the logged-in user's own profile. Right now this is used
// specifically for the CNIC profile-completeness gate: when a farmer
// taps "Register New Land" without a saved CNIC, they're sent here
// first to set it, one time, before continuing to land registration.
// The app also sends `language` (from i18n) so push notifications can
// be written in the language the user actually reads.
//
// body: { cnic, phone?, language? }
// ============================================================
router.patch('/me', requireAuth, async (req, res) => {
  const { cnic, phone, receiving_account, bank_name, branch_code, language } = req.body;

  if (cnic !== undefined && !isValidCnic(cnic)) {
    return res.status(400).json({
      error: 'Invalid CNIC - must be 13 digits (format: XXXXX-XXXXXXX-X)',
    });
  }

  if (language !== undefined && !['en', 'ur'].includes(language)) {
    return res.status(400).json({ error: "language must be 'en' or 'ur'" });
  }

  if (receiving_account !== undefined && receiving_account.trim() && !/^\d{10,20}$/.test(receiving_account.trim())) {
    return res.status(400).json({ error: 'Account number must be 10–20 digits' });
  }

  if (branch_code !== undefined && branch_code.trim() && !/^\d{4,10}$/.test(branch_code.trim())) {
    return res.status(400).json({ error: 'Branch code must be 4–10 digits' });
  }

  const normalizedCnic = cnic ? normalizeCnic(cnic) : undefined;

  try {
    const result = await pool.query(
      `UPDATE users
       SET cnic              = COALESCE($1, cnic),
           phone             = COALESCE($2, phone),
           receiving_account = COALESCE($3, receiving_account),
           bank_name         = COALESCE($4, bank_name),
           branch_code       = COALESCE($5, branch_code),
           language          = COALESCE($6, language),
           updated_at        = now()
       WHERE id = $7
       RETURNING id, name, email, role, phone, organization, cnic, receiving_account, bank_name, branch_code, language, created_at`,
      [
        normalizedCnic || null,
        phone || null,
        receiving_account ? receiving_account.trim() : null,
        bank_name ? bank_name.trim() : null,
        branch_code ? branch_code.trim() : null,
        language || null,
        req.user.id,
      ]
    );

    res.json({ user: result.rows[0] });
  } catch (err) {
    // Postgres unique_violation code, in case another account already used this CNIC
    if (err.code === '23505') {
      return res.status(409).json({ error: 'This CNIC is already registered to another account' });
    }
    console.error('Update profile error:', err.message);
    res.status(500).json({ error: 'Internal server error updating profile' });
  }
});

// POST /api/users/push-token — store Expo push token for notifications
router.post('/push-token', requireAuth, async (req, res) => {
  const { push_token } = req.body;
  if (!push_token) return res.status(400).json({ error: 'push_token is required' });
  try {
    await pool.query(
      `UPDATE users SET push_token = $1, updated_at = now() WHERE id = $2`,
      [push_token, req.user.id]
    );
    res.json({ ok: true });
  } catch (err) {
    // push_token column may not exist yet — non-fatal, just log
    console.warn('Could not save push token (column may be missing):', err.message);
    res.json({ ok: false, reason: err.message });
  }
});

module.exports = router;
