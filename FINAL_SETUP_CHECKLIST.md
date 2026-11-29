# ✅ Final Setup Checklist - Request Timeout Fixed

## Current Status

✅ **Backend Server** - Running on port 4000 with timeout handling  
✅ **Mobile App** - Updated with 30-second timeout  
✅ **Database** - Configured (Neon PostgreSQL)  
✅ **Error Handling** - Improved with clear messages  

---

## What You Need to Do

### ✅ 1. Verify Backend is Running

```bash
# Check server terminal
# You should see:
# GreenTrade server running on http://0.0.0.0:4000
# Health check: http://0.0.0.0:4000/api/health
```

### ✅ 2. Verify Mobile `.env` is Correct

**File:** `greentrade/mobile/.env`

```env
EXPO_PUBLIC_API_BASE_URL=http://192.168.100.241:4000
```

✅ Matches your IP address (found from `ipconfig`)

### ✅ 3. Restart Mobile App

```bash
# In mobile terminal: Ctrl+C then:
npm start
```

### ✅ 4. Scan QR Code

- Open Expo Go
- Scan the new QR code
- App should load

### ✅ 5. Try to Login

- If it works: Great! 🎉
- If timeout: Continue to troubleshooting

---

## Troubleshooting If Still Getting Timeout

### Check 1: Backend Health Check

**From another terminal:**
```bash
curl http://192.168.100.241:4000/api/health
```

**Expected response:**
```json
{"status":"ok","service":"greentrade-server","database":"configured"}
```

**If this doesn't work:**
- Backend isn't responding
- Your IP address is wrong (run `ipconfig` again)
- Network issue between computer and phone

### Check 2: Database Connection

**In server terminal, look for:**
- "Database connection established" (good)
- No error messages (good)
- Or "connection failed" messages (bad)

**If database connection failed:**
- Your internet might be down
- Neon database might be unreachable
- Check: https://neon.tech/ (is it down?)

### Check 3: Network

**Make sure:**
- [ ] Phone is on same WiFi as computer
- [ ] Both show connected to WiFi
- [ ] No firewall blocking port 4000
- [ ] Backend terminal shows "running"

### Check 4: Try Clearing Mobile Cache

```bash
# In mobile terminal:
npm start -- -c
```

Then scan the QR code again.

### Check 5: Restart Everything

```bash
# Terminal 1: Backend
cd greentrade/server
npm start

# Terminal 2: Mobile (after backend starts)
cd greentrade/mobile
npm start
```

Then scan QR code.

---

## If None of That Works

### 1. Check Server Logs

**In server terminal, you should see:**
```
GreenTrade server running on http://0.0.0.0:4000
Health check: http://0.0.0.0:4000/api/health
```

### 2. Check Mobile Console

In Expo Go app terminal (where you ran `npm start`), look for errors.

### 3. Test Database Directly

If you have psql installed:
```bash
psql postgresql://neondb_owner:npg_SAui1VTHzcX0@ep-divine-lab-atoimak8.c-9.us-east-1.aws.neon.tech/neondb
```

If this hangs or fails:
- Your internet is down
- Your firewall is blocking the database
- Neon database is unreachable

### 4. Use Tunnel Mode

If local network isn't working:
```bash
# Mobile terminal:
npm start -- --tunnel
```

This creates a tunnel to your computer. Scan the new QR code.

---

## Common Error Messages & Fixes

| Error | Cause | Fix |
|-------|-------|-----|
| "Request timed out" | Backend not responding | Check if `npm start` running in server folder |
| "Cannot connect to server" | Phone/PC on different networks | Use `npm start -- --tunnel` |
| "Database connection failed" | Can't reach PostgreSQL | Check internet, check Neon status |
| Blank white screen | Metro bundler error | `npm start -- -c` in mobile folder |
| "Invalid email or password" | Database works, but user doesn't exist | Try signing up first |

---

## What Happens When You Log In

```
Phone App
  ↓
Makes login request to http://192.168.100.241:4000/api/auth/login
  ↓
Backend Server (your computer)
  ↓
Connects to Neon PostgreSQL database
  ↓
Checks email/password
  ↓
Returns token or error
  ↓
Phone App shows result
```

Each step has a timeout now:
- 30 seconds total request time
- 15 seconds for database query
- 10 seconds to connect to database

---

## Success Indicators

✅ Backend terminal shows:
```
GreenTrade server running on http://0.0.0.0:4000
Health check: http://0.0.0.0:4000/api/health
```

✅ Browser/phone at `http://192.168.100.241:4000/api/health` shows:
```json
{"status":"ok","service":"greentrade-server","database":"configured"}
```

✅ App loads in Expo Go

✅ Login either works or shows a clear error message

---

## Quick Reference Commands

```bash
# Find your IP
ipconfig

# Start backend (Terminal 1)
cd greentrade/server
npm start

# Start mobile (Terminal 2)
cd greentrade/mobile
npm start

# Clear mobile cache
npm start -- -c

# Use tunnel mode (cross-network)
npm start -- --tunnel

# Test backend health
curl http://192.168.100.241:4000/api/health
```

---

## Improvements Made

| Issue | Fix |
|-------|-----|
| Indefinite hangs | 30-second timeout on all requests |
| Unclear errors | Better error messages from server |
| Server crashes | Global error handler, server stays running |
| No diagnostic info | Health endpoint shows database status |
| Slow feedback | 10-15 second timeouts let user know quickly |

---

## Files Modified

1. `greentrade/server/src/index.js` - Added timeout & error handling
2. `greentrade/server/src/db/pool.js` - Added connection timeouts
3. `greentrade/server/src/routes/auth.js` - Added query timeouts
4. `greentrade/mobile/services/api.js` - Added 30-second request timeout

---

## Success Checklist

Before declaring success:

- [ ] Backend terminal shows "running on http://0.0.0.0:4000"
- [ ] Health endpoint responds with JSON
- [ ] Phone can scan QR code and load app
- [ ] Either login works OR error message is clear
- [ ] No more mysterious "request timed out" errors
- [ ] If error, it tells you what to check

---

## You're Ready! 🚀

The timeouts are fixed, error handling is improved, and the backend is running.

1. Make sure backend is running
2. Make sure `.env` has your IP
3. Restart mobile app
4. Scan QR code
5. Try login

If it doesn't work, follow the troubleshooting steps above.

---

## Contact Support

If still having issues, provide:
1. Output of: `curl http://192.168.100.241:4000/api/health`
2. Full error message from app
3. Server terminal logs
4. Phone's Expo terminal logs
5. Result of `ipconfig`
