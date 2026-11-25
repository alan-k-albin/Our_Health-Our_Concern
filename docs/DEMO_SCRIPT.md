# CareReceipt — Hackathon Demo Script

**BUILD 2036 / TiE Global Summit** — Step-by-step judge walkthrough (90 seconds hero, full detail below).

> **Before you start**: Open the app. Enable **Demo Mode** (blue toggle at the top-right of the Doctor Console and Lab/Radiology portals). Demo Mode auto-fills seeded PINs and shows helper labels. **Synthetic data only.**

---

## Hero Flow — 90 Seconds

| # | Action | What to show |
|---|---|---|
| 1 | `/kiosk` → English → Lab → scan or select **Ananya Sen (P-1005)** | Token `LAB-005` issued; accessible alert banner if priority flag set |
| 2 | `/card` → select Ananya Sen | MRI Brain receipt: 12 days ago, Apex Diagnostics, signature badge ✅ |
| 3 | `/doctor` → Ananya Sen in queue → order **RAD-MRI-BRAIN** | 🔴 Duplicate warning: test, issuing hospital, date, "Signature Verified", report hash |
| 4 | Demo Mode on → Enter PIN (auto-filled) | History decrypts in memory only; AI brief panel loads |
| 5 | Pick override reason → Confirm | Audit log entry appended to hash chain |
| 6 | `/lab` → issue **HbA1c** result for Ananya Sen | Receipt delivered to card inbox; DEMO KEYS label visible |
| 7 | `/pharmacy` → dispense → preview pictorial schedule | WhatsApp button: "Open WhatsApp with this message" |
| 8 | `/admin-proof` → Run Live Verification | Ciphertext viewer, audit chain block-by-block with Re-Verify |
| 9 | `/map` → Step-Free ON → Kiosk → MRI | Animated Dijkstra route, turn-by-turn Malayalam/Hindi/English |
| 10 | `/doctor` → Emergency Break-Glass → select 2 officers | 30-min countdown session; audit log entry recorded |

---

## Full Step-by-Step Walkthrough

### Step 1 — Patient Arrival at Kiosk (`/kiosk`)

1. Navigate to **`/kiosk`**.
2. Select language: **English** (or switch to Hindi / Malayalam to show multilingual support).
3. Choose department: **Lab**.
4. Tap patient card (simulated): select **Ananya Sen (P-1005)** from the seeded patient list, or scan the QR from `/card`.
5. ✅ Token **LAB-005** issued. Screen displays token number, estimated wait, and department.
6. **What to point out**:
   - Zero clinical vocabulary on the kiosk screen (no diagnoses, no test names).
   - If Ananya's accessibility profile has `priorityFlag: true`, the queue interleaving applies.
   - Kiosk voice (Web Speech API) reads the token confirmation aloud in English/Hindi.

---

### Step 2 — Health Card Wallet (`/card`)

1. Navigate to **`/card`**.
2. Select **Ananya Sen (P-1005)**.
3. The card shows **signed receipts** (no PIN needed to view receipt metadata):
   - **MRI Brain** — 12 days ago — Apex Diagnostics — `Signature: ✅ Verified`
   - Report hash displayed (truncated SHA-256 of encrypted report).
4. **What to point out**:
   - Non-sensitive receipt metadata is verified offline against bundled hospital public keys — no network call needed.
   - Full clinical record (findings, impressions) is encrypted ciphertext — tap "Unlock with PIN" to decrypt in memory.
   - The card lives in `localStorage` keyed by `carereceipt_card_<id>`; the private key is PIN-wrapped and **never** goes to Firestore.

---

### Step 3 — Duplicate Warning (`/doctor`)

1. Navigate to **`/doctor`**.
2. Ananya Sen appears in the queue panel (token LAB-005).
3. Click **Select Patient** / Tap Card.
4. In the Order Tests section, choose **RAD-MRI-BRAIN** (MRI Brain).
5. ✅ **Duplicate Warning modal** appears:
   - Test: MRI Brain
   - Issuing hospital: Apex Diagnostics
   - Performed: 12 days ago
   - **Signature Verified** badge (green)
   - Report hash
   - "No recent receipt → no silent pass" rule enforced: absence message if no receipt found.
6. **What to point out**:
   - Verification is fully offline — the bundled public key validates the ECDSA P-256 signature.
   - Invalid signature / unknown issuer → red "unverified receipt: do not rely" state; never counted as a duplicate.
   - The warning **never blocks**; the doctor retains clinical authority.

---

### Step 4 — PIN Unlock & AI Brief

1. In Demo Mode, click **Enable Demo Mode** (toggle, top-right).
2. Click **Unlock with PIN** — PIN auto-filled as `123456` in demo mode.
3. After ~1–2 seconds (PBKDF2 KDF): patient history decrypts in browser memory.
4. **AI Doctor Brief** panel loads:
   - `chronic_conditions_allergies[]` — up to 3 bullets
   - `lab_trends[]` — up to 3 bullets
   - `recent_scans[]` — up to 3 bullets
   - `duplicate_warnings[]` — the MRI alert
   - Labelled "Decision support only — not a diagnosis or treatment order"
5. If `/api/brief` is unreachable or times out → **rule-based fallback** summary loads silently; app never crashes.
6. **What to point out**:
   - Decrypted data lives in React state only — no write to `localStorage`, `IndexedDB`, or Firestore.
   - On re-lock or route change, memory is cleared.
   - `GEMINI_API_KEY` lives server-side only in the Vercel function; never bundled.

---

### Step 5 — Override with Reason → Audit Log

1. In the Duplicate Warning modal, expand **Override Reason**.
2. Select a reason (e.g. "Patient transferred from another facility — repeat required for baseline").
3. Click **Confirm Override**.
4. ✅ Audit log entry appended: timestamp, doctor ID, test ordered, override reason, hash of previous entry (hash chain).
5. Navigate to **`/admin-proof`** → "Run Live Verification" → see the new entry in the block-by-block viewer with integrity status.

---

### Step 6 — Lab Issuance (`/lab`)

1. Navigate to **`/lab`**.
2. The **DEMO KEYS** banner is visible (hospital private key is in the client bundle — demo only).
3. Select **Ananya Sen** from pending orders.
4. Enter structured result for **HbA1c**: value, unit, reference range.
5. Click **Issue Receipt**.
6. ✅ Receipt is ECDSA-signed with the lab's demo private key, encrypted to Ananya's public key, and delivered to her card inbox.
7. Return to **`/card`** → Ananya Sen → new HbA1c receipt appears with Signature Verified badge.
8. **Hero loop complete**: the doctor's next order of HbA1c will now trigger a duplicate warning.

---

### Step 7 — Pharmacy (`/pharmacy`)

1. Navigate to **`/pharmacy`**.
2. Select Ananya Sen's queued prescription (seeded demo data).
3. **Stock check**: each medication shows availability from seeded demo stock (labelled "demo data").
4. **Allergy check**: deterministic string match against card allergies (labelled "demo data — not a clinical alert system").
5. Click **Dispense**.
6. ✅ Pictorial medication schedule card:
   - Drug name + purpose
   - Morning / Noon / Night icons
   - Meal timing (before/after)
   - Local-language labels (needs native review)
7. Click **Open WhatsApp with this message** (deep link; never says "sent" or "dispatched").

---

### Step 8 — Admin Proof (`/admin-proof`)

1. Navigate to **`/admin-proof`**.
2. Click **Run Live Verification**.
3. Panel shows:
   - **Ciphertext viewer**: each encrypted record as AES-GCM ciphertext — no plaintext medical content visible.
   - **Audit log chain**: every block with its hash and predecessor hash. The Re-Verify button re-checks the chain live.
   - Integrity status: ✅ Chain intact / ❌ Chain broken (tamper detection).
4. **What to point out**:
   - Even the admin view shows only ciphertext — plaintext only decrypts with patient PIN in memory.
   - The audit log is append-only and hash-chained — retroactive tampering is detectable.

---

### Step 9 — Floor Map & Step-Free Routing (`/map`)

1. Navigate to **`/map`**.
2. Enable **Step-Free Route** toggle.
3. Set **From**: Kiosk, **To**: MRI Suite.
4. ✅ Dijkstra route computed:
   - Animated polyline on SVG floor plan.
   - Turn-by-turn directions panel (English / Hindi / Malayalam).
   - Stairs excluded from step-free paths.
5. **What to point out**:
   - Routing is fully client-side — no server call, works offline.
   - Accessibility audit card lists all nodes that need ramp access upgrades.

> **Tip**: The Kiosk token screen deep-links to the map with pre-filled `dest` and `stepFree` params.

---

### Step 10 — Break-Glass Emergency Access (`/doctor`)

1. Navigate back to **`/doctor`**.
2. Click **Emergency Break-Glass** (bottom of the page).
3. Break-glass modal opens. Three named officers are listed (ER Doctor, CMO, Hospital Superintendent) with their seeded Shamir shares.
4. Select **any 2 officers** → click Confirm.
5. ✅ Shamir 2-of-3 secret reconstructed → 30-minute emergency session activated.
6. Active session banner appears: blood group, allergies, 30-min countdown.
7. Click **Terminate Session** to end early.
8. Audit log records the break-glass event (officers, timestamp, reason).

---

## Seeded Patients (Quick Reference)

| Patient | ID | Notable Receipt |
|---|---|---|
| Ananya Sen | P-1005 | MRI Brain — 12 days ago (Apex Diagnostics) |
| Rajan Pillai | P-1001 | HbA1c — 8 days ago |
| Meena Krishnan | P-1002 | Chest X-Ray — 20 days ago |
| Suresh Nair | P-1003 | Lipid Panel — 15 days ago |

> All data is synthetic. PINs in demo mode: `123456`.

---

## Common Judge Questions

**Q: Does this work without internet?**
A: Duplicate receipt verification is fully offline. The app caches Firestore data with offline persistence enabled. Only the AI brief and initial Firebase auth need a connection.

**Q: What happens if the AI brief fails?**
A: The client-side rule-based fallback loads silently. The app never crashes or blocks the doctor flow.

**Q: Can the doctor block an order?**
A: No. The system warns, never blocks. Clinical authority stays with the doctor.

**Q: Is the PIN stored anywhere?**
A: No. The PIN is never stored. It is used transiently to derive a PBKDF2 wrap key, decrypt the card private key into memory, then discarded.

**Q: What if a patient loses their card?**
A: The card secret and PIN-wrapped key travel together on the card/QR. A lost card with no recovery code = unrecoverable (this is the documented threat model). With a recovery code (≥128-bit random), the recovery blob can be reconstructed. See `docs/ARCHITECTURE.md`.

---

## Translations Note

All Hindi and Malayalam strings are marked **"(needs native review)"** in the codebase and are machine/placeholder translations. Do not use in production without review by a qualified native speaker.
