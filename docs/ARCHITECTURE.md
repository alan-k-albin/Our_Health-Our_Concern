# CareReceipt Architecture & Threat Model

**CareReceipt**: Accessible, privacy-first hospital flow with verifiable test receipts.
Hackathon Prototype for **BUILD 2036 (TiE Global Summit)**. Synthetic data ONLY.

---

## 1. System Overview

CareReceipt stops duplicate medical tests without centralizing or sharing complete medical records. Every completed laboratory or radiology test issues a compact, hospital-signed cryptographic receipt carried on the patient's physical/virtual Health Card. When a doctor orders an investigation, the doctor's workstation verifies the patient's receipts **offline** against bundled public keys and warns if an equivalent recent test exists.

```mermaid
flowchart TD
    subgraph Issuing Hospital
        Lab[Lab / Radiology] -->|Signs with ECDSA P-256| Receipt[Hospital-Signed Receipt]
        Lab -->|Encrypts with Ephemeral ECDH + AES-GCM| Ciphertext[Encrypted Record]
    end

    subgraph Patient Card Custody
        Receipt --> Card[Virtual Health Card / QR]
        Ciphertext --> Storage[(Firestore / LocalStore)]
        Secret[256-bit Card Secret] -.-> Card
    end

    subgraph Consulting Doctor Terminal
        Card -->|Offline Scan / Tap| Terminal[Doctor Console]
        BundledKeys[(Bundled Hospital Public Keys)] --> Terminal
        Terminal -->|Verify ECDSA Offline| DuplicateCheck{Duplicate Test?}
        DuplicateCheck -->|Recent Match Found| Warning[Duplicate Warning Modal]
        DuplicateCheck -->|No Match| OrderOk[Proceed to Order]
        Terminal -->|Patient Enters PIN| Decrypt[In-Memory Decryption 10m]
    end
```

---

## 2. Cryptographic Architecture

### 2.1 Key Hierarchy & Custody

| Key Material | Purpose | Storage Location | Custody Model |
| :--- | :--- | :--- | :--- |
| **Patient ECDH P-256 Keypair** | Content encryption/decryption | Public: Server / Private: Card | Only patient holds private key |
| **256-bit Card Secret** | Entropic salt for PIN wrapping | Stored ONLY on Card / QR | Never sent to server / Firestore |
| **6-Digit Card PIN** | User-entered unlock factor | Never stored anywhere | Combined with Card Secret via KDF |
| **128-bit Recovery Code** | Disaster recovery re-keying | Printed physical paper | Emergency key derivation |
| **Hospital ECDSA P-256 Keypair** | Offline receipt signing | Public: App bundle / Private: HSM | Demo keys in `DEMO_ONLY_hospital_keys` |
| **256-bit Emergency Key** | Break-glass emergency subset | Split via Shamir 2-of-3 | ER Doctor, CMO, Second Officer |

### 2.2 Record Encryption Pipeline
1. A random 256-bit `contentKey` is generated for the medical observation.
2. The payload is encrypted with `AES-256-GCM` using a unique 96-bit random IV.
3. An ephemeral ECDH P-256 keypair is generated.
4. Ephemeral ECDH + Patient Public Key derives a `keyEncryptionKey` via HKDF-SHA256.
5. The `contentKey` is wrapped with `keyEncryptionKey` using AES-256-GCM.
6. The resulting ciphertext, IV, ephemeral public key JWK, and wrapped content key are stored in Firestore/localStorage. **Zero plaintext diagnosis or test names are stored centrally.**

### 2.3 Hospital Receipt Signing, Offline Verification & Central Storage Architecture
- Each receipt contains `{ receiptId, patientPublicId, testCode, category, performedAt, issuerHospitalId, issuerHospitalName, reportHash, sensitive, signatureHex }`.
- Serialized to canonical sorted JSON and signed using ECDSA P-256 with SHA-256.
- Participating hospital public keys are bundled in the application registry (`src/config/hospitals.ts`).
- Doctor workstations verify signatures offline with zero internet access and zero database lookups.
- **Central Storage Architecture (Honest Disclosure)**: Signed receipt metadata (`testCode`, `category`, `performedAt`, `issuerHospitalId`, `reportHash`) is readable in the central `receipts` Firestore collection and localStorage to support cross-department queue routing, demo sync, and offline caching. Full clinical findings, impressions, and diagnoses remain **strictly encrypted ciphertext** in the `encrypted_records` collection and are decrypted only in-memory upon patient PIN entry.

---

## 3. Honest Threat Model & Security Boundaries

> [!CAUTION]
> **Honest Assessment of Prototype Card Custody**
> In this web prototype, the random 256-bit card secret and the PIN-wrapped private key travel together on the card / QR export.
> **Consequently, a lost or stolen card is exposed to OFFLINE brute-force attacks against the 6-digit numeric PIN ($10^6$ combinations).**
> Client-side rate limiting (3 failed attempts $\to$ 60s lockout) protects the browser UI, but does **NOT** prevent an offline adversary with raw file access from extracting the card secret and brute-forcing the PIN.
> 
> **Production Requirement**: A production release requires a physical **Secure Element (SE)** smart card (JavaCard / ISO 7816) that enforces attempt limits in hardware and locks itself permanently after repeated failures. We make NO claim that a stolen software card is secure against an offline attack.

### 3.1 Pseudonymous Linkability of `patientPublicId`
- CareReceipt utilizes an opaque identifier (`patientPublicId`, e.g. `P-1001`).
- **Threat Boundary**: `patientPublicId` is **pseudonymous, not anonymous**.
- Because the same identifier appears on queue tickets and diagnostic receipts, an observer with read access to central collections or network traffic can link multiple hospital visits to the same pseudonymous entity over time. While the observer cannot read diagnoses or names from ciphertext, temporal visit patterns remain linkable.

### 3.2 Kiosk Key Generation as a Prototype Shortcut
- In this demonstration prototype, the `/kiosk` quick-registration allows on-the-spot generation of a patient keypair in the browser to facilitate demo onboarding.
- **Threat Boundary**: In a real production deployment, patient cryptographic keypairs must NEVER be generated on an untrusted public kiosk terminal. Production cards must be minted and initialized onto tamper-resistant secure-element hardware at an authenticated, physical hospital registration desk.

### 3.3 Prototype Diagnostic Order Plaintext Shortcut
- For this web demonstration, diagnostic order tickets dispatched from the doctor console to lab and radiology departments transmit the ordered test name in plaintext inside queue items to facilitate cross-role UI exploration.
- **Production Requirement**: A production implementation would encrypt all internal order payloads to the specific department or imaging center public key using ECDH-AES-GCM.

### 3.1 Loss of Both Card and Recovery Code
If a patient loses both their physical card (with its card secret) **AND** their printed 128-bit recovery code, their encrypted medical records are **mathematically unrecoverable**. Neither hospital administrators, cloud engineers, nor system operators can decrypt or restore the data. This intentional design upholds absolute patient privacy over administrative convenience.

### 3.2 Demo Keys vs Production HSM
In this hackathon prototype, hospital private signing keys are located in `src/config/DEMO_ONLY_hospital_keys.ts` and shipped in the client bundle strictly to facilitate interactive demo signing in the lab/radiology portals.
In production:
- Private signing keys reside strictly inside certified **Hardware Security Modules (HSMs)** or cloud KMS enclaves.
- Signing requests are initiated from authenticated hospital diagnostic equipment via server-side APIs.

### 3.3 Ephemeral In-Memory Plaintext Custody
- Plaintext decrypted records exist **only in active transient JavaScript memory** (React component state / closure ref) during a 10-minute active session.
- Decrypted data is **NEVER written to localStorage, IndexedDB, Firestore, service workers, or console logs**.
- Session state is unconditionally wiped upon manual re-lock, 10-minute timeout expiration, or route navigation.

---

## 4. Key Derivation Function (PBKDF2-SHA256) Calibration

To protect against offline PIN brute-forcing while ensuring prompt mobile unlocking, CareReceipt uses **PBKDF2 with HMAC-SHA256**.

### Benchmark Protocol & Hardware Calibration
A live device diagnostics benchmark tool is implemented in `/card` measuring PBKDF2 execution time:
- **50,000 iterations**: ~90 – 160 ms (desktop baseline)
- **100,000 iterations**: ~180 – 310 ms (desktop baseline)
- **150,000 iterations**: ~270 – 480 ms (desktop baseline)
- **300,000 iterations**: ~580 – 950 ms (desktop baseline)

**Current Default Iteration Count**: `150,000` iterations (**unverified estimate**; must be calibrated on a physical mid-range phone using the in-app `/card` benchmark tool before setting production parameters).
**Rationale**: In browser engines with hardware acceleration, 150,000 iterations is estimated to unlock in under ~1.5s while forcing an offline brute-force attacker through $1.5 \times 10^{11}$ SHA-256 iterations to test $10^6$ PINs.

---

## 5. Economic & Radiation Metrics (Assumptions)
All financial figures (e.g. ₹2,100 average redundant diagnostic test cost; ₹4,500 Brain MRI; ₹550 HbA1c) and radiation exposure figures (e.g. 48.5 mSv cumulative dosage saved) are **placeholders: assumptions for clinician and health economist to validate**.

---

## 6. Shamir 2-of-3 Secret Sharing for Emergency Break-Glass

For life-threatening emergency cases, an emergency subset (blood group, critical conditions, drug allergies) is encrypted with a dedicated emergency symmetric key. This key is split into 3 shares via Shamir's Secret Sharing Scheme:
1. **ER Attending Doctor Share**
2. **Chief Medical Officer (CMO) Share**
3. **Second Institutional Officer Share**

Any 2 of the 3 shares can reconstruct the emergency key; any 1 share yields zero information about the key.

### Audited Library Citation
CareReceipt uses the [`shamir-secret-sharing`](https://github.com/privy-io/shamir-secret-sharing) library (v0.0.4) by Privy:
- Zero-dependency TypeScript implementation of Shamir's Secret Sharing over $\text{GF}(2^8)$.
- Independently security audited by:
  - **Cure53**: [Cure53 Audit Report](https://cure53.de/audit-report_privy-sss-library.pdf)
  - **Zellic**: [Zellic Audit Report](https://github.com/Zellic/publications/blob/master/Privy_Shamir_Secret_Sharing_-_Zellic_Audit_Report.pdf)

> [!NOTE]
> **Audit Re-verification Notice**: While `shamir-secret-sharing` has been audited by Cure53 and Zellic, the reports should be re-verified and independently audited against the target deployment environment before any production clinical deployment.


---

## 7. Smart Queue Architecture & Demographic Metadata Threat Analysis

### Queue Data Model & Privacy Constraints
To uphold the zero-central-plaintext principle, queue documents stored in Firestore and local broadcast storage contain **strictly minimal scheduling metadata**:
- `id`: Opaque queue identifier (e.g. `Q-1700000000000-123`)
- `tokenNumber`: Sequential ticket identifier (e.g. `OPD-004`)
- `patientPublicId`: Opaque patient identifier (e.g. `P-1001`)
- `department`: Service department (`OPD`, `Lab`, `X-Ray`, etc.)
- `priorityFlag`: Boolean indicating eligibility for 1-in-10 priority interleaving
- `alertMode`: Alert modality preference (`'audio' | 'visual'`)
- `status`: Lifecycle state (`'waiting' | 'called' | 'in-progress' | 'completed' | 'cancelled'`)
- `createdAt`: ISO timestamp for FIFO ordering
- `attendantCoToken`: Optional paired ticket for accompanying caregiver (e.g. `OPD-004-A`)

> [!IMPORTANT]
> **Zero Clinical Vocabulary in Queue**:
> Queue documents never store patient names, ages, diagnoses, medical test types, or clinical disability descriptions.

### Threat Model: Limited Demographic Metadata Leakage
While the queue eliminates clinical diagnoses, honest threat modeling requires acknowledging that queue metadata carries two privacy-relevant demographic signals:
1. **Age / Mobility Disclosure (`priorityFlag`)**: An observer with read access to the queue store or broadcast channel can infer that the ticket bearer is either an elderly citizen (aged 60+) or relies on wheelchair/mobility support.
2. **Sensory Impairment Disclosure (`alertMode: 'visual'`)**: An observer can infer that the ticket holder is deaf, hard-of-hearing, or has sensory accessibility needs because their ticket requests visual-only alerting without audio dependency.

**Design Justification & Trade-Off**:
This minimal metadata leakage is an intentional, carefully considered engineering trade-off:
- The hospital kiosk and queue display must compute the 1-in-10 scheduling slot and trigger the appropriate accessible notification modality **before** the patient arrives at the consultation room and before they tap their card and enter their PIN.
- Requiring full card unlock at the self-service kiosk to compute queue position would violate the core security rule that patient keys and PINs are **never** entered into public kiosk terminals.

### 1-in-10 Priority Interleaving Algorithm
To prevent general queue starvation while upholding humanitarian priority for vulnerable populations:
1. Every 10th slot served (`(servedCount + 1) % 10 === 0`) is allocated to the longest-waiting priority patient (`priorityFlag: true`).
2. If no priority patient is waiting when a 10th slot arrives, the algorithm **does not starve or stall**: it gracefully falls back to normal FIFO.
3. On non-10th slots, standard FIFO ordering by `createdAt` applies.
4. Attendant co-tokens travel with the patient and are called together under the same token.

### 5-Tokens-Ahead Accessible Alerting
When a patient's token is calculated to be $\le 5$ slots ahead:
- **Visual Alert Mode (`alertMode: 'visual'`)**: Pulses an ultra high-contrast flashing banner with prominent yellow/black contrast on the kiosk and card screen. Zero audio dependency.
- **Audio Alert Mode (`alertMode: 'audio'`)**: Synthesizes a gentle two-tone chime via the in-browser Web Audio API (no external MP3/WAV requests) and invokes the device haptic vibration API.
- Alerts fire exactly once per patient per queue cycle to prevent repetitive notification spam.
