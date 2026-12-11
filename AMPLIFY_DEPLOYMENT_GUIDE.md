# CAMPUSLOOP — AWS Amplify Gen 3 Deployment Guide

Region: **Asia Pacific (Sydney) — `ap-southeast-2`**  
Application: **`campusloop`** | Environment: **`production`**

## 1. Why `amplify.jsonc` Is Required
AWS Amplify Gen 3 uses **`amplify.jsonc`** at the root of the uploaded source ZIP (not `amplify.yml` or pre-built `dist/`-only ZIPs).  
The included `amplify.jsonc` defines:
```jsonc
{
  "name": "campusloop",
  "env": {
    "production": {},
    "preview": {}
  },
  "deploy": {
    "install": "cd frontend && npm ci",
    "build": "cd frontend && npm run build",
    "output_directory": "frontend/dist"
  },
  "spa_fallback": "/index.html"
}
```

## 2. Deployment Package
- **File**: `CAMPUSLOOP-FINAL-PRODUCTION.zip` (at project root)
- **Included**: `amplify.jsonc`, `frontend/.env`, `frontend/package.json`, `frontend/package-lock.json`, `frontend/vite.config.js`, `frontend/index.html`, `frontend/public/` (32 WebP product images + `favicon.svg`), and `frontend/src/`.
- **Excluded**: `node_modules/`, `frontend/dist/`, `backend/`, and `.zip` archives.

## 3. Exact AWS Console Steps
1. Open **AWS Amplify Console** (`ap-southeast-2`).
2. Select app **`campusloop`** → environment **`production`**.
3. Click **Deploy** / **Upload ZIP** and upload **`CAMPUSLOOP-FINAL-PRODUCTION.zip`**.
4. Amplify Gen 3 will run `cd frontend && npm ci`, then `cd frontend && npm run build`, and publish `frontend/dist` with `spa_fallback: /index.html`.

## 4. Environment Variables (Already Bundled in `frontend/.env`)
- `VITE_AWS_REGION=ap-southeast-2`
- `VITE_COGNITO_USER_POOL_ID=ap-southeast-2_wSBytDTUs`
- `VITE_COGNITO_CLIENT_ID=2lejvp0nq2dlqab8bbcqd1hv2l`
- `VITE_API_BASE_URL=https://heq6vw2ep7.execute-api.ap-southeast-2.amazonaws.com`
