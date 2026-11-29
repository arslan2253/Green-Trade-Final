# GreenTrade Mobile - Network & Backend Setup Guide

## The Request Timeout Issue

The `request timed out` errors you were seeing are caused by the mobile app trying to connect to the backend server, but either:

1. **The backend server is not running** ❌
2. **The IP address is incorrect** ❌
3. **Network connectivity issues** ❌

## ✅ Solution: Start the Backend Server

### Step 1: Open a New Terminal Window

Keep your Expo Go terminal running, and open a **separate terminal** for the backend:

```bash
cd greentrade/server
npm install  # (only needed first time)
npm start
```

You should see:
```
GreenTrade server running on http://0.0.0.0:4000
```

**IMPORTANT:** Keep this terminal open while you're using the app!

### Step 2: Verify Your IP Address

Find your computer's local IP address on the network:

**Windows:**
```bash
ipconfig
```
Look for "IPv4 Address" in the output (usually starts with 192.168.x.x or 10.x.x.x)

**Mac/Linux:**
```bash
ifconfig
```
Look for "inet" address

### Step 3: Update Mobile App Configuration

Update the `.env` file in the mobile folder with YOUR actual IP address:

**File:** `greentrade/mobile/.env`

```env
EXPO_PUBLIC_API_BASE_URL=http://YOUR_ACTUAL_IP:4000
```

Example:
```env
EXPO_PUBLIC_API_BASE_URL=http://192.168.1.105:4000
```

**⚠️ IMPORTANT:** Replace `192.168.100.241` with your actual IP address. It changes if:
- You switch networks
- Your router restarts
- You change WiFi networks
- You rejoin the network

### Step 4: Restart the Mobile App

After updating `.env`:

1. Stop the Expo Go dev server (press `Ctrl+C` in the terminal)
2. Restart it: `npm start`
3. The QR code will refresh - scan it again with Expo Go

## Troubleshooting

### "Network Error" or "Request Timed Out"

**Check 1: Backend Server Running?**
- Look at your backend terminal - see "GreenTrade server running on..."?
- If no: Run `npm start` in the `greentrade/server` folder

**Check 2: Correct IP Address?**
- Run `ipconfig` to find your actual IP
- Make sure `.env` matches your IP address
- Restart Expo: `npm start` (after changing .env)

**Check 3: Same Network?**
- Your computer and phone should be on the **same WiFi network**
- Check phone WiFi settings - are you connected to the same network?

**Check 4: Firewall?**
- Windows/Mac firewall might be blocking port 4000
- Try temporarily disabling firewall to test
- Or add Node.js to firewall exceptions

### "Cannot POST /api/auth/login"

The backend is running, but a route might be missing or the database isn't set up. Check:

```bash
# In the server terminal, check the logs for errors
# Make sure database migrations have run:
cd greentrade/server
npm run migrate
```

### Still Getting Timeouts?

**Step 1:** Confirm backend is accessible:
```bash
# Open a browser and visit:
http://YOUR_COMPUTER_IP:4000/api/health
```

You should see:
```json
{
  "status": "ok",
  "service": "greentrade-server",
  "time": "2024-01-15T..."
}
```

If this page doesn't load, the issue is network connectivity, not the app code.

**Step 2:** Use tunnel mode (if WiFi is unreliable):
```bash
npm start -- --tunnel
```

This uses ngrok to create a tunnel, works even on different networks. Then scan the new QR code.

## Quick Checklist

Before opening the app:

- [ ] Backend server running? (`npm start` in greentrade/server)
- [ ] Backend shows "running on http://0.0.0.0:4000"?
- [ ] Phone on same WiFi as computer?
- [ ] `.env` file updated with correct IP address?
- [ ] Restarted Expo app after changing `.env`?
- [ ] Scanned new QR code from terminal?

## What Improved in the Code

### 1. **Timeout Handling** (services/api.js)
- Added 30-second timeout for all API requests
- Better error messages if server is unreachable
- Clear instructions on what went wrong

**Before:**
```
Network error
(no helpful info)
```

**After:**
```
Request timed out. Backend server at http://192.168.100.241:4000 is not responding. 
Make sure the server is running.
```

### 2. **Error Handling**
- Network errors now show if connection is the problem
- Timeout errors explicitly mention server isn't responding
- Users know exactly what to check

## Running Everything Together

### Terminal 1: Backend Server
```bash
cd greentrade/server
npm start
```
Keep this open!

### Terminal 2: Mobile App
```bash
cd greentrade/mobile
npm start
```

Then scan the QR code with Expo Go on your phone.

**Both must be running for the app to work!**

## Network Diagram

```
Your Computer                Mobile Phone
┌─────────────────────┐     ┌──────────────┐
│ Backend Server      │     │ Expo Go App  │
│ Port 4000           │◄────┤ Scans QR     │
│ (running)           │     │ Connects to  │
└─────────────────────┘     │ 192.168.x.x  │
        ▲                   └──────────────┘
        │
    Same WiFi Network
        │
   (Must be connected)
```

## Still Having Issues?

1. **Check backend logs** - Any errors in the server terminal?
2. **Verify IP with: `ipconfig`** - Is .env using the right IP?
3. **Test connection** - Visit `http://YOUR_IP:4000/api/health` in browser
4. **Try tunnel mode** - `npm start -- --tunnel`
5. **Restart everything** - Stop server, stop app, start both fresh

## Database Setup (If Needed)

If you see database-related errors, run migrations:

```bash
cd greentrade/server
npm run migrate
```

This sets up the PostgreSQL database schema.
