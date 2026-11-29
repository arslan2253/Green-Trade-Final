// PostgreSQL connection pool - shared across the whole app
require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Neon/Supabase require SSL; local Postgres usually doesn't.
  ssl: { rejectUnauthorized: false },
  // Add connection timeout settings
  connectionTimeoutMillis: 10000, // 10 second timeout to connect
  idleTimeoutMillis: 30000, // 30 second timeout while idle
  max: 20, // Max pool size
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle Postgres client:', err.message);
  // Don't exit on error - allow server to continue running
});

pool.on('connect', () => {
  console.log('Database connection established');
});

module.exports = pool;
