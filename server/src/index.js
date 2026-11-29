require('dotenv').config();
const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/auth');
const plotRoutes = require('./routes/plots');
const userRoutes = require('./routes/users');
const creditRoutes = require('./routes/credits');
const uploadRoutes = require('./routes/uploads');
const chatRoutes = require('./routes/chat');
const safepayRoutes = require('./routes/safepay');
const reportRoutes = require('./routes/reports');
const notificationRoutes = require('./routes/notifications');
const analyticsRoutes = require('./routes/analytics');
const dmRoutes = require('./routes/directMessages');
const kycRoutes = require('./routes/kyc');
const voiceRoutes = require('./routes/voice');

const app = express();

app.use(cors());
app.use(express.json({ limit: '120mb' })); // large enough for base64-encoded video uploads (up to ~80 MB raw → ~107 MB base64)

// Health check endpoint (no database needed)
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    service: 'greentrade-server', 
    time: new Date().toISOString(),
    database: process.env.DATABASE_URL ? 'configured' : 'not configured',
    mode: 'running'
  });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/plots', plotRoutes);
app.use('/api/users', userRoutes);
app.use('/api/credits', creditRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/safepay', safepayRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin/analytics', analyticsRoutes);
app.use('/api/dm', dmRoutes);
app.use('/api/kyc', kycRoutes);
app.use('/api/voice', voiceRoutes);

// Serve uploaded files statically
const path = require('path');
const uploadsDir = path.join(__dirname, '../uploads');
app.use('/uploads', express.static(uploadsDir));

// Tiny HTML status page for browsers — the API itself is JSON-only, and some
// embedded browser panes render raw JSON as a blank page.
app.get('/', (req, res) => {
  res.type('html').send(`<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GreenTrade server</title>
<style>
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0d1512;color:#e8f0ec;
       font:15px/1.6 -apple-system,Segoe UI,Roboto,sans-serif}
  .card{background:#14211b;border:1px solid #24352c;border-radius:16px;padding:32px 36px;max-width:460px;width:100%}
  h1{margin:0 0 4px;font-size:20px} .dot{display:inline-block;width:10px;height:10px;border-radius:50%;background:#3ecf8e;margin-right:8px}
  .row{display:flex;justify-content:space-between;border-top:1px solid #24352c;padding:8px 0;font-size:14px}
  .row:first-of-type{border-top:none;margin-top:14px} .k{color:#8fa89b} a{color:#3ecf8e;text-decoration:none}
  code{background:#0d1512;border-radius:6px;padding:2px 7px;font-size:13px}
</style></head><body><div class="card">
  <h1><span class="dot"></span>GreenTrade server</h1>
  <div style="color:#8fa89b;font-size:13px">API is running — the mobile app talks to this address.</div>
  <div class="row"><span class="k">Status</span><span>ok</span></div>
  <div class="row"><span class="k">Database</span><span>${process.env.DATABASE_URL ? 'configured' : 'not configured'}</span></div>
  <div class="row"><span class="k">Server time</span><span>${new Date().toISOString()}</span></div>
  <div class="row"><span class="k">Health JSON</span><a href="/api/health">/api/health</a></div>
</div></body></html>`);
});

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Error:', err.message, err.stack);
  res.status(500).json({ 
    error: 'Server error',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

const PORT = process.env.PORT || 4000;
const HOST = process.env.HOST || '0.0.0.0';

// Add push_token column if it doesn't exist yet (safe to run on every start)
const pool = require('./db/pool');
pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS push_token TEXT`)
  .catch(err => console.warn('push_token migration skipped:', err.message));

// Add review_comment column for admin rejection reasons
pool.query(`ALTER TABLE land_plots ADD COLUMN IF NOT EXISTS review_comment TEXT`)
  .catch(err => console.warn('review_comment migration skipped:', err.message));

// Multi-file upload: document_urls array column
pool.query(`ALTER TABLE land_plots ADD COLUMN IF NOT EXISTS document_urls JSONB DEFAULT '[]'`)
  .catch(err => console.warn('document_urls migration skipped:', err.message));

// Dispute flow columns
pool.query(`ALTER TABLE credits ADD COLUMN IF NOT EXISTS dispute_reason TEXT`)
  .catch(err => console.warn('dispute_reason migration skipped:', err.message));
pool.query(`ALTER TABLE credits ADD COLUMN IF NOT EXISTS disputed_at TIMESTAMPTZ`)
  .catch(err => console.warn('disputed_at migration skipped:', err.message));
pool.query(`ALTER TABLE credits ADD COLUMN IF NOT EXISTS admin_dispute_note TEXT`)
  .catch(err => console.warn('admin_dispute_note migration skipped:', err.message));
pool.query(`ALTER TABLE credits ADD COLUMN IF NOT EXISTS dispute_resolved_at TIMESTAMPTZ`)
  .catch(err => console.warn('dispute_resolved_at migration skipped:', err.message));
// farmer_id is referenced in dispute logic — add if missing
pool.query(`ALTER TABLE credits ADD COLUMN IF NOT EXISTS farmer_id UUID REFERENCES users(id)`)
  .catch(err => console.warn('farmer_id migration skipped:', err.message));
// latest_ndvi_value used in recheck and disputes
pool.query(`ALTER TABLE credits ADD COLUMN IF NOT EXISTS latest_ndvi_value NUMERIC(4,3)`)
  .catch(err => console.warn('latest_ndvi_value migration skipped:', err.message));

// Notifications table — user_id must be TEXT (UUID) to match users.id
pool.query(`
  CREATE TABLE IF NOT EXISTS notifications (
    id           SERIAL PRIMARY KEY,
    user_id      TEXT NOT NULL,
    title        TEXT NOT NULL,
    body         TEXT NOT NULL,
    type         TEXT NOT NULL DEFAULT 'info',
    is_read      BOOLEAN NOT NULL DEFAULT FALSE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
  )
`).catch(err => console.warn('notifications table migration skipped:', err.message));

// Fix existing notifications table if user_id was created as INTEGER
pool.query(`ALTER TABLE notifications ALTER COLUMN user_id TYPE TEXT USING user_id::TEXT`)
  .catch(() => { /* already TEXT or table doesn't exist yet — safe to ignore */ });

// Add metadata JSONB column to notifications for navigation actions (e.g. open conversation)
pool.query(`ALTER TABLE notifications ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'`)
  .catch(err => console.warn('notifications metadata migration skipped:', err.message));

// i18n: stored message keys + parameters so the mobile app can render
// notifications in the user's language. title_key/body_key hold the English
// templates with {{placeholders}}; params holds the values. The filled-in
// English title/body stay as before, so old clients and admin views work.
pool.query(`ALTER TABLE notifications ADD COLUMN IF NOT EXISTS title_key TEXT`)
  .catch(err => console.warn('notifications title_key migration skipped:', err.message));
pool.query(`ALTER TABLE notifications ADD COLUMN IF NOT EXISTS body_key TEXT`)
  .catch(err => console.warn('notifications body_key migration skipped:', err.message));
pool.query(`ALTER TABLE notifications ADD COLUMN IF NOT EXISTS params JSONB`)
  .catch(err => console.warn('notifications params migration skipped:', err.message));

// i18n: verification flags/warnings as stable codes with parameters
// ([{ key, params }] aligned index-wise with flag_reasons/warning_reasons)
// so farmers can read them in their language. Admins keep seeing the English sentences.
pool.query(`ALTER TABLE land_plots ADD COLUMN IF NOT EXISTS flag_codes JSONB DEFAULT '[]'`)
  .catch(err => console.warn('flag_codes migration skipped:', err.message));
pool.query(`ALTER TABLE land_plots ADD COLUMN IF NOT EXISTS warning_codes JSONB DEFAULT '[]'`)
  .catch(err => console.warn('warning_codes migration skipped:', err.message));

// i18n: the user's language ('en' | 'ur'), set from the app so push
// notifications can be sent in the language the user actually reads.
pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS language TEXT DEFAULT 'en'`)
  .catch(err => console.warn('users language migration skipped:', err.message));

// Direct messaging tables
pool.query(`
  CREATE TABLE IF NOT EXISTS dm_conversations (
    id          SERIAL PRIMARY KEY,
    credit_id   UUID NOT NULL REFERENCES credits(id) ON DELETE CASCADE,
    buyer_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    farmer_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (credit_id, buyer_id, farmer_id)
  )
`).catch(err => console.warn('dm_conversations migration skipped:', err.message));

pool.query(`
  CREATE TABLE IF NOT EXISTS direct_messages (
    id               SERIAL PRIMARY KEY,
    conversation_id  INTEGER NOT NULL REFERENCES dm_conversations(id) ON DELETE CASCADE,
    sender_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    body             TEXT NOT NULL,
    is_read          BOOLEAN NOT NULL DEFAULT FALSE,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
  )
`).catch(err => console.warn('direct_messages migration skipped:', err.message));

pool.query(`CREATE INDEX IF NOT EXISTS idx_dm_conv_id ON direct_messages(conversation_id)`)
  .catch(() => {});

// KYC submissions table
pool.query(`
  CREATE TABLE IF NOT EXISTS kyc_submissions (
    id            SERIAL PRIMARY KEY,
    farmer_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    selfie_url    TEXT NOT NULL,
    cnic_front_url TEXT NOT NULL,
    cnic_back_url  TEXT NOT NULL,
    selfie_video_url TEXT,
    status        TEXT NOT NULL DEFAULT 'pending',
    admin_note    TEXT,
    reviewed_by   UUID REFERENCES users(id),
    reviewed_at   TIMESTAMPTZ,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
  )
`).catch(err => console.warn('kyc_submissions migration skipped:', err.message));

// Add selfie_video_url to existing kyc_submissions tables
pool.query(`ALTER TABLE kyc_submissions ADD COLUMN IF NOT EXISTS selfie_video_url TEXT`)
  .catch(err => console.warn('kyc selfie_video_url migration skipped:', err.message));

// NDVI history verification — store satellite timeline evidence per plot
pool.query(`ALTER TABLE land_plots ADD COLUMN IF NOT EXISTS ndvi_history JSONB DEFAULT '[]'`)
  .catch(err => console.warn('ndvi_history migration skipped:', err.message));
pool.query(`ALTER TABLE land_plots ADD COLUMN IF NOT EXISTS age_verified TEXT`)
  .catch(err => console.warn('age_verified migration skipped:', err.message));
// Where the plot's NDVI reading came from: 'earth_engine_sentinel2' or 'simulated_fallback'
// (NULL for plots registered before this column existed).
pool.query(`ALTER TABLE land_plots ADD COLUMN IF NOT EXISTS ndvi_source TEXT`)
  .catch(err => console.warn('ndvi_source migration skipped:', err.message));

// Start server with timeout handling
const server = app.listen(PORT, HOST, () => {
  console.log(`GreenTrade server running on http://${HOST}:${PORT}`);
  console.log(`Health check: http://${HOST}:${PORT}/api/health`);
  console.log(`ℹ️  Running in MOCK MODE - using in-memory storage`);
});

// Set timeout to prevent hanging connections
server.setTimeout(30000); // 30 seconds
