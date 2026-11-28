# CareReceipt: System Documentation & Submission Notes

This document consolidates system architecture considerations, threat models, facilities specifications, and implementation notes referenced during prototype evaluation.

---

## 1. Honest Threat Model & Key Custody

### 1.1 Dual-Secret Security Model
CareReceipt operates under a patient-custody cryptographic design where neither a PIN alone nor a card token alone can decrypt clinical health records:
- **PIN-Derived Key Wrapping**: The patient's ECDH private key is wrapped using a key derived from their 6-digit PIN and salt via PBKDF2 (100,000 iterations of SHA-256) / AES-KW (AES Key Wrap).
- **In-Memory Decryption Only**: When a clinician unlocks a session, decryption occurs entirely in-memory within the active web session. Plaintext records, impressions, and diagnoses are never written to disk, `localStorage`, or centralized databases.
- **Lost Card Recovery Mechanism**: Each patient is issued a high-entropy printed recovery code (e.g., `RECV-XXXX-XXXX-XXXX`). If a physical card is lost, the encrypted recovery blob allows re-keying to a new card.
- **Catastrophic Loss Boundary (Honest Threat Model)**: If a patient loses **both** their physical card and their printed one-time recovery code, the ciphertext is mathematically unrecoverable. No central administrator, hospital, or cloud server holds an escrow key or master backdoor. This is an intentional mathematical boundary to prevent centralized breach of longitudinal health records.

### 1.2 Break-Glass Emergency Access
- In acute unresponsive trauma where the patient cannot provide their PIN, CareReceipt supports an M-of-N multisig emergency override.
- A quorum of at least two certified institutional officers (e.g., ER Doctor and Chief Medical Officer) must digitally sign an emergency justification.
- Break-glass sessions are time-bounded (30 minutes) and permanently committed to a tamper-evident SHA-256 hash-chained audit log with automated caregiver notification.

---

## 2. Facilities & Accessibility Map Specifications

### 2.1 Single-Floor Hospital Layout
- The prototype models the ground floor pavilion of District Hospital Palakkad across 8 functional nodes (Kiosk/Entrance, Waiting Hall, Consultation Room 1, Consultation Room 2, Diagnostic Lab, Radiology, Outpatient Pharmacy, Platform Lift/Exit).
- **Split-Level Elevation**: A platform lift spans a vertical split-level transit ramp between the lower waiting hall and the elevated north consultation corridor.

### 2.2 Facilities Metric Validation Notes
- **Corridor Widths & Door Clearances**:
  - Main concourses are modeled at 180cm–220cm clear width (exceeding the standard ≥80cm wheelchair accessible threshold).
  - The internal adjoining passage between Consultation Rooms 1 & 2 is modeled with a 72cm narrow doorway, automatically marked as impassable for motorized or standard wheelchairs.
  - Staircase shortcut (6 steps) between Waiting Hall and Consultation Room 1 is flagged as non-step-free.
- **Facilities Team Validation**: Metric distances (meters) and door clearances (cm) are synthetic prototype models established for algorithmic validation of Dijkstra's constrained pathfinding engine. In hospital deployment, physical facilities teams validate architectural CAD blueprints to confirm exact transit times and ramp gradients.

---

## 3. Prototype Implementation & Security Bounds

### 3.1 Digital Signatures & Hospital Keys
- In production, each accredited hospital, diagnostic laboratory, and imaging centre possesses an HSM-backed (Hardware Security Module) ECDSA P-256 private key for signing clinical test receipts.
- In this demonstration prototype, test signing keys are pre-bundled in the client environment (`DEMO_ONLY_hospital_keys.ts`) to enable offline verification and demonstration in standalone browser instances.

### 3.2 Transport & Order Payloads
- In production, internal inter-departmental hospital orders are transmitted over TLS-encrypted mutual-auth HL7 FHIR channels.
- In this client prototype, diagnostic test orders and prescription items demonstrate the client-side state machine and offline duplicate detection engine.

---

## 4. Clinical Decision Support & Duplicate Prevention

### 4.1 Deterministic Clinical Recency Windows
The hero duplicate prevention engine evaluates orders against evidence-based clinical recency thresholds:
- **Brain MRI**: 90-day validity window for chronic complaints (prevents redundant ~₹7,500 tests).
- **High-Resolution Chest CT**: 60-day validity window (minimizes ionizing radiation dose; prevents redundant ~₹4,500 tests).
- **Chest X-Ray**: 14-day validity window for pre-op / routine checks.
- **HbA1c Glycemic Index**: 90-day biological red blood cell lifespan window.
- **Lipid Profile**: 60-day therapeutic equilibrium window.
- **Thyroid Panel (TSH/FT4)**: 60-day pituitary-thyroid axis equilibrium window.
- **Serum Creatinine & Electrolytes**: 14-day outpatient baseline window.

### 4.2 Clinical Override Autonomy
- The duplicate warning engine is advisory and non-blocking: a clinician with valid justification (e.g., acute clinical change, post-trauma progression, surgical pre-op) can override the warning with an audited clinical rationale.

### 4.3 AI Clinical Brief Architecture & Guardrails
- **Data Minimization Guard**: Minimized AI payloads contain zero patient names, zero hospital names, zero patient identifiers, and relative dates only (e.g. `~14d ago`).
- **Deterministic Derivation**: Summary findings, trend trajectories (slope and sustained drift), and drug conflict warnings are calculated deterministically by local client code. The AI model serves solely to phrase clinical summaries in natural language.
- **Human-in-the-Loop**: All AI-assisted suggestions remain assistive decision support; the attending clinician retains sole medical responsibility.

---

## 5. Kiosk Privacy & Demographic Inclusion

- **Public Screen Hygiene**: Self-service kiosks display zero patient names, zero personas, and zero health data before card verification.
- **Single-Token Privacy**: Check-in queues hold minimal metadata (Department, Token Number, Alert Modality, 1-in-10 Priority Flag). No personal identifiers or clinical labels are ever exposed on public waiting hall monitors.
- **Accessibility Inclusivity**: Voice guidance, ultra-high contrast modes, large typography, and visual flashing alerts for deaf patients operate entirely offline.
