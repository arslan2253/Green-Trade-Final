const express = require('express');
const pool = require('../db/pool');
const { requireAuth } = require('../middleware/auth');
const { translate } = require('../i18n');

const router = express.Router();

// ─── Expo Push Helper ────────────────────────────────────────────────────────
// Sends a real push notification to a device via Expo's push service.
// Non-fatal: if the push fails the notification row is still saved in the DB.
async function sendExpoPush(pushToken, title, body, data = {}) {
  if (!pushToken || !pushToken.startsWith('ExponentPushToken')) return;
  try {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ to: pushToken, title, body, data, sound: 'default' }),
    });
  } catch (err) {
    console.warn('Expo push failed (non-fatal):', err.message);
  }
}

// ─── Internal helper — called by plots.js, credits.js, kyc.js, directMessages.js ──
// Creates a notification row in the DB and optionally sends an Expo push.
// `metadata` is an optional object stored as JSONB, used by the mobile app
// to navigate when the user taps the notification (e.g. { action: 'open_messages', conversation_id: 123 }).
//
// `keys` (optional) = { titleKey, bodyKey, params } — English templates with
// {{placeholders}} plus their parameters, stored alongside the filled-in English
// title/body so the mobile app (and the push) can render the message in the
// user's language. Old callers that don't pass keys keep working unchanged.
async function createNotification(userId, title, body, type = 'info', metadata = {}, keys = null) {
  try {
    const titleKey = keys?.titleKey || null;
    const bodyKey = keys?.bodyKey || null;
    const params = keys?.params || null;
    await pool.query(
      `INSERT INTO notifications (user_id, title, body, type, metadata, title_key, body_key, params)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [userId, title, body, type, JSON.stringify(metadata), titleKey, bodyKey, params ? JSON.stringify(params) : null]
    );
    // Fetch push token and language, then fire a real push in the user's language
    const tokenRes = await pool.query(
      `SELECT push_token, language FROM users WHERE id = $1`, [userId]
    );
    const row = tokenRes.rows[0] || {};
    const lang = row.language === 'ur' ? 'ur' : 'en';
    const params_ = params || {};
    const pushTitle = titleKey ? translate(lang, titleKey, params_) : title;
    const pushBody = bodyKey ? translate(lang, bodyKey, params_) : body;
    await sendExpoPush(row.push_token, pushTitle, pushBody, metadata);
  } catch (err) {
    console.warn('createNotification error (non-fatal):', err.message);
  }
}

// ─── GET /api/notifications ──────────────────────────────────────────────────
// Returns all notifications for the logged-in user, newest first.
router.get('/', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, title, body, type, is_read, metadata, title_key, body_key, params, created_at
       FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [req.user.id]
    );
    const unread = result.rows.filter(n => !n.is_read).length;
    res.json({ notifications: result.rows, unread_count: unread });
  } catch (err) {
    console.error('Fetch notifications error:', err.message);
    res.status(500).json({ error: 'Could not fetch notifications' });
  }
});

// ─── PATCH /api/notifications/read-all ──────────────────────────────────────
// Marks all notifications as read for the logged-in user.
router.patch('/read-all', requireAuth, async (req, res) => {
  try {
    await pool.query(
      `UPDATE notifications SET is_read = TRUE WHERE user_id = $1`,
      [req.user.id]
    );
    res.json({ ok: true });
  } catch (err) {
    console.error('Mark read error:', err.message);
    res.status(500).json({ error: 'Could not mark notifications as read' });
  }
});

// ─── PATCH /api/notifications/:id/read ──────────────────────────────────────
// Marks a single notification as read.
router.patch('/:id/read', requireAuth, async (req, res) => {
  try {
    await pool.query(
      `UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2`,
      [req.params.id, req.user.id]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Could not mark notification as read' });
  }
});

module.exports = router;
module.exports.createNotification = createNotification;
