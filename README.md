# CareReceipt 🏥

> CareReceipt eliminates duplicate, costly diagnostic tests without centralizing medical records.  
> Every completed hospital test issues a compact, ECDSA-signed cryptographic receipt held on the patient's card.  
> Doctor terminals verify receipts offline against bundled public keys and show a duplicate warning before re-ordering.  
> Full clinical records remain patient-held and encrypted at rest, decrypting strictly in-memory upon patient PIN entry.  
> Built for India's 60+ population with priority queue interleaving, multilingual voice guidance, and step-free navigation.  

[![Synthetic Data](https://img.shields.io/badge/data-synthetic%20only-orange)](SPEC.md) [![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

---

## The Core Problem & Solution

Stop duplicate diagnostic tests **without sharing or centralizing medical records**.

Every completed lab or radiology test issues a compact, hospital-signed **cryptographic receipt** (test code, category, date, issuing hospital, report hash) stored on the patient's virtual Health Card. When a doctor orders an investigation, the terminal **verifies receipts offline** against bundled hospital public keys and shows a **Duplicate Test Warning** (never blocks) if an equivalent recent test exists.

Full clinical records decrypt only when the patient enters their PIN on their device — and strictly in transient browser memory, never written to central storage or disk.

> **Illustrative Demographic Assumption**: India's 60+ population is estimated to reach ~22.7 crore by 2036. No patient should repeat an expensive diagnostic test (MRI, CT, HbA1c) they already completed.

---

## Features

| Feature | Status |
|---|---|
| ECDSA-signed test receipts (P-256, Web Crypto API) | ✅ |
| ECDH + AES-GCM patient record encryption (patient-held keys, encrypted at rest) | ✅ |
| PIN-wrapped private key on card only (never server-side) | ✅ |
| Offline duplicate-test detection with signature verification | ✅ |
| Hash-chained append-only audit log with override reasons | ✅ |
| Phone-to-doctor ephemeral ECDH handshake with 4-digit match code | ✅ |
| Multilingual kiosk with voice prompts (English / Hindi / Malayalam) | ✅ |
| Accessibility profile: priority queue, high contrast, sensory alert mode | ✅ |
| Smart queue with 1-in-10 priority interleaving & 5-ahead alerting | ✅ |
| Deterministic biomarker trend engine with linear regression drift detection | ✅ |
| AI clinical explanation brief via serverless proxy (Gemini 2.5 Flash) with numeric guard | ✅ |
| Drug-drug interaction & duplicate therapy safety table | ✅ |
| Lab & Radiology portals with DEMO KEYS badge | ✅ |
| Pharmacy with pictorial schedule + "Open WhatsApp with this message" | ✅ |
| SVG floor map with Dijkstra step-free wheelchair routing | ✅ |
| Break-glass Shamir 2-of-3 emergency access with 30-minute session TTL | ✅ |
| /admin-proof live ciphertext and audit log integrity verification | ✅ |
| Vercel SPA routing + Firebase Firestore offline persistence | ✅ |

---

## Architecture Summary

```
Patient Card (localStorage / QR export / Phone)
  └── card secret (256-bit random, never leaves device)
  └── PIN-wrapped ECDH private key (PBKDF2-SHA256 derived wrap key)

Firestore / localStorage (Central Storage)
  └── patients           — demographics & accessibility flags in plaintext; recovery envelope
  └── encrypted_records  — AES-GCM ciphertext (medical findings/impressions encrypted); test names in metadata
  └── receipts           — signed receipt metadata in plaintext (test code, test name, date, hash, issuer)
  └── queue              — tokens & departments (pseudonymous ID, priority flag, alert mode)
  └── channels           — ephemeral ECDH handshake docs (deleted after session)

Client bundle
  └── hospital public keys — ECDSA P-256 (verify offline, zero network)
  └── DEMO_ONLY_hospital_keys — private keys for demo signing ONLY
                                (would be HSM-held server-side in production)

Vercel serverless (/api/brief)
  └── Gemini AI proxy — GEMINI_API_KEY server-side only, never client-exposed
```

> See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full threat model, complete field-by-field plaintext visibility matrix, KDF parameters, sequence diagrams, and queue privacy analysis.


## Quick Start

### Prerequisites
- Node.js 18+
- A Firebase project with Firestore + Anonymous Auth enabled
- (Optional) Vercel account with `GEMINI_API_KEY` for the AI brief proxy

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

> The AI brief (`/api/brief`) requires `GEMINI_API_KEY` server-side. When running locally without it, the app automatically falls back to a deterministic rule-based summary (`Rule-based summary (AI unavailable)`) — no crash, no error shown to the user.




### 1. Kalyani Amma at the Kiosk (Priority & Step-Free Route)
- Navigate to `/kiosk`.
- Select Malayalam (or Hindi) to experience native voice prompts and captions via the Web Speech API.
- Select OPD department and tap **Kalyani Amma (P-1001)** (age 72, wheelchair profile).
- Notice the kiosk automatically grants priority status (`priorityFlag: true`), pairs an attendant co-token (`OPD-001-A`), and generates a deep link to the step-free navigation map (`/map?dest=opd1&stepFree=true`).

### 2. Ananya Sen's Phone Pairs with Doctor Console (Verified Duplicate Warning)
- On the Doctor Console (`/doctor`), click **"Receive Patient from Phone"** to generate an ephemeral pairing QR code and short code (e.g. `CR-A4B2`).
- On the patient's phone (`/card?patientId=P-1005`), click **"Pair Phone with Doctor's Terminal"**, enter the short code, type the PIN strictly on the phone, and review the 4-digit security match code.
- Confirm the 4-digit match code matches on both screens.
- With Ananya Sen active, the doctor selects **RAD-MRI-BRAIN** to order: the system displays a prominent **Duplicate Test Warning** showing the test was done 12 days ago at Apex Diagnostics with a verified ECDSA signature badge and report hash. The warning never blocks; the doctor provides a clinical justification which is appended to the audit log.

### 3. Phone PIN, Trend Timeline & AI Brief for Rajesh Kumar
- Select **Rajesh Kumar (P-1004)**.
- Unlock with PIN on phone to decrypt 14 months of multi-hospital lab history in memory.
- View the **Biomarker Timeline**: deterministic linear regression flags **Sustained Worsening** on Creatinine (+45.5% drift across 3 hospitals) and HbA1c (+16.2%).
- View the **AI Clinical Brief**: minimized payload (zero names, zero IDs, relative dates) generates a plain-language summary verified by the strict numeric guard.

### 4. /admin-proof Live Ciphertext & Audit Checks
- Navigate to `/admin-proof`.
- Click **"Run Live Verification"** to inspect central database contents.
- Verify that medical records in `encrypted_records` contain strictly random AES-GCM ciphertext and zero clinical plaintext.
- Inspect the append-only hash-chained audit log containing the tamper-evident cryptographic hash of the duplicate override.

### 5. Lab Issues Signed Receipt
- Open `/lab` (Apex Laboratories).
- Select Rajesh Kumar and submit a new Serum Creatinine result (1.6 mg/dL).
- The lab signs the receipt using its ECDSA private key and encrypts findings to the patient's public key.
- Instantly verify the signed receipt appears in `/card` with valid signature verification.

### 6. Pharmacy Schedule in Malayalam or Hindi
- Navigate to `/pharmacy`.
- Select the active prescription and choose Hindi or Malayalam view.
- Inspect the structured dosage schedule with visual morning/noon/night timing icons and meal relations.
- Click **"Open WhatsApp with this message"** to format the accessible schedule for patient messaging.

---



## Roadmap (Post-Hackathon)

- **On-Device / On-Premise Models**: Quantized edge models (Gemma 2B / MedGemma on local hospital servers) ensuring zero clinical summaries leave premises.
- **Hardware Secure Element Smart Cards**: ISO 7816 / JavaCard chips enforcing physical hardware-level PIN lockouts against offline brute forcing.
- **ABDM/ABHA Health ID Integration**: Federated exchange with India's Ayushman Bharat Digital Mission ecosystem.
- **Differential-Privacy Public Health Signals**: Aggregated anonymous biomarker drift metrics for regional disease cluster alerts without centralized records.
- **Native Speaker Review**: Comprehensive localization audit of all Hindi and Malayalam clinical vocabulary.
- **Regulatory SaMD Clearance**: Clinical validation under Software as a Medical Device (SaMD) regulatory frameworks.

---

## Synthetic Data Disclaimer

> ⚠️ **All patient names, test results, diagnoses, hospital data, and receipts in this application are entirely synthetic and randomly generated. No real medical data is used or represented. Every clinical threshold, interaction rule, price, and stock figure is a placeholder/synthetic assumption for clinician validation. This prototype is for hackathon demonstration purposes only and must not be used in any clinical, diagnostic, or patient-care context.**

---

## License

MIT © 2026 CareReceipt Contributors
