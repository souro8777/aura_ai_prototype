# AURA AI (Automated User Reception & Assistance)

A **full-stack AI personal receptionist** with a built-in fraud and scam-detection layer.

## Live Demo

**https://tushar-ebon-two.vercel.app**

> The Vercel deployment stores SQLite data in `/tmp`, which is ephemeral on serverless.
> For persistent production data, point `AURA_DB` at a persistent volume or hosted database.

AURA AI solves two major communication problems:

1. **Fraud by phone / SMS:** Protects users against OTP theft, fake bank calls, prize scams, phishing links, and coercion to transfer money.
2. **Missed calls with no context:** Screens calls when you are busy or in Do Not Disturb mode, providing concise summaries, urgency classification, and actionable routing.

---

## 🏗️ Architecture

```text
React + Vite + Tailwind SPA   ──REST──►   Express API (Node.js 24)
   frontend/                                backend/
   • Simulate Call tab                       • 6-vector security engine
   • Call History tab                        • AI conversation engine (Claude / offline)
   • Security Centre tab                     • Contact & routing rules
   • Contacts tab                            • SQLite persistence (node:sqlite)
   • AI Assistant chat                       • Acceptance test suite
```

```text
Input (Text / SMS) ➡️ Conversation Engine (Claude or offline fallback)
                  ➡️ Security Engine (6-vector rules + AI assist)
                  ➡️ Contact Rules ➡️ SQLite ➡️ React dashboard
```

### Project structure

```text
aura_ai/
├── package.json              # npm workspaces + dev/build/test scripts
├── backend/
│   ├── src/
│   │   ├── server.js         # Express entry point (+ serves built frontend)
│   │   ├── routes.js         # REST API (/api/...)
│   │   ├── db.js             # SQLite layer (node:sqlite, no native deps)
│   │   └── engine/
│   │       ├── rules.js      # 6-vector scam rules, risk levels, routing actions
│   │       ├── extractor.js  # Offline heuristic extraction fallback
│   │       ├── ai.js         # Anthropic Claude + offline chat fallback
│   │       └── analyze.js    # Full screening pipeline
│   └── tests/
│       └── acceptance.test.js  # The original 8 acceptance checks, ported
├── frontend/
│   ├── src/
│   │   ├── App.jsx           # Shell: sidebar, hero, tabs
│   │   ├── api.js            # REST client
│   │   ├── components/       # Sidebar, Hero, FeatureCards, Logo
│   │   └── tabs/             # Simulate, History, Security, Contacts, Chat
│   └── vite.config.js        # Dev proxy /api → :3001
└── aura.db                   # Legacy database from the original Streamlit app (kept for reference)
```

---

## 🚀 Quick Start (Windows / macOS / Linux)

Requirements: **Node.js 22+** (uses the built-in `node:sqlite` driver — no native builds).

### 1. Install dependencies

```bash
npm install
```

### 2. Run in development mode

```bash
npm run dev
```

This starts two processes:

| Process | URL | Description |
|---|---|---|
| Express API | `http://localhost:3001` | REST endpoints + SQLite storage |
| Vite frontend | `http://localhost:5173` | React app with hot reload (proxies `/api` to 3001) |

Open **http://localhost:5173** in your browser.

### 3. Run the acceptance tests

```bash
npm test
```

Expected output:

```text
ℹ tests 8
ℹ pass 8
ℹ fail 0
```

### 4. Production build & run (single server)

```bash
npm run build     # builds frontend/ into frontend/dist
npm start         # Express serves API + built frontend on http://localhost:3001
```

---

## 🤖 AI Configuration (optional)

AURA AI has an **automatic offline fallback**. Without an API key the app still works completely using its deterministic heuristic engine — all features remain usable.

To enable the Claude LLM engine:

```powershell
# PowerShell (Windows)
$env:ANTHROPIC_API_KEY="your_anthropic_api_key_here"
$env:AURA_MODEL="claude-sonnet-5-5"   # optional model override
npm start
```

```bash
# bash (macOS / Linux)
export ANTHROPIC_API_KEY="your_anthropic_api_key_here"
export AURA_MODEL="claude-sonnet-5-5" # optional
npm start
```

Other environment variables:

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3001` | API server port |
| `AURA_DB` | `backend/data/aura.db` | SQLite database location |
| `ANTHROPIC_API_KEY` | *(none)* | Enables Claude-powered summaries & chat |
| `AURA_MODEL` | `claude-sonnet-5-5` | Anthropic model name |

---

## 🔌 REST API

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Service health check |
| `GET` | `/api/config` | Availability options, samples, engine metadata |
| `GET` | `/api/settings` | Current availability status + theme |
| `PATCH` | `/api/settings` | Persist status / theme |
| `POST` | `/api/analyze` | Run the full screening pipeline (saves the call) |
| `POST` | `/api/chat` | AI assistant message (Claude or offline heuristic reply) |
| `GET` | `/api/calls?risk=High,Medium` | Call history with optional risk filter |
| `GET` | `/api/calls/security` | Medium + High risk calls (Security Centre) |
| `DELETE` | `/api/calls` | Clear call history |
| `POST` | `/api/calls/:id/block` | **Explicit approval** to block a caller |
| `GET/POST` | `/api/contacts` | List / upsert contacts |
| `DELETE` | `/api/contacts/:id` | Remove a contact |

Example:

```bash
curl -X POST http://localhost:3001/api/analyze \
  -H "Content-Type: application/json" \
  -d '{"transcript":"Hello, this is SBI customer care. Your account will be blocked in ten minutes. Tell me your OTP immediately to verify.","caller":"SBI Customer Care"}'
```

---

## 🛡️ How AURA AI Works

### Risk Level Scoring

The security engine evaluates scam signals against case-insensitive rules. Each signal adds points once:

| Signal | Examples | Points |
|---|---|---|
| **Credential request** | OTP, PIN, CVV, password, card number, Aadhaar, verification code | **3** |
| **Urgency** | immediately, right now, urgent, in ten minutes, within 30 minutes, last chance, expires today, hurry | **2** |
| **Threat** | account will be blocked/suspended/frozen, legal action, arrest, penalty, SIM will be blocked, case filed | **2** |
| **Suspicious link** | http(s) URLs, bit.ly / tinyurl / cutt.ly, www links, odd TLDs (.xyz, .top, .click, .info) | **2** |
| **Reward claim** | you have won, lottery, prize, cashback, gift card, congratulations, lucky draw | **2** |
| **Money request** | send/transfer/pay/deposit + money/Rs/amount/fee, processing fee, registration fee | **3** |

- 🟢 **Low:** Score `0 - 2`
- 🟠 **Medium:** Score `3 - 5`
- 🔴 **High:** Score `6+`
- **Scammer Priority Rule:** A High-risk call automatically has its priority forced to **Low** (scammers never deserve a callback).

### Contact Categorization & Handling Rules

Handling actions are evaluated top to bottom; first match wins:

1. Category `blocked` ➡️ *"Rejected: caller is on your blocked list"*
2. Risk `High` ➡️ *"Do not engage. Review in Security Centre"*
3. Category `trusted` ➡️ *"Notify immediately (trusted contact)"*
4. Status `Available` & Risk `Low` ➡️ *"Ring through (you are available)"*
5. Status `Do Not Disturb` & Priority not `High` ➡️ *"Hold: summary saved for later"*
6. Priority `High` & Risk `Low` ➡️ *"Notify immediately (urgent)"*
7. Risk `Medium` ➡️ *"Caution: verify caller before replying"*
8. Else ➡️ *"Save summary for review"*

---

## 🔒 Non-Negotiable Safety Principles

- **Advisory Risk Reporting:** AURA AI reports risk probability and evidence, never absolute certainty ("risk", never "this is definitely a scam").
- **User in Control:** Blocking numbers only occurs after explicit user approval in the Security Centre; it is never automatic.
- **Original Transcript Preservation:** The original text of every call is stored unaltered in the database for legal and audit safety.
- **Privacy First:** Keys are read from environment transcripts and contacts stay in local SQLite (`backend/data/aura.db`).
