# 🎯 IMMEDIATE ACTION - To Fix Timeout Errors

## DO THIS RIGHT NOW

### Step 1: Find Your Computer's IP
Open PowerShell/Command Prompt and run:
```bash
ipconfig
```

**Find the line:**
```
IPv4 Address . . . . . . . . . . . . : 192.168.X.X
```

Write down your IP address. Example: `192.168.1.105`

---

### Step 2: Update Mobile `.env` File

**Open file:** `greentrade/mobile/.env`

**Change this line:**
```env
EXPO_PUBLIC_API_BASE_URL=http://192.168.100.241:4000
```

**To this (YOUR IP):**
```env
EXPO_PUBLIC_API_BASE_URL=http://192.168.1.105:4000
```

**Save the file!**

---

### Step 3: Start Backend Server

Open a **NEW terminal** and run:
```bash
cd greentrade/server
npm start
```

You should see:
```
GreenTrade server running on http://0.0.0.0:4000
```

**Keep this terminal open!**

---

### Step 4: Restart Mobile App

In your **mobile terminal**, press `Ctrl+C` to stop, then run:
```bash
npm start
```

A new QR code will appear.

---

### Step 5: Scan QR Code

1. Open Expo Go on your phone
2. Tap the QR code scanner (bottom left)
3. Scan the code from the terminal
4. App opens automatically!

---

## ✅ Done!

The timeout errors should be gone now! 

---

## If Still Not Working

### Check 1: Backend Running?
- Look at the backend terminal
- See "GreenTrade server running on http://0.0.0.0:4000"?
- If not: `npm start` in greentrade/server folder

### Check 2: Correct IP?
- Run `ipconfig` again
- Is your `.env` IP correct?
- If not: Update it and restart `npm start` in mobile folder

### Check 3: Same Network?
- Is your phone on the same WiFi as your computer?
- Check your phone's WiFi settings

### Check 4: Test Connection
- Open browser on your phone
- Visit: `http://YOUR_IP:4000/api/health`
- Replace YOUR_IP with your actual IP
- Should show: `{"status":"ok",...}`

---

## For Detailed Help

See:
- `RUNNING_THE_PROJECT.md` - Complete setup guide
- `NETWORK_SETUP.md` - Network troubleshooting
- `TIMEOUT_FIX_SUMMARY.md` - What was fixed

---

## Commands Quick Reference

```bash
# Find your IP
ipconfig

# Terminal 1: Backend (keep open)
cd greentrade/server
npm start

# Terminal 2: Mobile
cd greentrade/mobile
npm start

# If issues: Clear cache and restart
npm start -- -c
```

---

## You're all set! 🚀

The backend is running, the code is fixed, now just:
1. Update `.env` with YOUR IP
2. Start backend
3. Start mobile
4. Scan QR code

That's it!
