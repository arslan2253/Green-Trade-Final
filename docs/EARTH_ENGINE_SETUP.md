# Setting up real Google Earth Engine NDVI checking

This is a one-time setup, and it needs to be done by whoever owns the
Google account this project uses. It's free for research/student use.
Takes about 15-20 minutes.

## 1. Sign up for Earth Engine access

Go to https://code.earthengine.google.com and sign in with a Google
account. If prompted, register for Earth Engine access — choose
"Academic & Research" as the use case (mention it's for a university
FYP). Approval is usually instant or within a day.

## 2. Create a Google Cloud project (if you don't have one)

1. Go to https://console.cloud.google.com
2. Create a new project (e.g. name it greentrade-fyp)
3. Note down the Project ID shown on the dashboard (not the project
   name — the ID, which looks like greentrade-fyp-123456)

## 3. Enable the Earth Engine API for that project

1. In the Cloud Console, go to APIs & Services -> Library
2. Search for "Earth Engine API"
3. Click it, then click Enable

## 4. Create a service account (this is what your backend uses to authenticate)

1. In the Cloud Console, go to IAM & Admin -> Service Accounts
2. Click Create Service Account
3. Name it something like greentrade-ndvi-service
4. Skip the optional role-granting step (click Continue, then Done)
5. Click on the service account you just created
6. Go to the Keys tab -> Add Key -> Create new key -> choose JSON
7. This downloads a .json file to your computer — keep this file safe,
   it's a credential, treat it like a password

## 5. Register the service account with Earth Engine

1. Go back to https://code.earthengine.google.com
2. Go to Settings (gear icon) -> find the option to register a service
   account, OR simply visit:
   https://signup.earthengine.google.com/#!/service_accounts
3. Add the service account's email (found inside the JSON file you
   downloaded, under client_email) and grant it Earth Engine access

## 6. Put the credentials in your project

1. Rename the downloaded JSON file to exactly: earth-engine-key.json
2. Move it into: E:\fyp\greentrade\ml-service\earth-engine-key.json
   (this file is already in .gitignore — it will never get committed)
3. Copy .env.example to .env in the same folder:
   cd E:\fyp\greentrade\ml-service
   copy .env.example .env
   notepad .env
4. Set EE_PROJECT_ID to your actual Google Cloud Project ID from step 2

## 7. Install the new Python dependency

cd E:\fyp\greentrade\ml-service
venv\Scripts\activate
pip install -r requirements.txt

## 8. Test it

Start the ml-service:
python -m uvicorn main:app --port 8000

Test the NDVI endpoint directly (PowerShell):
curl -X POST http://localhost:8000/ndvi -H "Content-Type: application/json" -d "{\"coordinates\": [[73.047632,33.684261],[73.049168,33.684261],[73.049168,33.685539],[73.047632,33.685539],[73.047632,33.684261]]}"

If set up correctly, you'll get back a real NDVI value, e.g.:
{"ndvi_value": 0.31, "source": "earth_engine_sentinel2", "note": "Real satellite reading..."}

If you get a 503 error, the error message will tell you exactly which
step above is still missing (key file not found, project ID not set, etc.)

## What happens if you skip this setup

Nothing breaks — the Node backend (verification.js) tries calling this
endpoint first, and if it fails for any reason (not set up yet, ml-service
not running, network issue), it automatically falls back to the simulated
NDVI value instead, and logs which one was used. You can keep developing
everything else without this being done, and add it whenever you're ready.
