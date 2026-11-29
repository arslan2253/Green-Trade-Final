const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const pool = require('../db/pool');

const router = express.Router();

// Simple in-memory rate limiter for login — 5 failed attempts locks for 15 min
const loginAttempts = new Map(); // email -> { count, lockedUntil }
const MAX_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000; // 15 minutes

function checkRateLimit(email) {
  const entry = loginAttempts.get(email);
  if (!entry) return null;
  if (entry.lockedUntil && Date.now() < entry.lockedUntil) {
    const mins = Math.ceil((entry.lockedUntil - Date.now()) / 60000);
    return `Too many failed attempts. Try again in ${mins} minute${mins !== 1 ? 's' : ''}.`;
  }
  return null;
}

function recordFailedAttempt(email) {
  const entry = loginAttempts.get(email) || { count: 0, lockedUntil: null };
  entry.count += 1;
  if (entry.count >= MAX_ATTEMPTS) {
    entry.lockedUntil = Date.now() + LOCK_MS;
    entry.count = 0; // reset counter after locking
  }
  loginAttempts.set(email, entry);
}

function clearAttempts(email) {
  loginAttempts.delete(email);
}

// ============================================================
// POST /api/auth/signup
// ============================================================
router.post('/signup', async (req, res) => {
  try {
    const { name, email, password, role, phone, organization, receiving_account, bank_name, branch_code } = req.body;

    if (!name || !email || !password || !role) {
      return res.status(400).json({ error: 'name, email, password, and role are required' });
    }

    if (!['farmer', 'buyer', 'admin'].includes(role)) {
      return res.status(400).json({ error: "role must be 'farmer', 'buyer', or 'admin'" });
    }

    // ── Name validation ───────────────────────────────────────────
    const cleanName = name.trim();
    if (cleanName.length < 3) {
      return res.status(400).json({ error: 'Name must be at least 3 characters long' });
    }
    // Latin or Urdu/Arabic-script letters (farmers may write their name in Urdu)
    if (!/^[a-zA-Z\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF\s'\-]+$/.test(cleanName)) {
      return res.status(400).json({ error: 'Name can only contain letters, spaces, hyphens, and apostrophes' });
    }

    // ── Email validation ──────────────────────────────────────────
    const cleanEmail = email.toLowerCase().trim();
    // Local part must start with a letter, min 2 chars before @, standard domain
    const emailRegex = /^[a-zA-Z][a-zA-Z0-9._%+\-]{1,}@[a-zA-Z0-9][a-zA-Z0-9\-]*\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({ error: 'Enter a valid email (e.g. yourname@gmail.com). Must start with a letter.' });
    }
    if (cleanEmail.includes('..')) {
      return res.status(400).json({ error: 'Email address contains invalid consecutive dots' });
    }

    // ── Password validation ───────────────────────────────────────
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long' });
    }
    if (!/[A-Z]/.test(password)) {
      return res.status(400).json({ error: 'Password must contain at least one uppercase letter (A–Z)' });
    }
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?`~]/.test(password)) {
      return res.status(400).json({ error: 'Password must contain at least one special character (e.g. @, #, !)' });
    }

    // ── Bank account validation for farmers ──────────────────────
    if (role === 'farmer') {
      if (!receiving_account || !receiving_account.trim()) {
        return res.status(400).json({ error: 'Bank account number is required for farmers' });
      }
      if (!/^\d{10,14}$/.test(receiving_account.trim())) {
        return res.status(400).json({ error: 'Account number must be 10–14 digits' });
      }
      // bank_name and branch_code are optional — validate format only if provided
      if (bank_name && bank_name.trim() && bank_name.trim().length < 2) {
        return res.status(400).json({ error: 'Please enter a valid bank name' });
      }
      if (branch_code && branch_code.trim() && !/^\d{4,10}$/.test(branch_code.trim())) {
        return res.status(400).json({ error: 'Branch code must be 4–10 digits (numbers only)' });
      }
    }

    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [cleanEmail]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const password_hash = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, phone, organization, receiving_account, bank_name, branch_code)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, name, email, role, phone, organization, cnic, receiving_account, bank_name, branch_code, created_at`,
      [
        cleanName, cleanEmail, password_hash, role,
        phone || null, organization || null,
        receiving_account ? receiving_account.trim() : null,
        bank_name ? bank_name.trim() : null,
        branch_code ? branch_code.trim() : null,
      ]
    );

    const user = result.rows[0];
    const token = signToken(user);

    res.status(201).json({ user, token });
  } catch (err) {
    console.error('Signup error:', err.message);
    res.status(500).json({ error: 'Internal server error during signup' });
  }
});

// ============================================================
// POST /api/auth/login
// ============================================================
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'email and password are required' });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Rate limit check
    const lockMsg = checkRateLimit(normalizedEmail);
    if (lockMsg) {
      return res.status(429).json({ error: lockMsg });
    }

    const result = await pool.query(
      `SELECT id, name, email, password_hash, role, phone, organization, cnic, receiving_account, bank_name, branch_code, created_at
       FROM users WHERE email = $1`,
      [normalizedEmail]
    );

    if (result.rows.length === 0) {
      recordFailedAttempt(normalizedEmail);
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = result.rows[0];
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      recordFailedAttempt(normalizedEmail);
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Success — clear any failed attempts
    clearAttempts(normalizedEmail);

    const { password_hash, ...safeUser } = user;
    const token = signToken(safeUser);

    res.json({ user: safeUser, token });
  } catch (err) {
    console.error('Login error:', err.message);
    res.status(500).json({ error: 'Internal server error during login' });
  }
});

function signToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role, email: user.email },
    process.env.JWT_SECRET || 'development-secret-key',
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

module.exports = router;
