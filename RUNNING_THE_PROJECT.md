# 🚀 Running GreenTrade - Complete Setup Guide

## Quick Start (If Everything is Set Up)

### Terminal 1: Start Backend Server
```bash
cd greentrade/server
npm start
```
Expected output:
```
GreenTrade server running on http://0.0.0.0:4000
```

### Terminal 2: Start Mobile App
```bash
cd greentrade/mobile
npm start
```

### Terminal 3: Start ML Service (Optional)
```bash
cd greentrade/ml-service
python main.py
```

Then scan the QR code with **Expo Go** on your phone!

---

## Detailed Setup

### Prerequisites

1. **Node.js** v18+ - [Download](https://nodejs.org/)
2. **Python 3.8+** (for ML service) - [Download](https://www.python.org/)
3. **Expo Go App** on your phone
   - [iOS App Store](https://apps.apple.com/app/expo-go/id982107779)
   - [Google Play Store](https://play.google.com/store/apps/details?id=host.exp.exponent)
4. **Same WiFi Network** - Your computer and phone must be on the same network

---

## Step-by-Step Setup

### 1. Backend Server Setup

**First time only:**
```bash
cd greentrade/server
npm install
npm run migrate  # Set up database
```

**Running:**
```bash
npm start
```

✅ You should see: `GreenTrade server running on http://0.0.0.0:4000`

**Keep this terminal open!**

### 2. Find Your Computer's IP Address

**Windows:**
```bash
ipconfig
```
Look for "IPv4 Address" (e.g., `192.168.1.105`)

**Mac/Linux:**
```bash
ifconfig
```
Look for "inet" address

### 3. Update Mobile Configuration

Edit: `greentrade/mobile/.env`

```env
EXPO_PUBLIC_API_BASE_URL=http://YOUR_IP_ADDRESS:4000
```

Example:
```env
EXPO_PUBLIC_API_BASE_URL=http://192.168.1.105:4000
```

**⚠️ CRITICAL:** Use YOUR actual IP, not the example!

### 4. Mobile App Setup

**First time only:**
```bash
cd greentrade/mobile
npm install
```

**Running:**
```bash
npm start
```

You'll see a QR code in the terminal.

### 5. Connect Phone

1. Open **Expo Go** on your phone
2. Tap QR code scanner (bottom left) or use the camera app
3. Scan the QR code from the terminal
4. App loads automatically!

---

## Troubleshooting

### "Request Timed Out" Error

**Solution:**
1. ✅ Is backend server running? (Check Terminal 1)
2. ✅ Did you find your correct IP? (`ipconfig`)
3. ✅ Is `.env` updated with correct IP?
4. ✅ Did you restart Expo? (Ctrl+C, then `npm start`)

### "Cannot Connect to Server"

**Checklist:**
- [ ] Backend shows "running on http://0.0.0.0:4000"?
- [ ] Phone on same WiFi as computer?
- [ ] Firewall blocking port 4000?
- [ ] `.env` file has correct IP?

**Try this:**
```bash
# Test if backend is accessible from your phone's browser
# Visit: http://YOUR_IP:4000/api/health
# Should show: {"status":"ok","service":"greentrade-server",...}
```

### "Module Not Found"

```bash
# Clear and reinstall
rm -r node_modules package-lock.json
npm install
npm start -- -c
```

### WiFi Network Separated

If computer and phone are on different networks:

```bash
npm start -- --tunnel
```

This creates a tunnel (using ngrok). Scan the new QR code.

---

## Project Structure

```
greentrade/
├── server/              ← Backend API (Node.js + Express)
│   ├── src/
│   ├── .env
│   └── package.json
│
├── mobile/              ← React Native app (Expo Go)
│   ├── screens/
│   ├── services/
│   ├── .env
│   └── package.json
│
├── ml-service/          ← Python ML service (Optional)
│   ├── main.py
│   └── requirements.txt
│
└── docs/                ← Documentation
```

---

## All Commands Reference

### Server
```bash
cd greentrade/server
npm install           # First time only
npm run migrate       # Set up database
npm start            # Run server (port 4000)
npm run dev          # Run with auto-reload (nodemon)
```

### Mobile
```bash
cd greentrade/mobile
npm install          # First time only
npm start            # Start Expo dev server
npm start -- -c      # Clear cache and restart
npm start -- --tunnel # Use tunnel mode (cross-network)
npm run android      # Start with Android emulator
npm run ios          # Start with iOS simulator
```

### ML Service
```bash
cd greentrade/ml-service
pip install -r requirements.txt  # First time only
python main.py                   # Run service (port 8000)
```

---

## What Each Service Does

| Service | Port | Purpose |
|---------|------|---------|
| Backend | 4000 | REST API - User auth, plots, credits |
| Mobile | 19000 | Expo dev server - Live reloading |
| ML | 8000 | NDVI calculations, Earth Engine integration |

---

## Environment Variables

### Backend (`greentrade/server/.env`)
- `PORT=4000` - Server port
- `DATABASE_URL` - PostgreSQL connection
- `JWT_SECRET` - Token signing key
- `BACKEND_PUBLIC_URL` - External URL for callbacks

### Mobile (`greentrade/mobile/.env`)
- `EXPO_PUBLIC_API_BASE_URL` - Backend URL (⚠️ Must match your IP!)

### ML Service (`greentrade/ml-service/.env`)
- `EARTH_ENGINE_KEY` - Google credentials for satellite imagery

---

## Checking If Everything Works

### Backend Health Check
```bash
# Visit in browser:
http://YOUR_IP:4000/api/health
# Should return: {"status":"ok",...}
```

### Mobile App
- Can you scan the QR code?
- Does the app open in Expo Go?
- Can you see the login screen?
- Can you navigate between screens?

### API Connection
- Can you log in?
- Can you view your plots?
- Do land queries work?

---

## Common Issues & Fixes

| Issue | Cause | Fix |
|-------|-------|-----|
| "Request timed out" | Backend not running | Start backend server |
| "Cannot find module" | Missing dependencies | `npm install` |
| Connection refused | IP address wrong | Check `ipconfig`, update `.env` |
| Blank white screen | Metro bundler error | `npm start -- -c` |
| App keeps reloading | Hot reload loop | Restart terminal |
| Network unreachable | Different WiFi networks | Use `--tunnel` mode |

---

## Pro Tips

1. **Keep all 3 terminals open** while developing
2. **Don't use localhost** - Use IP address for mobile
3. **Cache issues?** - `npm start -- -c` clears it
4. **Network changed?** - Update `.env` and restart
5. **Testing on multiple devices?** - They all connect to same URL

---

## Need Help?

- **Backend errors?** → Check `greentrade/server` logs
- **Mobile errors?** → Check Expo terminal output
- **Network issues?** → See NETWORK_SETUP.md
- **Database errors?** → Run `npm run migrate` in server
- **Map not showing?** → That's normal for Expo Go (text display)

---

## Production Deployment

When ready for production:

```bash
# Build native app with EAS
npm install -g eas-cli
eas build --platform android
eas build --platform ios
```

See `greentrade/EXPO_GO_SETUP.md` for more details.
