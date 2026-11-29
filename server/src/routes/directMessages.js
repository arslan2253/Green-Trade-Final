/**
 * Direct messaging between buyers and farmers.
 * A conversation is tied to a specific credit listing so both parties
 * have context. One conversation per buyer-farmer-credit triple.
 */
const express = require('express');
const pool = require('../db/pool');
const { requireAuth } = require('../middleware/auth');
const { createNotification } = require('./notifications');

const router = express.Router();

// ─── GET /api/dm/conversations ───────────────────────────────────────────────
// Returns all conversations for the logged-in user with last message preview.
router.get('/conversations', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         conv.id,
         conv.credit_id,
         conv.buyer_id,
         conv.farmer_id,
         conv.created_at,
         -- last message
         lm.body        AS last_message,
         lm.sender_id   AS last_sender_id,
         lm.created_at  AS last_message_at,
         -- unread count for the requesting user
         (SELECT COUNT(*) FROM direct_messages dm2
          WHERE dm2.conversation_id = conv.id
            AND dm2.sender_id != $1
            AND dm2.is_read = FALSE)  AS unread_count,
         -- other party info
         buyer.name           AS buyer_name,
         buyer.organization   AS buyer_organization,
         farmer.name          AS farmer_name,
         -- credit info
         lp.bamboo_species,
         lr.record_ref,
         lr.region,
         c.listed_price,
         c.status AS credit_status
       FROM dm_conversations conv
       JOIN users buyer  ON buyer.id  = conv.buyer_id
       JOIN users farmer ON farmer.id = conv.farmer_id
       LEFT JOIN LATERAL (
         SELECT body, sender_id, created_at
         FROM direct_messages
         WHERE conversation_id = conv.id
         ORDER BY created_at DESC LIMIT 1
       ) lm ON TRUE
       LEFT JOIN credits c     ON c.id  = conv.credit_id
       LEFT JOIN land_plots lp ON lp.id = c.plot_id
       LEFT JOIN land_records lr ON lr.id = lp.land_record_id
       WHERE conv.buyer_id = $1 OR conv.farmer_id = $1
       ORDER BY COALESCE(lm.created_at, conv.created_at) DESC`,
      [req.user.id]
    );
    res.json({ conversations: result.rows });
  } catch (err) {
    console.error('DM conversations error:', err.message);
    res.status(500).json({ error: 'Could not fetch conversations' });
  }
});

// ─── GET /api/dm/conversations/:id/messages ──────────────────────────────────
// Returns messages in a conversation and marks them as read.
router.get('/conversations/:id/messages', requireAuth, async (req, res) => {
  const { id } = req.params;
  try {
    // Verify the user is a participant
    const conv = await pool.query(
      `SELECT * FROM dm_conversations WHERE id = $1 AND (buyer_id = $2 OR farmer_id = $2)`,
      [id, req.user.id]
    );
    if (conv.rows.length === 0) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    // Fetch messages
    const result = await pool.query(
      `SELECT dm.id, dm.body, dm.sender_id, dm.is_read, dm.created_at,
              u.name AS sender_name, u.role AS sender_role
       FROM direct_messages dm
       JOIN users u ON u.id = dm.sender_id
       WHERE dm.conversation_id = $1
       ORDER BY dm.created_at ASC`,
      [id]
    );

    // Mark all messages from the other party as read
    await pool.query(
      `UPDATE direct_messages
       SET is_read = TRUE
       WHERE conversation_id = $1 AND sender_id != $2 AND is_read = FALSE`,
      [id, req.user.id]
    );

    res.json({ messages: result.rows, conversation: conv.rows[0] });
  } catch (err) {
    console.error('DM messages error:', err.message);
    res.status(500).json({ error: 'Could not fetch messages' });
  }
});

// ─── POST /api/dm/conversations ──────────────────────────────────────────────
// Start a new conversation (buyer only) or return existing one.
// Body: { credit_id, body }
router.post('/conversations', requireAuth, async (req, res) => {
  const { credit_id, body } = req.body;

  if (!credit_id) return res.status(400).json({ error: 'credit_id is required' });
  if (!body?.trim()) return res.status(400).json({ error: 'First message body is required' });
  if (body.trim().length > 2000) return res.status(400).json({ error: 'Message too long (max 2000 chars)' });

  try {
    // Get the credit + farmer info
    const creditRes = await pool.query(
      `SELECT c.id, c.farmer_id, c.status,
              lp.bamboo_species, lr.record_ref, lr.region
       FROM credits c
       JOIN land_plots lp   ON lp.id = c.plot_id
       JOIN land_records lr ON lr.id = lp.land_record_id
       WHERE c.id = $1`,
      [credit_id]
    );
    if (creditRes.rows.length === 0) {
      return res.status(404).json({ error: 'Credit not found' });
    }
    const credit = creditRes.rows[0];

    // Only buyers can start conversations; farmers can't message themselves
    if (req.user.role !== 'buyer') {
      return res.status(403).json({ error: 'Only buyers can start conversations' });
    }
    if (credit.farmer_id === req.user.id) {
      return res.status(400).json({ error: 'You cannot message yourself' });
    }

    // Upsert conversation — one per buyer+farmer+credit
    const convRes = await pool.query(
      `INSERT INTO dm_conversations (credit_id, buyer_id, farmer_id)
       VALUES ($1, $2, $3)
       ON CONFLICT (credit_id, buyer_id, farmer_id) DO UPDATE
         SET credit_id = EXCLUDED.credit_id
       RETURNING *`,
      [credit_id, req.user.id, credit.farmer_id]
    );
    const conversation = convRes.rows[0];

    // Insert first message
    const msgRes = await pool.query(
      `INSERT INTO direct_messages (conversation_id, sender_id, body)
       VALUES ($1, $2, $3) RETURNING *`,
      [conversation.id, req.user.id, body.trim()]
    );

    // Notify farmer
    await createNotification(
      credit.farmer_id,
      '💬 New message',
      `A buyer sent you a message about your ${credit.bamboo_species} plot (${credit.record_ref}).`,
      'info',
      { action: 'open_messages', conversation_id: conversation.id },
      {
        titleKey: '💬 New message',
        bodyKey: 'A buyer sent you a message about your {{species}} plot ({{ref}}).',
        params: { species: credit.bamboo_species, ref: credit.record_ref },
      }
    );

    res.status(201).json({ conversation, message: msgRes.rows[0] });
  } catch (err) {
    console.error('DM start conversation error:', err.message);
    res.status(500).json({ error: 'Could not start conversation' });
  }
});

// ─── POST /api/dm/conversations/:id/messages ─────────────────────────────────
// Send a message in an existing conversation.
// Body: { body }
router.post('/conversations/:id/messages', requireAuth, async (req, res) => {
  const { id } = req.params;
  const { body } = req.body;

  if (!body?.trim()) return res.status(400).json({ error: 'Message body is required' });
  if (body.trim().length > 2000) return res.status(400).json({ error: 'Message too long (max 2000 chars)' });

  try {
    const conv = await pool.query(
      `SELECT * FROM dm_conversations WHERE id = $1 AND (buyer_id = $2 OR farmer_id = $2)`,
      [id, req.user.id]
    );
    if (conv.rows.length === 0) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    const conversation = conv.rows[0];

    const msgRes = await pool.query(
      `INSERT INTO direct_messages (conversation_id, sender_id, body)
       VALUES ($1, $2, $3) RETURNING *`,
      [id, req.user.id, body.trim()]
    );

    // Notify the other party
    const recipientId = req.user.id === conversation.buyer_id
      ? conversation.farmer_id
      : conversation.buyer_id;

    const senderRes = await pool.query(`SELECT name FROM users WHERE id = $1`, [req.user.id]);
    const senderName = senderRes.rows[0]?.name || 'Someone';

    await createNotification(
      recipientId,
      `💬 ${senderName}`,
      body.trim().slice(0, 100),
      'info',
      { action: 'open_conversation', conversation_id: parseInt(id) },
      // The message body is the sender's own words — shown exactly as written,
      // never machine-translated. Only the title template is stored as a key.
      {
        titleKey: '💬 {{name}}',
        params: { name: senderName },
      }
    );

    res.status(201).json({ message: msgRes.rows[0] });
  } catch (err) {
    console.error('DM send message error:', err.message);
    res.status(500).json({ error: 'Could not send message' });
  }
});

// ─── GET /api/dm/unread ───────────────────────────────────────────────────────
// Returns total unread message count for the bell badge.
router.get('/unread', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT COUNT(*) AS unread
       FROM direct_messages dm
       JOIN dm_conversations conv ON conv.id = dm.conversation_id
       WHERE (conv.buyer_id = $1 OR conv.farmer_id = $1)
         AND dm.sender_id != $1
         AND dm.is_read = FALSE`,
      [req.user.id]
    );
    res.json({ unread: parseInt(result.rows[0].unread) });
  } catch (err) {
    res.status(500).json({ error: 'Could not fetch unread count' });
  }
});

module.exports = router;
