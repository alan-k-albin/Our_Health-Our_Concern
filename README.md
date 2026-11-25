# CareReceipt 🏥

> **BUILD 2036 / TiE Global Summit Hackathon Prototype** — Accessible, privacy-first hospital flow with verifiable test receipts. **Synthetic data ONLY. Not for clinical use.**

[![Synthetic Data](https://img.shields.io/badge/data-synthetic%20only-orange)](SPEC.md) [![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

---

## The Hero Idea

Stop duplicate diagnostic tests **without sharing medical records**.

Every completed lab/radiology test issues a compact, hospital-signed **cryptographic receipt** (test code, category, date, issuing hospital, report hash) stored on the patient's virtual Health Card. When a doctor orders an investigation, the terminal **verifies receipts offline** against bundled public keys and **warns** (never blocks) if an equivalent recent test exists.

Full clinical records decrypt only when the patient taps the card and enters their PIN — and only in browser memory, never written to any store.

> **Pitch frame**: India's 60+ population reaches ~22.7 crore by 2036. No patient should repeat an expensive diagnostic test (MRI, CT, HbA1c) they already paid for.

---

## Features

| Feature | Status |
|---|---|
| ECDSA-signed test receipts (P-256, Web Crypto API) | ✅ |
| ECDH + AES-GCM patient record encryption | ✅ |
| PIN-wrapped private key on card only (never server-side) | ✅ |
| Offline duplicate-test detection with signature verification | ✅ |
| Hash-chained append-only audit log with override reasons | ✅ |
| Multilingual kiosk (English / Hindi / Malayalam) | ✅ |
| Accessibility profile: priority queue, contrast, alert mode | ✅ |
| Smart queue with 1-in-10 priority interleaving | ✅ |
| AI doctor brief via Vercel serverless proxy (Gemini) | ✅ |
| Lab & Radiology portals with DEMO KEYS label | ✅ |
| Pharmacy with pictorial schedule + WhatsApp deep link | ✅ |
| SVG floor map with Dijkstra step-free routing | ✅ |
| Break-glass Shamir 2-of-3 emergency access | ✅ |
| /admin-proof live ciphertext verification | ✅ |
| Vercel SPA routing + Firebase Firestore offline persistence | ✅ |

---

## Architecture Summary

```
Patient Card (localStorage / QR export)
  └── card secret (256-bit random, never leaves device)
  └── PIN-wrapped ECDH private key (PBKDF2-SHA256 derived wrap key)

Firestore / localStorage
  └── encrypted_records  — AES-GCM ciphertext only
  └── receipts           — signed receipt metadata (not clinical content)
  └── queue              — pseudonymous tokens (no names/diagnoses)

Client bundle
  └── hospital public keys — ECDSA P-256 (verify offline, no network)
  └── DEMO_ONLY_hospital_keys — private keys for demo signing ONLY
                                (would be HSM-held server-side in production)

Vercel serverless (/api/brief)
  └── Gemini AI proxy — GEMINI_API_KEY server-side only, never VITE_-prefixed
```

> See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full threat model, KDF parameters, and queue privacy analysis.

### Key Privacy Guarantees
- Decrypted data lives **only in memory** for the active session; cleared on re-lock and route change
- No plaintext clinical content in Firestore, localStorage, or console logs
- PIN never stored; card secret never leaves the card device
- A stolen card is exposed to offline brute-force of the 6-digit PIN — production requires a hardware Secure Element (see Architecture doc)

---

## Quick Start

### Prerequisites
- Node.js 18+
- A Firebase project with Firestore + Anonymous Auth enabled
- (Optional) Vercel account for the AI brief proxy

### Setup

```bash
git clone https://github.com/alan-k-albin/Our_Health-Our_Concern
cd Our_Health-Our_Concern
npm install
cp .env.example .env
# Edit .env with your Firebase config (see .env.example for all keys)
npm run dev
```

The app runs at `http://localhost:5173`.

> The AI brief (`/api/brief`) requires `GEMINI_API_KEY` server-side. When running locally without it, the app automatically falls back to a rule-based summary — no crash, no error shown to the user.

### Environment Variables

| Variable | Where | Purpose |
|---|---|---|
| `VITE_FIREBASE_API_KEY` | Vite (client) | Firebase Web API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Vite (client) | Firebase auth domain |
| `VITE_FIREBASE_PROJECT_ID` | Vite (client) | Firestore project |
| `VITE_FIREBASE_STORAGE_BUCKET` | Vite (client) | Firebase storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Vite (client) | Firebase sender ID |
| `VITE_FIREBASE_APP_ID` | Vite (client) | Firebase App ID |
| `GEMINI_API_KEY` | Server only | Gemini AI proxy (never VITE_-prefixed) |
| `GEMINI_MODEL` | Server only | Model name, e.g. `gemini-2.5-flash` |

### Available Routes

| Route | Role |
|---|---|
| `/` | Landing page |
| `/kiosk` | Patient self-service kiosk (multilingual, voice) |
| `/card` | Virtual Health Card wallet |
| `/doctor` | Doctor console (duplicate check, AI brief, break-glass) |
| `/lab` | Lab portal (issue signed receipts) |
| `/radiology` | Radiology portal (issue signed receipts) |
| `/pharmacy` | Pharmacy (dispense, pictorial schedule, WhatsApp) |
| `/map` | SVG floor map with step-free routing |
| `/admin-proof` | Live ciphertext / audit log verification |

---

## Running Tests

```bash
npm test -- --run          # all 66 tests
npx tsc --noEmit           # TypeScript check
npm run build              # production build
```

> Tests run serially (`fileParallelism: false`) to prevent localStorage collision between crypto test suites.

---

## Deployment

See [docs/DEPLOY.md](docs/DEPLOY.md) for the full Vercel + Firebase checklist.

**Quick summary:**
1. Push to GitHub and connect to Vercel
2. Set environment variables in Vercel project settings
3. Set Firebase Firestore rules: `firebase deploy --only firestore:rules`

---

## 90-Second Demo Script

> Full step-by-step judge walkthrough: [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md)

**Hero flow in brief:**
1. `/kiosk` → English → Lab → scan **Ananya Sen (P-1005)** → token issued
2. `/card` → Ananya Sen → see MRI Brain receipt (12 days ago, Apex Diagnostics)
3. `/doctor` → select Ananya Sen → order RAD-MRI-BRAIN → **duplicate warning** (signature verified, date, hospital, hash)
4. Enter PIN (Demo Mode on) → history decrypts in memory → AI brief loads
5. Override with reason → audit log entry appended
6. `/lab` → issue HbA1c result → receipt appears in card inbox
7. `/pharmacy` → dispense → Open WhatsApp with this message
8. `/admin-proof` → Run Live Verification → show ciphertext / audit chain
9. `/map` → enable Step-Free → route Kiosk → MRI
10. `/doctor` → Emergency Break-Glass → select 2 officers → 30-min session

---

## Known Limitations (Honest Disclosure)

| Limitation | Detail |
|---|---|
| PIN brute-force on stolen card | Client-side rate limiting does not protect a stolen card; production requires a hardware Secure Element |
| Demo keys in bundle | Hospital private keys ship in the client bundle for demo signing; production would use HSM-held server-side keys |
| Translations need native review | Hindi and Malayalam strings are labelled "(needs native review)" throughout |
| No ABDM/ABHA integration | Health card is standalone; real production would link to India's Ayushman Bharat Digital Mission |
| Synthetic data only | All patient records, test results, and receipts are generated; no real medical data |
| `patientPublicId` is pseudonymous | Visit patterns can be linked across departments by an observer with Firestore access |

---

## Roadmap (Post-Hackathon)

- ABDM/ABHA health ID integration
- ISO 7816 Secure Element card for hardware-enforced PIN lockout
- Native speaker review of all Hindi and Malayalam translations
- Pilot metrics: duplicate test reduction rate, time saved per patient
- Formal accessibility audit of physical hospital kiosk placements
- Server-side receipt signing with HSM-held hospital keys

---

## Synthetic Data Disclaimer

> ⚠️ **All patient names, test results, diagnoses, hospital data, and receipts in this application are entirely synthetic and randomly generated. No real medical data is used or represented. This prototype is for hackathon demonstration purposes only and must not be used in any clinical, diagnostic, or patient-care context.**

---

## Stack

React · Vite · TypeScript · Tailwind CSS · React Router · i18next · Firebase (Firestore + Anonymous Auth) · Web Crypto API · html5-qrcode · qrcode · Web Speech API · Lucide Icons · Vercel Serverless Functions

---

## License

MIT © 2026 CareReceipt Contributors
