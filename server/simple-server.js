const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');

const app = express();
app.use(cors());
app.use(express.json());

// Mock user storage
const mockUsers = new Map();

// Health endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'greentrade-server (MOCK MODE)', time: new Date().toISOString() });
});

// Signup endpoint
app.post('/api/auth/signup', (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    if (!name || !email || !password || !role) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    if (mockUsers.has(email)) {
      return res.status(409).json({ error: 'Email already exists' });
    }

    const user = {
      id: Math.random().toString(36).substr(2, 9),
      name,
      email,
      role,
      created_at: new Date().toISOString()
    };

    mockUsers.set(email, { ...user, password });

    const token = jwt.sign(
      { id: user.id, role: user.role, email: user.email },
      'test-secret',
      { expiresIn: '7d' }
    );

    res.status(201).json({ user, token });
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ error: 'Server error', details: err.message });
  }
});

// Login endpoint
app.post('/api/auth/login', (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    const user = mockUsers.get(email);
    if (!user || user.password !== password) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role, email: user.email },
      'test-secret',
      { expiresIn: '7d' }
    );

    const { password: _, ...safeUser } = user;
    res.json({ user: safeUser, token });
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ error: 'Server error', details: err.message });
  }
});

const PORT = 4000;
const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ GreenTrade server running on http://0.0.0.0:${PORT}`);
  console.log(`✅ MOCK MODE - Using in-memory storage`);
  console.log(`ℹ️  Available endpoints:`);
  console.log(`   GET  /api/health`);
  console.log(`   POST /api/auth/signup - {"name","email","password","role"}`);
  console.log(`   POST /api/auth/login  - {"email","password"}`);
});

server.setTimeout(30000);
