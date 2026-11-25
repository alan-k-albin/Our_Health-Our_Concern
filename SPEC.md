# PROJECT SPEC: "CareReceipt" — accessible, privacy-first hospital flow with verifiable test receipts
Hackathon prototype (BUILD 2036, TiE Global Summit). Synthetic data ONLY. Deadline: working hosted demo in 5 days.

## 1. Core idea (the hero)
Stop duplicate diagnostic tests WITHOUT sharing medical records. Every completed lab/radiology test issues a small hospital-SIGNED RECEIPT (test code, category, date, issuing hospital, hash of report) carried on the patient's Health Card. At order time the doctor's terminal verifies receipts offline and WARNS (never blocks) if a recent equivalent test exists. Full records decrypt only when the patient taps the card and enters a PIN. Works for patients with no smartphone and in low-connectivity hospitals.
Supporting layers: accessibility-by-default (profile on card drives kiosk, queue alerts, priority and step-free routing), multilingual symbol kiosk, unified smart queue, AI doctor brief, pharmacy + WhatsApp pill schedule. Pitch frame: India's 60+ population reaches ~22.7 crore by 2036; no patient should repeat a test they already paid for.

## 2. Stack (do not substitute without asking)
React + Vite + TypeScript + Tailwind; react-router (role routes); i18next; Firebase (Firestore realtime + Anonymous Auth, offline persistence ON); Web Crypto API (no custom crypto); html5-qrcode + qrcode; Web Speech API (kiosk voice only); lucide-react icons; SVG floor map; Vercel serverless function `/api/brief` proxying Gemini (free tier; model name from env; API key only in server env). Vitest for crypto unit tests. Deploy on Vercel.
Config via `.env.example` (Firebase keys, GEMINI_API_KEY, GEMINI_MODEL). Never put secrets in client code.

## 3. Roles / routes
/kiosk (patient-facing, fullscreen) · /card (patient wallet, mobile-first) · /doctor · /lab · /radiology · /pharmacy · /admin-proof (zero-knowledge proof + audit log + impact dashboard) · /map (floor plan + accessibility panel).
Persistent banner: "Prototype — synthetic data only. Not a medical device."

## 4. Crypto and data model (real, in-browser)
- Card issuance: generate patient ECDH P-256 keypair. Private key wrapped with a PIN-derived AES-GCM key (PBKDF2, high iterations); also a second copy wrapped by a printed one-time RECOVERY CODE. Public key registered; revocation list kept.
- Records: each record AES-GCM encrypted with a random content key; content key wrapped to the patient public key (ECDH ephemeral + HKDF). Firestore stores ONLY ciphertext plus minimal queue metadata (token, department, priority flag, status). Never diagnoses or test names in plaintext.
- Receipts: JSON {receiptId, patientPublicId, testCode, category, performedAt, issuerHospitalId, reportHash, sensitive:boolean}, signed ECDSA P-256 by the issuing hospital key. Hospital public-key registry bundled in app so verification works OFFLINE. Sensitive receipts are encrypted to the patient key and reveal only after PIN.
- Duplicate rule table (config file, per testCode recency windows, labelled "placeholder — clinician to validate"). Result is a WARNING with source hospital and date; doctor can proceed with a reason.
- Session: card tap + PIN gives an in-memory, time-boxed session (10 min, visible countdown, auto re-lock, nothing persisted).
- Break-glass: emergency subset (blood group, drug allergies, critical conditions) encrypted separately with an emergency key split by Shamir 2-of-3 (ER doctor, CMO, second officer, simulated approvals). 30-minute read-only window, hash-chained append-only audit log, simulated alert to emergency contact (WhatsApp-style preview).
- Lost card: revoke old public key, reissue using recovery code + desk ID check. State clearly in README that if card AND recovery code are lost, data is unrecoverable (honest threat model).
- Unit tests: sign/verify, tamper detection, encrypt/decrypt, wrong PIN, key wrap, Shamir reconstruct.

## 5. Features by priority (build in this order; stop and report if blocked)
### P0 — must work end-to-end
1. Seed data: 3 hospitals (District, Taluk, private lab), 5 synthetic patients (include: 70-year-old widow with wheelchair and no phone; one low-vision; one deaf), prior encrypted records, signed receipts (include a recent MRI brain at another hospital).
2. Virtual Health Card (/card): front/back, chip graphic, QR, "Tap Card" action, PIN unlock, receipt list, lock state. Demo mode: one-click tap on a single device with seeded patients.
3. /admin-proof: toggle showing raw Firestore ciphertext; proves operators can't read data.
4. Kiosk (/kiosk): large high-contrast symbol buttons (General Medicine, Orthopedics, Cardiology, Pediatrics, ENT, Lab, X-Ray, CT, MRI), language switch (English, Hindi, Malayalam), flow: language → department → accessibility quick-choice icons → tap card or new registration → token + route.
5. Smart queue (Firestore realtime): per-department tokens for OPD, Lab, X-Ray, CT, MRI. 1-in-10 priority: every 10th served slot goes to a waiting senior (60+)/disabled patient if one exists, else normal order continues. "5 tokens ahead" alert: banner + vibration + chime; for hearing-impaired profile use flashing visual alert instead of audio.
6. Doctor console: queue list, card tap + PIN, decrypted history, ORDER TEST with duplicate-receipt check (the hero moment), prescription entry, lab/radiology orders auto-join queues.
7. AI brief: /api/brief calls Gemini with decrypted summary text. Strict JSON output: chronic_conditions_allergies[], lab_trends[], recent_scans[], duplicate_warnings[] — max 3 bullets each section, decision-support only, no diagnosis, always show "Clinician decides." Rule-based fallback if API fails or times out (3s).
### P1
8. Lab and Radiology views: pick orders, enter structured result, encrypt to patient key, SIGN and issue receipt to card inbox; patient wallet shows it on next tap.
9. Pharmacy: pre-queued prescriptions, stock check, dispense; generate pictorial local-language WhatsApp medication schedule (drug, purpose, morning/noon/night icons, meal timing) with `wa.me` deep link and on-screen preview card.
10. Accessibility profile on card (mobility, vision, hearing, cognitive/literacy support, attendant). It automatically drives: kiosk text size/contrast/voice, alert modality, priority flag, step-free routing, attendant co-token (patient and caregiver called together).
11. Impact dashboard: duplicate tests avoided and ₹ saved (synthetic price table labelled as assumptions).
12. Kiosk voice (minimal, kiosk only): Web Speech API reading a few prompts (welcome, choose department, token confirmation) in English and Hindi; Malayalam only if a device voice exists, otherwise captions. Voice toggle; never required to complete the flow.
### P2 (only if time remains)
13. /map: SVG hospital floor plan as a graph (nodes: entrance, kiosk, OPD, lab, X-ray, CT, MRI, pharmacy, toilets, lifts, ramps; edges with stepFree, widthCm). Dijkstra step-free route from kiosk to destination, written directions in the selected language, plus an accessibility panel listing barrier edges (e.g., stair-only link) and a simple accessibility score.
14. QR/handshake tap between phone (/card) and doctor console via ephemeral Firestore channel with session key encrypted to the doctor's ephemeral public key.
15. Break-glass flow UI and hash-chain audit viewer.
16. Real Web NFC read (Chrome Android) as optional flourish.

## 6. Non-functional
- Mobile-first for /card and /kiosk; responsive elsewhere. WCAG AA contrast, large touch targets, aria labels, keyboard operable, respect prefers-reduced-motion.
- i18n: all UI strings in JSON per language; no hard-coded text. Mark translations "needs native review" in README.
- Offline resilience: Firestore offline persistence; if Firestore is unreachable, fall back to local seeded mode on a single device with a visible "offline mode" badge.
- Performance: first load under 3s on 4G; lazy-load role routes.
- Firestore rules: authenticated (anonymous) only; documents are ciphertext/minimal metadata.
- No real personal data, ever.

## 7. Deliverables
- Working app, deployed on Vercel, with `.env.example`.
- /docs/ARCHITECTURE.md with Mermaid diagrams (system, crypto flow, receipt verification, queue logic) and a threat model with honest limits.
- README: setup, demo script (90-second hero flow: tap card → order MRI → duplicate warning → PIN → AI brief), known limitations, roadmap (accessibility audit of real hospitals, ABDM/ABHA integration, pilot metrics).
- Seed script and demo reset button.

## 8. Working rules for the agent
Before each phase: write a short plan, list files to touch, then implement. Commit per phase. Run unit tests and a build before declaring done. Ask me before adding paid services or changing the stack. If something is infeasible in the time, say so and propose the smallest alternative. Do not invent medical rules; keep recency windows in an editable config marked for clinician review.
