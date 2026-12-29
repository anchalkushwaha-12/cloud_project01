# CloudWise — ABES Cloud Service-Model & Cost Advisor

## 1. Project overview

- **Project Name:** CloudWise
- **Student Name:** Anchal Kushwah
- **University Roll Number:** 2500320100191 (`CSE 12`)
- **Problem Chosen:** Problem 2 — CloudWise (Service-model and cost advisor)
- **Summary:** Cloud service advisor, ABES Cloud cost comparator, and 24-hour elasticity simulator for campus startups.

---

## 2. System parameters

All system parameters and ABES Cloud rate-card pricing from Page 1 live in a single configuration file:

- **Config file path:** [`src/config/cloudwise.config.ts`](src/config/cloudwise.config.ts)

| Parameter | Value | Description |
| :--- | :--- | :--- |
| **Target utilisation** | `70%` (`0.7`) per instance | Effective capacity = `instance capacity × 0.70` |
| **Minimum instances** | `1` at every hour | `instances = max(1, ceil(rps ÷ (capacity × 0.70)))` |
| **Scale-up delay** | `1 hour` | A newly launched instance serves traffic starting from the next hour |
| **Billing month** | `30 days` (`720 hours`) | On-demand scales hourly × 30 days; Reserved bills all 720 hours |

ABES Cloud Rate Card configured in the same file:
- **IaaS VM Small (2 vCPU, 4 GB):** ₹4/hr (`100 req/s`)
- **IaaS VM Medium (4 vCPU, 8 GB):** ₹8/hr (`200 req/s`)
- **IaaS VM Large (8 vCPU, 16 GB):** ₹16/hr (`400 req/s`)
- **Reserved IaaS:** `40% off`, charged for all `720 hours` of the month
- **PaaS App Instance:** ₹6/hr (`150 req/s`), scales 1 instance at a time
- **SaaS Subscription:** ₹150/user/month (`Unlimited` capacity)
- **On-Premise Server (= VM Large):** ₹2,40,000 one-time CapEx over 36 months + ₹3,000/month upkeep (`400 req/s`)
- **Storage:** ₹2 per GB-month | **Data transfer out:** ₹5 per GB

---

## 3. Technical architecture

Architecture diagram: [`docs/architecture.png`](docs/architecture.png) (source SVG also in [`docs/architecture.svg`](docs/architecture.svg))

| Layer | Technology & Hosting | Service Model | Why this service model & platform |
| :--- | :--- | :--- | :--- |
| **Frontend (UI)** | Next.js 15 App Router + React (`Vercel Hobby`) | **PaaS** | Zero-config managed builds, automatic TLS, global CDN edge caching, and instant scale-to-zero without managing OS/servers. |
| **Backend (API)** | Next.js Route Handlers (`/health`, `/api/estimate`, `/api/scenarios`, `/api/ai-parse`) on `Vercel Serverless Functions` | **PaaS (FaaS)** | Stateless request handlers spin up on demand with zero idle compute billing and no 15-minute sleep wake-up delay. |
| **Database** | Managed PostgreSQL (`Neon Free` or `Supabase Free`) via `pg` | **PaaS / DBaaS** | Persists saved scenarios (`/scenario/{id}`) durably across serverless restarts and redeploys without provisioning database VMs. |
| **Object Storage** | *Not needed* | — | Structured JSON scenarios live in PostgreSQL; PDF scenario reports are generated client-side with `jsPDF`. |
| **Source Code & Optional AI** | `GitHub` (Public Repo) + optional `Hugging Face Inference API` | **SaaS** | Managed Git hosting and card-free inference endpoint (with built-in deterministic fallback when no token is provided). |

---

## 4. Proof of zero cost

Every platform used runs exclusively on approved student/free-tier plans:
- **Vercel Hobby Plan:** Free non-commercial hosting (100 GB bandwidth / 100k function invocations per month; pauses on limit, never bills).
- **Neon Free / Supabase Free PostgreSQL:** Free managed Postgres project (no expiry on Neon Free; scale-to-zero when idle).
- **GitHub Free:** Public source repository and commit history.
- **Optional Hugging Face Free Token:** Card-free AI workload parser with automatic local heuristic fallback.

> **Zero-Cost Confirmation:** No credit card or debit card was entered on any platform, and no paid or pay-as-you-go plan or paid trial was started.

---

## 5. Scaling to 800 users

If all 800 students access CloudWise simultaneously:
1. **Live calculator interaction:** Interactive sliders, cost table updates, and PDF exports compute deterministically on each client browser and via stateless `/api/estimate` functions, causing minimal backend contention.
2. **What fails first:** Database connection saturation on free-tier PostgreSQL (`DATABASE_URL`) when hundreds of serverless function instances open concurrent TCP/TLS connections to Postgres during simultaneous `Save Scenario` (`POST /api/scenarios`) or `/scenario/{id}` fetches.
3. **How elasticity handles it:**
   - **Frontend & Serverless API elasticity:** Vercel automatically scales CDN static assets and spins up concurrent serverless lambda invocations to absorb 800 parallel requests.
   - **Database connection pooling:** Using Neon/Supabase's built-in **PgBouncer pooler connection string** plus capping each function's pool (`max: 5` in `src/lib/db.ts`) multiplexes 800 concurrent requests safely onto PostgreSQL's connection budget.

---

## 6. Setup and API

### Run Locally

```bash
git clone <your-public-github-repo-url>
cd cloudwise
cp .env.example .env.local
npm install
npm run dev
```

Open `http://localhost:3000`. Note: when `DATABASE_URL` is omitted locally, scenarios persist in `.data/scenarios.json` so local testing works out of the box; set `DATABASE_URL` in Vercel environment variables for cloud PostgreSQL persistence.

### Environment Variables (`.env.example`)

Variable names only (never commit real secrets):
- `DATABASE_URL` — Cloud PostgreSQL connection string (Neon or Supabase)
- `STUDENT_ROLL_NO` — Roll number returned by `GET /health` (`2500320100191`)
- `PROBLEM_NUMBER` — Problem number returned by `GET /health` (`2`)
- `HUGGINGFACE_API_KEY` — Optional free Hugging Face API token for AI natural-language workload parsing
- `HF_MODEL_ID` — Optional Hugging Face model identifier (`Qwen/Qwen2.5-7B-Instruct`)
- `VERCEL_GIT_COMMIT_SHA` — Git commit SHA injected automatically by Vercel

### REST API Endpoints

| Method & Path | Purpose | Response / Payload |
| :--- | :--- | :--- |
| `GET /health` | Mandatory health & provenance check | `{ "roll_no": "2500320100191", "problem": 2, "commit": "<7-char-sha>" }` |
| `POST /api/estimate` | Computes recommendation, 6 monthly cost options, 24h elasticity simulation, SLA breaches, mixed plan, and 48-month break-even | Input JSON below → full JSON breakdown |
| `GET /api/scenarios` | Lists saved scenarios from PostgreSQL | `{ "scenarios": [...] }` |
| `POST /api/scenarios` | Validates and persists a scenario in PostgreSQL | `{ "id": "...", "createdAt": "...", "input": {...}, "estimate": {...} }` |
| `GET /api/scenarios/{id}` | Fetches a saved scenario for `/scenario/{id}` | Single `SavedScenario` JSON |
| `POST /api/ai-parse` | Converts plain-English workload description into structured workload JSON | `{ "mode": "...", "workload": {...} }` |

#### Sample `POST /api/estimate` Request

```json
{
  "name": "HostelBite Food Delivery",
  "users": 1500,
  "trafficCurve": [30,20,15,12,12,18,35,75,130,155,220,460,620,540,260,180,210,290,520,740,690,430,190,75],
  "storageGb": 180,
  "dataOutGb": 450,
  "needsOsControl": false,
  "dataMustStayOnCampus": false,
  "isSharedCampusConsortium": false,
  "iaasTier": "medium"
}
```

#### Sample `POST /api/estimate` Response (truncated)

```json
{
  "recommendation": {
    "serviceModel": "PaaS",
    "deploymentModel": "Public",
    "serviceRuleId": "S3",
    "deploymentRuleId": "D4",
    "reason": "..."
  },
  "monthlyCosts": [
    { "id": "iaas-on-demand", "computeInr": "...", "storageInr": 360, "transferInr": 2250, "totalInr": "..." }
  ],
  "elasticity": {
    "peakInstances": 6,
    "overProvisioningWastePct": "...",
    "monthlyMoneySavedInr": "...",
    "slaBreachCount": 4,
    "slaBreachHours": [...]
  },
  "mixedPlan": { "optimalReservedInstances": 1, "totalMonthlyInr": "..." },
  "breakEven": { "breakEvenMonth": 15 }
}
```

---

## 7. Important links

- **Live Frontend URL:** https://cloudproject0101.vercel.app
- **Health Endpoint URL:** https://cloudproject0101.vercel.app/health
- **Public GitHub Repository:** https://github.com/anchalkushwaha-12/cloud_project01
- **Architecture Diagram:** [`docs/architecture.png`](docs/architecture.png)
- **Demo Video (2–3 min):** [`demo/cloudwise_demo.mp4`](demo/cloudwise_demo.mp4) ([Scene guide](demo/DEMO_SCRIPT.md) — `2m 20s` narrated walkthrough)

---

## 8. Declaration

I, **Anchal Kushwah** (Roll No: **2500320100191**, Section: **CSE 12**), declare that this project is my own individual work created for Fundamental Cloud Computing (25VA302) Cloud Hackathon 2026 within the allowed rules, using only zero-cost free plans, and I can explain every file and calculation during the viva.

- **AI tools used and purpose:** Antigravity coding assistant was used to assist with scaffolding the Next.js TypeScript project structure, implementing responsive accessible CSS components, and generating unit tests/documentation; all logic, system parameters, and ABES Cloud calculations were reviewed and verified.
