# GreenTrade (BambooCarbon)
AI-powered carbon credit trading platform for bamboo farmers — FYP, Air University Islamabad.

## What's built so far (Day 1 foundation)
- ✅ Database schema — `users`, `land_records` (dummy dataset), `land_plots`, `credits`, `credit_status_history`
- ✅ Dummy land record seed data (10 sample records — expand to 30-50 before your demo)
- ✅ Express backend — signup/login (JWT + bcrypt), role-based auth middleware (farmer/buyer/admin), land plot submission + fetch routes
- ✅ Mobile app skeleton (React Native/Expo) — login, signup (with role picker), and a placeholder home screen, wired to the real backend API
- ✅ ML service skeleton (FastAPI) — `/predict` endpoint with a placeholder formula, ready to be swapped for a real trained model

## What's NOT built yet (don't be surprised, this is intentional)
- Verification pipeline (area cross-check, NDVI check, confidence score) — next session
- Real ML model (currently a placeholder rate table, not trained on data)
- Marketplace, dashboards, chatbot, payments, NDVI monitoring, price engine
- Voice input for farmers

---

## Setup

### 1. Database
You need a Postgres instance — either install it locally, or use a free hosted one (recommended for simplicity): [Neon](https://neon.tech) or [Supabase](https://supabase.com).

```bash
cd server
cp .env.example .env
# edit .env and paste your DATABASE_URL + a random JWT_SECRET
```

Apply the schema:
```bash
npm install
npm run migrate
psql $DATABASE_URL -f ../docs/seed_land_records.sql   # optional but recommended
```

### 2. Backend server
```bash
cd server
npm install       # if not already done above
npm run dev       # starts on http://localhost:4000
```

Test it's alive:
```bash
curl http://localhost:4000/api/health
```

### 3. ML service
```bash
cd ml-service
python3 -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Test it:
```bash
curl http://localhost:8000/health
curl -X POST http://localhost:8000/predict -H "Content-Type: application/json" \
  -d '{"bamboo_species":"Moso","density_per_acre":400,"age_years":3,"area_acres":5}'
```

### 4. Mobile app
```bash
cd mobile
npm install
npx expo start
```
Scan the QR code with Expo Go (Android) or the Camera app (iOS).

**Important:** if testing on a real phone, `localhost` in `mobile/services/api.js` won't reach your computer.
Change `API_BASE_URL` to your machine's local network IP, e.g. `http://192.168.1.5:4000/api`
(find it with `ipconfig` on Windows or `ifconfig`/`ip a` on Mac/Linux).

---

## Verifying today's foundation works end-to-end
1. Start the backend (`npm run dev` in `server/`)
2. Start the mobile app (`npx expo start` in `mobile/`)
3. In the app: Sign up as a farmer → you should land on the home screen showing your name and role
4. Log out, sign up again as a buyer and as an admin — confirm all three roles work
5. Check your Postgres `users` table — you should see 3 rows with different roles

If all of that works, your foundation is solid and everything else builds on top of it.

## Project structure
```
greentrade/
├── mobile/          # React Native (Expo) app
│   ├── App.js
│   ├── screens/     # Login, Signup, Home (placeholder)
│   └── services/    # api.js - all backend calls go through here
├── server/          # Node/Express API
│   ├── src/
│   │   ├── index.js
│   │   ├── routes/       # auth.js, plots.js
│   │   ├── middleware/   # auth.js (JWT verify + role guard)
│   │   └── db/           # pool.js, migrate.js
│   └── .env.example
├── ml-service/      # Python FastAPI — carbon prediction model
│   ├── main.py      # placeholder formula for now
│   └── requirements.txt
└── docs/
    ├── schema.sql
    └── seed_land_records.sql
```

## Next session priorities (in order)
1. Verification pipeline: shoelace/geodesic area calc + confidence score formula + admin flag reasons
2. Land registration form (mobile UI) that actually submits to `/api/plots`
3. Admin verification queue screen
4. Real ML model training (replace placeholder rates with something trained on real/simulated bamboo data)
