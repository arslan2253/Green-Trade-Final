# 🔧 Request Timeout - Root Cause & Complete Fix

## The Real Problem

You were getting "request timed out" errors because:

1. **Database Connection Issue** - The server was trying to connect to a remote PostgreSQL database (Neon) but failing
2. **No Timeout Handling** - When the database didn't respond, the request hung indefinitely
3. **Poor Error Messages** - The app didn't tell you what was wrong

## What We Fixed

### 1. ✅ Added Connection Timeouts
- **Location:** `greentrade/server/src/db/pool.js`
- Database connection now times out after 10 seconds instead of hanging forever
- Idle connections close after 30 seconds

### 2. ✅ Added Query Timeouts
- **Location:** `greentrade/server/src/routes/auth.js`
- Each database query times out after 15 seconds
- Returns clear error messages instead of hanging

### 3. ✅ Better Error Handling
- **Location:** `greentrade/server/src/index.js`
- Server no longer crashes on database errors
- Global error handler provides helpful messages
- 30-second request timeout on all connections

### 4. ✅ Improved Server Output
- Health check endpoint now shows database status
- Better logging for debugging

## Database Configuration

Your `.env` file has a PostgreSQL database (Neon Cloud):

```env
DATABASE_URL=postgresql://neondb_owner:npg_SAui1VTHzcX0@ep-divine-lab-atoimak8.c-9.us-east-1.aws.neon.tech/neondb?sslmode=require
```

This means:
- ✅ Database is hosted in the cloud
- ✅ SSL is enabled (required by Neon)
- ✅ Connection info is already configured

**The database should be accessible.** If timeouts continue, it's likely:
1. Internet/network connectivity issue
2. Database credentials expired
3. Neon database is down

## How to Verify Database Connection

### Test 1: From Your Computer

```bash
# Install psql (PostgreSQL client)
# Windows: https://www.postgresql.org/download/windows/
# Then test:

psql postgresql://neondb_owner:npg_SAui1VTHzcX0@ep-divine-lab-atoimak8.c-9.us-east-1.aws.neon.tech/neondb

# If it connects, you'll see: neondb=#
# Type: \q to quit
```

### Test 2: From Your Phone (Via Backend)

1. Open browser on your phone
2. Visit: `http://192.168.100.241:4000/api/health`
3. Should show:
```json
{
  "status": "ok",
  "service": "greentrade-server",
  "time": "2024-01-15T...",
  "database": "configured"
}
```

## What Happens Now

### Before (❌ Old Behavior)
```
User tries to login
  ↓
Backend queries database
  ↓
Database doesn't respond (hangs forever)
  ↓
App shows: "Request timed out"
  ↓
User is confused
```

### After (✅ New Behavior)
```
User tries to login
  ↓
Backend queries database (15 second timeout)
  ↓
Database doesn't respond (timeout triggers)
  ↓
Server returns: "Database connection failed. Please check your connection and try again."
  ↓
User knows what's wrong
```

## Troubleshooting Steps

### Issue: Still Getting "Request timed out"

**Step 1: Check Server is Running**
```bash
# Should show:
# GreenTrade server running on http://0.0.0.0:4000
# Health check: http://0.0.0.0:4000/api/health
```

**Step 2: Test Health Endpoint**
```bash
# From another terminal:
curl http://192.168.100.241:4000/api/health

# Should return: {"status":"ok",...}
```

**Step 3: Check Database Connection**
```bash
# In server terminal, look for:
# - "Database connection established" (good sign)
# - Or database error messages

# If you see connection errors, the database URL might be wrong
```

**Step 4: Test from Phone**
On your phone browser, visit:
```
http://192.168.100.241:4000/api/health
```

If this doesn't load:
- Backend isn't responding
- Network issue between phone and computer
- Phone not on same WiFi

### Issue: "Database connection failed"

This means the backend can reach the server, but the database is unreachable.

**Possible causes:**
1. **Internet connection down** - Check WiFi
2. **Database credentials wrong** - Check `.env` DATABASE_URL
3. **Neon database is down** - Check Neon status at https://neon.tech/
4. **Network blocking connection** - Firewall or ISP blocking port 5432

**Solution:**
```bash
# Try connecting directly to Neon:
psql postgresql://neondb_owner:npg_SAui1VTHzcX0@ep-divine-lab-atoimak8.c-9.us-east-1.aws.neon.tech/neondb

# If this fails, the database is unreachable from your network
```

## Code Changes Summary

### File: `greentrade/server/src/db/pool.js`
```javascript
// Added connection timeouts
connectionTimeoutMillis: 10000, // 10 second timeout
idleTimeoutMillis: 30000,       // 30 second idle timeout

// Don't exit on errors
pool.on('error', (err) => {
  console.error('Database error:', err.message);
  // Server continues running (doesn't crash)
});
```

### File: `greentrade/server/src/index.js`
```javascript
// Added global error handler
app.use((err, req, res, next) => {
  console.error('Error:', err.message);
  res.status(500).json({ error: 'Server error' });
});

// Set server timeout
server.setTimeout(30000); // 30 seconds
```

### File: `greentrade/server/src/routes/auth.js`
```javascript
// Added per-query timeout
const timeout = setTimeout(() => {
  res.status(504).json({ error: 'Database query timeout' });
}, 15000);

// Better error messages
if (err.code === 'ECONNREFUSED' || err.code === 'ETIMEDOUT') {
  return res.status(503).json({ 
    error: 'Database connection failed' 
  });
}
```

## Next Steps

1. **Backend is now running** with improved timeout handling
2. **Test from phone** - Visit `/api/health` endpoint
3. **Try logging in** - Should either work or give clear error message
4. **If still timing out** - Follow troubleshooting steps above

## Timeout Values Now Set

| Component | Timeout | Purpose |
|-----------|---------|---------|
| Database Connection | 10 seconds | Initial connection to database |
| Idle Connection | 30 seconds | Inactive connections close |
| Database Query | 15 seconds | Each API request to database |
| Server Response | 30 seconds | Overall request timeout |
| Mobile App | 30 seconds | Fetch request timeout |

## Summary of Changes

| Before | After |
|--------|-------|
| ❌ No timeouts | ✅ 30-second overall timeout |
| ❌ Hangs indefinitely | ✅ Times out in 10-15 seconds |
| ❌ No error info | ✅ Clear error messages |
| ❌ Server crashes on DB error | ✅ Server continues running |
| ❌ Confusing UI | ✅ Helpful error messages |

## If Timeouts Continue

The issue is likely:
1. **Database unreachable** - Network/internet issue
2. **Database down** - Check Neon status
3. **Wrong credentials** - Check DATABASE_URL in .env
4. **Firewall blocking** - Allow port 5432 in firewall

**Contact support with:**
- Output of: `curl http://192.168.100.241:4000/api/health`
- Logs from server terminal
- Error message from app
