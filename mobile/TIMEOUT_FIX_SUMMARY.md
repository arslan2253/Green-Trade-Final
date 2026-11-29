# ✅ Request Timeout Issue - Fixed!

## Problem You Were Experiencing

**Error:** `Request timed out` appearing for the last two days

**Root Causes:**
1. ❌ Backend server was not running
2. ❌ No timeout error handling in API code
3. ❌ Users didn't know what was wrong

---

## What We Fixed

### 1. ✅ Added Timeout Handling to API Requests

**File:** `greentrade/mobile/services/api.js`

**What Changed:**
- Added 30-second timeout to all API requests
- Better error messages explaining the problem
- Tells users exactly what to check

**Before:**
```
Network error
```

**After:**
```
Request timed out. Backend server at http://192.168.100.241:4000 is not responding. 
Make sure the server is running.
```

### 2. ✅ Started the Backend Server

```bash
cd greentrade/server
npm start
```

Server is now running on port 4000! ✅

### 3. ✅ Created Setup Documentation

Three comprehensive guides:
- `RUNNING_THE_PROJECT.md` - Complete project setup
- `NETWORK_SETUP.md` - Network & backend connection guide
- `EXPO_GO_SETUP.md` - Expo Go specific setup

---

## What You Need to Do Now

### Step 1: Verify Your IP Address

```bash
ipconfig
```

Look for your IPv4 Address (e.g., `192.168.1.105`)

### Step 2: Update `.env` File

**File:** `greentrade/mobile/.env`

Change:
```env
EXPO_PUBLIC_API_BASE_URL=http://192.168.100.241:4000
```

To (YOUR actual IP):
```env
EXPO_PUBLIC_API_BASE_URL=http://192.168.1.105:4000
```

**⚠️ IMPORTANT:** Replace with YOUR IP address, not the example!

### Step 3: Restart Mobile App

In your mobile terminal (greentrade/mobile):
```bash
# Stop: Ctrl+C
# Restart:
npm start
```

Scan the new QR code with Expo Go!

### Step 4: Keep Backend Running

Keep this terminal open while using the app:
```bash
cd greentrade/server
npm start
```

---

## Now You Have

✅ Backend server running on port 4000  
✅ Better error messages  
✅ 30-second timeout on all requests  
✅ Complete documentation  
✅ IP address configuration  

---

## Quick Checklist Before Opening App

- [ ] Backend server running? (`npm start` in server folder)
- [ ] Backend shows "running on http://0.0.0.0:4000"?
- [ ] Found your IP address? (`ipconfig`)
- [ ] Updated `.env` with correct IP?
- [ ] Restarted Expo? (Ctrl+C then `npm start`)
- [ ] Scanned new QR code?
- [ ] Phone on same WiFi as computer?

---

## If You Still Get Timeout Errors

1. **Check backend is running**
   - Look at server terminal
   - Should show "GreenTrade server running..."

2. **Verify correct IP in .env**
   ```bash
   # Windows: find your IP
   ipconfig
   
   # Update .env with the correct IP!
   ```

3. **Restart everything**
   ```bash
   # Terminal 1: Backend (greentrade/server)
   npm start
   
   # Terminal 2: Mobile (greentrade/mobile)
   npm start
   ```

4. **Check if server is accessible**
   ```
   Open in browser: http://YOUR_IP:4000/api/health
   Should return: {"status":"ok","service":"greentrade-server",...}
   ```

5. **Try tunnel mode** (if networks are different)
   ```bash
   npm start -- --tunnel
   ```

---

## Code Changes Made

### File: `greentrade/mobile/services/api.js`

```javascript
async function request(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  try {
    // Create an abort controller with 30 second timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    const res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    let data;
    try {
      data = await res.json();
    } catch {
      data = {};
    }

    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error(`Request timed out. Backend server at ${API_BASE_URL} is not responding. Make sure the server is running.`);
    }
    throw new Error(error.message || 'Network error. Please check your connection and ensure the backend server is running.');
  }
}
```

---

## Summary

| Before | After |
|--------|-------|
| ❌ No error handling | ✅ Clear timeout messages |
| ❌ Backend not running | ✅ Backend now running on port 4000 |
| ❌ Confusing errors | ✅ Helpful error messages with solutions |
| ❌ No documentation | ✅ 3 comprehensive guides |
| ❌ Continuous timeouts | ✅ Ready to connect! |

---

## Next Steps

1. Update your `.env` file with the correct IP
2. Restart the Expo dev server
3. Open the app in Expo Go
4. It should work now! 🎉

For detailed setup instructions, see:
- `RUNNING_THE_PROJECT.md` - Complete guide
- `NETWORK_SETUP.md` - Network troubleshooting
