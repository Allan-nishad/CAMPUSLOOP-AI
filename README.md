# ♻️ CAMPUSLOOP

> **Your campus. Your resources. One intelligent loop.**

A campus-exclusive marketplace where students buy, sell, rent (**LoopRent**), and match academic and hostel essentials using **demand-first matching**.

![React](https://img.shields.io/badge/Frontend-React_%2B_Vite-0d3528?style=flat-square&logo=react)
![AWS Lambda](https://img.shields.io/badge/Backend-Python_3.12_Lambda-134a38?style=flat-square&logo=awslambda)
![DynamoDB](https://img.shields.io/badge/Database-Amazon_DynamoDB-1b634b?style=flat-square&logo=amazondynamodb)
![Cognito](https://img.shields.io/badge/Auth-Amazon_Cognito-84cc16?style=flat-square&logo=amazonaws)

---

## ✨ Key Features

- 🛒 **Shared Campus Marketplace** — Browse, search, filter (category, condition, Buy/Rent, LoopKits, Semester Switch), and sort real DynamoDB listings with automatic 10-second polling.
- 🧠 **LoopMatch (Rule-Based Python NLP)** — Describe what you need in plain English (e.g., *"Arduino Uno under 500"*). Matches real listings by budget, category, and intent, or saves unmatched requests as `PENDING`.
- ⚡ **Automatic Demand–Supply Matching** — Posting a new listing automatically scans pending student requirements and generates persistent match notifications.
- 🔒 **LoopConnect (Privacy-First)** — Buyers express interest per listing; contact details stay hidden until the seller triggers a simulated unlock for that specific buyer.
- 🔁 **LoopRent & LoopKits** — Supports rental duration, simulated refundable deposits, bundled essentials (**LoopKits**), and outgoing student gear (**Semester Switch**).
- 📊 **Live Impact Dashboard** — Real-time metrics computed directly from stored DynamoDB records.

---

## 📸 Screenshots

### Marketplace Homescreen
![CAMPUSLOOP Marketplace Homescreen](docs/screenshots/home-marketplace.png)

### Motion-Graphics Intro Screen
![CAMPUSLOOP Intro Screen](docs/screenshots/intro-screen.png)

### Student Authentication (Amazon Cognito)
![CAMPUSLOOP Login Screen](docs/screenshots/login-screen.png)

---

## 🏗️ Architecture

```mermaid
flowchart LR
    U["🎓 Student Browser<br/>React + Vite + Amplify Auth v6"] -->|USER_SRP_AUTH| COG["🔐 Amazon Cognito<br/>User Pool (ap-southeast-2)"]
    U -->|HTTPS + Bearer Access Token| APIGW["🌐 API Gateway HTTP API<br/>campusloop-http-api (JWT Auth)"]
    APIGW -->|Verified JWT Claims| LAM["⚙️ AWS Lambda (Python 3.12)<br/>campusloop-api + NLP Engine"]
    LAM -->|GetItem / PutItem / UpdateItem / Scan| DDB[("🗄️ Amazon DynamoDB<br/>CampusLoop Table")]
```

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React, Vite, Lucide Icons, `aws-amplify` v6 | Responsive UI, 10s polling, Cognito SRP auth |
| **Auth** | Amazon Cognito User Pools | Registration, email OTP, password reset, JWT tokens |
| **API** | Amazon API Gateway (HTTP API v2.0) | JWT verification (`CampusLoopAuth`) & CORS |
| **Compute** | Python 3.12 AWS Lambda (`lambda_function.py`) | Self-contained API, NLP matching, ownership checks |
| **Database** | Amazon DynamoDB (`CampusLoop`) | Single-table design (`LISTING`, `REQUEST`, `USER`, `MATCH`, `NOTIFICATION`, `CONNECTION`) |

---

## 🚀 Quick Start (Local Development)

### 1. Frontend
```bash
cd frontend
npm install
npm run dev
```
Open **http://localhost:5173** in your browser.

### 2. Backend Tests
```bash
python backend/test_lambda.py
```

---

## 📁 Project Structure

```text
CAMPUSLOOP-AI/
├── backend/
│   ├── lambda_function.py      # Self-contained AWS Lambda handler + Python NLP engine
│   ├── seed.py                 # Initial synthetic demo data seeder
│   ├── seed_demo_products.py   # Idempotent 33-product catalog seeder
│   └── test_lambda.py          # Multi-user JWT auth & matching unit tests
├── frontend/
│   ├── public/
│   │   ├── favicon.svg
│   │   └── images/products/    # Locally bundled 800x600 WebP product images
│   └── src/
│       ├── auth/cognito.js     # Amplify Auth v6 wrapper
│       ├── components/         # ListingCard, IntroSplash, ToastPopup
│       ├── pages/              # Marketplace, LoopMatch, Details, Seller, Notifications, Impact
│       └── utils/productImage.js
├── docs/
│   ├── api-contract.md
│   ├── aws-deployment.md
│   └── screenshots/
├── amplify.jsonc               # AWS Amplify Gen 3 build configuration
├── AMPLIFY_DEPLOYMENT_GUIDE.md
└── FINAL_RELEASE_REPORT.md
```

---

## 📚 Documentation

- **[API Contract](docs/api-contract.md)** — Endpoint schemas & error codes
- **[AWS Deployment Guide](docs/aws-deployment.md)** — DynamoDB, IAM, Lambda & API Gateway setup
- **[Amplify Gen 3 Guide](AMPLIFY_DEPLOYMENT_GUIDE.md)** — `amplify.jsonc` & ZIP upload steps
- **[Final Release Report](FINAL_RELEASE_REPORT.md)** — Verification & release notes
