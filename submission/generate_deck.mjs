import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import puppeteer from 'puppeteer-core';
import { execSync } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function getBase64Image(filePath) {
  const fullPath = path.resolve(__dirname, filePath);
  if (!fs.existsSync(fullPath)) {
    console.error(`File not found: ${fullPath}`);
    return '';
  }
  const ext = path.extname(fullPath).toLowerCase();
  const mime = ext === '.png' ? 'image/png' : 'image/jpeg';
  const data = fs.readFileSync(fullPath).toString('base64');
  return `data:${mime};base64,${data}`;
}

// Convert all assets to base64 so HTML is 100% self-contained and loads instantaneously in Chromium!
console.log('Encoding template backgrounds and assets to base64...');

const bgImages = {};
for (let i = 1; i <= 15; i++) {
  const num = String(i).padStart(2, '0');
  bgImages[i] = getBase64Image(`template_pages/page_${num}.png`);
}

const screenshots = {};
for (let i = 1; i <= 10; i++) {
  const num = String(i).padStart(2, '0');
  screenshots[i] = getBase64Image(`screenshots/${num}.jpg`);
}

const qrRepo = getBase64Image('qr_repo.png');
const qrLive = getBase64Image('qr_live.png');

console.log('Building HTML content for 15 slides...');

const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>MediVerse - CareReceipt BUILD 2036 Prototype Submission</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800;900&display=swap');

  @page {
    size: 1920px 1080px;
    margin: 0;
  }

  *, *::before, *::after {
    box-sizing: border-box;
  }

  body {
    margin: 0;
    padding: 0;
    background-color: #0b1120;
    font-family: 'Poppins', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
    color: #0f172a;
  }

  .slide {
    width: 1920px;
    height: 1080px;
    position: relative;
    page-break-after: always;
    break-after: page;
    background-size: 1920px 1080px;
    background-position: center;
    background-repeat: no-repeat;
    overflow: hidden;
  }

  /* Universal layout container for slides 2 to 14 */
  .slide-content {
    position: absolute;
    left: 80px;
    top: 220px;
    width: 1760px;
    height: 780px;
    display: flex;
    flex-direction: column;
  }

  /* Colors */
  :root {
    --primary-red: #E51A24;
    --dark-navy: #1B2A4A;
    --navy-slate: #0F172A;
    --border-gray: #CBD5E1;
    --card-bg: #FFFFFF;
  }

  /* Base typography classes matching strict size rules */
  .title-lg { font-size: 40px; font-weight: 800; color: #1B2A4A; line-height: 1.2; }
  .title-md { font-size: 32px; font-weight: 700; color: #1B2A4A; line-height: 1.25; }
  .title-sm { font-size: 26px; font-weight: 700; color: #1B2A4A; }
  .body-text { font-size: 28px; line-height: 1.45; color: #1E293B; }
  .body-sm { font-size: 24px; line-height: 1.4; color: #334155; }
  .caption-text { font-size: 22px; line-height: 1.35; color: #475569; }
  .footnote-text { font-size: 18px; line-height: 1.4; color: #64748B; }

  /* Card and Badge utility styles */
  .card {
    background: #FFFFFF;
    border: 1.5px solid #E2E8F0;
    border-radius: 18px;
    box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.05);
  }

  .badge-red {
    display: inline-block;
    background: #FFF1F2;
    color: #E51A24;
    border: 1.5px solid #FECDD3;
    padding: 6px 16px;
    border-radius: 9999px;
    font-size: 20px;
    font-weight: 700;
    letter-spacing: 0.5px;
  }

  .badge-navy {
    display: inline-block;
    background: #EFF6FF;
    color: #1E40AF;
    border: 1.5px solid #BFDBFE;
    padding: 6px 16px;
    border-radius: 9999px;
    font-size: 20px;
    font-weight: 700;
  }
</style>
</head>
<body>

<!-- SLIDE 1: TITLE & TEAM -->
<div class="slide" id="slide-1" style="background-image: url('${bgImages[1]}');">
  <div style="position: absolute; left: 100px; top: 690px; width: 1720px; display: flex; flex-direction: column; gap: 24px;">
    <!-- Team Name Row -->
    <div style="display: flex; align-items: baseline; gap: 20px;">
      <span style="font-size: 34px; font-weight: 800; color: #1B2A4A;">Team Name:</span>
      <span style="font-size: 38px; font-weight: 900; color: #E51A24; letter-spacing: 0.5px;">MediVerse</span>
      <span style="font-size: 30px; font-weight: 700; color: #334155; margin-left: 20px;">Product: <strong style="color: #1B2A4A;">CareReceipt</strong></span>
      <span class="badge-navy" style="font-size: 22px; padding: 6px 18px; margin-left: auto;">BUILD 2036 Prototype</span>
    </div>

    <!-- Team Leader Row -->
    <div style="display: flex; align-items: baseline; gap: 20px;">
      <span style="font-size: 32px; font-weight: 800; color: #1B2A4A;">Team Leader:</span>
      <span style="font-size: 32px; font-weight: 800; color: #0F172A;">Sreeparvathy N</span>
      <span style="font-size: 26px; font-weight: 500; color: #475569; margin-left: 30px;">
        Team members: <strong style="color: #1E293B;">Alan K Albin, Sneha Maria Joseph</strong>
      </span>
    </div>

    <!-- Problem Statement Block -->
    <div style="margin-top: 6px; padding: 22px 28px; background: rgba(248, 250, 252, 0.95); border-left: 6px solid #E51A24; border-radius: 12px; border: 1.5px solid #E2E8F0; border-left-width: 6px;">
      <div style="font-size: 24px; font-weight: 800; text-transform: uppercase; color: #E51A24; letter-spacing: 1px; margin-bottom: 8px;">Problem Statement</div>
      <p style="font-size: 28px; line-height: 1.42; color: #0F172A; margin: 0; font-weight: 500;">
        "Patient records are scattered across hospitals, so tests get repeated. The people who need care most, such as seniors, people with disabilities, and patients without smartphones, face the hardest queues, language barriers, and navigation, with no safe way to carry their own health history."
      </p>
    </div>
  </div>
</div>

<!-- SLIDE 2: BRIEF ABOUT THE PROTOTYPE -->
<div class="slide" id="slide-2" style="background-image: url('${bgImages[2]}');">
  <div class="slide-content" style="gap: 20px;">
    <!-- Top One-Line Summary Card -->
    <div class="card" style="padding: 22px 32px; background: linear-gradient(135deg, #FFF1F2 0%, #FFFFFF 100%); border-left: 8px solid #E51A24;">
      <p style="font-size: 30px; font-weight: 700; line-height: 1.35; color: #1B2A4A; margin: 0;">
        "CareReceipt is a card-first hospital system. Verified test receipts travel with the patient, the doctor sees them before ordering, and every step works for seniors and people with disabilities."
      </p>
    </div>

    <!-- Imagined Scenario Header -->
    <div style="display: flex; align-items: center; justify-content: space-between; margin-top: 4px;">
      <div style="display: flex; align-items: center; gap: 16px;">
        <span class="badge-red" style="font-size: 22px;">An imagined scenario</span>
        <span style="font-size: 26px; font-weight: 600; color: #334155;">
          <strong>Ramesh Kumar</strong>, 67, retired farmer with diabetes, walks with a stick, reads only Hindi.
        </span>
      </div>
      <span class="footnote-text" style="color: #64748B;">Six weeks ago scanned brain; new hospital doctor has no prior record.</span>
    </div>

    <!-- 5-Step Illustrated Scenario Flow -->
    <div style="display: grid; grid-template-columns: repeat(5, 1fr); gap: 18px; margin-top: 6px; flex: 1;">
      <!-- Step 1 -->
      <div class="card" style="padding: 22px 20px; display: flex; flex-direction: column; justify-content: space-between; border-top: 5px solid #3B82F6;">
        <div>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
            <span style="font-size: 20px; font-weight: 800; color: #2563EB;">STEP 01</span>
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#2563EB" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 7h10M7 12h10M7 17h10"/></svg>
          </div>
          <h4 style="font-size: 24px; font-weight: 800; color: #1B2A4A; margin: 0 0 10px 0;">Hindi Kiosk</h4>
          <p class="caption-text" style="margin: 0; color: #334155;">
            Taps health card at self-service kiosk with large touch symbols in Hindi.
          </p>
        </div>
        <div style="background: #EFF6FF; padding: 10px; border-radius: 8px; font-size: 20px; font-weight: 600; color: #1E40AF;">
          No smartphone required
        </div>
      </div>

      <!-- Step 2 -->
      <div class="card" style="padding: 22px 20px; display: flex; flex-direction: column; justify-content: space-between; border-top: 5px solid #10B981;">
        <div>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
            <span style="font-size: 20px; font-weight: 800; color: #059669;">STEP 02</span>
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          </div>
          <h4 style="font-size: 24px; font-weight: 800; color: #1B2A4A; margin: 0 0 10px 0;">Priority Token</h4>
          <p class="caption-text" style="margin: 0; color: #334155;">
            Gets 1-in-10 priority token. Daughter receives linked co-token to stay together.
          </p>
        </div>
        <div style="background: #ECFDF5; padding: 10px; border-radius: 8px; font-size: 20px; font-weight: 600; color: #065F46;">
          Companion pairing
        </div>
      </div>

      <!-- Step 3 -->
      <div class="card" style="padding: 22px 20px; display: flex; flex-direction: column; justify-content: space-between; border-top: 5px solid #F59E0B;">
        <div>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
            <span style="font-size: 20px; font-weight: 800; color: #D97706;">STEP 03</span>
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#D97706" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="m4.93 4.93 4.24 4.24"/><path d="m14.83 9.17 4.24-4.24"/><path d="m14.83 14.83 4.24 4.24"/><path d="m9.17 14.83-4.24 4.24"/></svg>
          </div>
          <h4 style="font-size: 24px; font-weight: 800; color: #1B2A4A; margin: 0 0 10px 0;">Step-Free Map</h4>
          <p class="caption-text" style="margin: 0; color: #334155;">
            Floor map guides cane walking via platform lift, avoiding split-level staircases.
          </p>
        </div>
        <div style="background: #FFFBEB; padding: 10px; border-radius: 8px; font-size: 20px; font-weight: 600; color: #92400E;">
          Barrier-free routing
        </div>
      </div>

      <!-- Step 4 -->
      <div class="card" style="padding: 22px 20px; display: flex; flex-direction: column; justify-content: space-between; border-top: 5px solid #E51A24;">
        <div>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
            <span style="font-size: 20px; font-weight: 800; color: #DC2626;">STEP 04</span>
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#DC2626" stroke-width="2"><path d="M12 9v4"/><path d="M12 17h.01"/><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/></svg>
          </div>
          <h4 style="font-size: 24px; font-weight: 800; color: #1B2A4A; margin: 0 0 10px 0;">Duplicate Warn</h4>
          <p class="caption-text" style="margin: 0; color: #334155;">
            Doctor sees earlier Brain MRI from prior hospital and date. Warned before ordering.
          </p>
        </div>
        <div style="background: #FEF2F2; padding: 10px; border-radius: 8px; font-size: 20px; font-weight: 600; color: #991B1B;">
          Decision support only
        </div>
      </div>

      <!-- Step 5 -->
      <div class="card" style="padding: 22px 20px; display: flex; flex-direction: column; justify-content: space-between; border-top: 5px solid #8B5CF6;">
        <div>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
            <span style="font-size: 20px; font-weight: 800; color: #7C3AED;">STEP 05</span>
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
          </div>
          <h4 style="font-size: 24px; font-weight: 800; color: #1B2A4A; margin: 0 0 10px 0;">PIN & WhatsApp</h4>
          <p class="caption-text" style="margin: 0; color: #334155;">
            Records open with PIN only. Hindi prescription & schedule delivered on WhatsApp.
          </p>
        </div>
        <div style="background: #F5F3FF; padding: 10px; border-radius: 8px; font-size: 20px; font-weight: 600; color: #5B21B6;">
          Patient data custody
        </div>
      </div>
    </div>
  </div>
</div>

<!-- SLIDE 3: OPPORTUNITY -->
<div class="slide" id="slide-3" style="background-image: url('${bgImages[3]}');">
  <div class="slide-content" style="gap: 18px;">
    <!-- 3 Columns Layout -->
    <div style="display: grid; grid-template-columns: 860px 420px 440px; gap: 20px; flex: 1;">
      <!-- Column 1: How Different Is It? -->
      <div class="card" style="padding: 24px; display: flex; flex-direction: column;">
        <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 16px;">
          <span class="badge-red" style="font-size: 20px;">DIFFERENTIATION</span>
          <h3 class="title-sm" style="margin: 0;">How Is It Different from Existing Ideas?</h3>
        </div>

        <table style="width: 100%; border-collapse: collapse; font-size: 22px;">
          <thead>
            <tr style="background: #F1F5F9; border-bottom: 2px solid #CBD5E1;">
              <th style="padding: 12px 14px; text-align: left; font-weight: 800; color: #1B2A4A; width: 28%;">Dimension</th>
              <th style="padding: 12px 14px; text-align: left; font-weight: 800; color: #64748B; width: 34%;">ABDM / ABHA App</th>
              <th style="padding: 12px 14px; text-align: left; font-weight: 800; color: #E51A24; width: 38%;">MediVerse CareReceipt</th>
            </tr>
          </thead>
          <tbody>
            <tr style="border-bottom: 1px solid #E2E8F0;">
              <td style="padding: 12px 14px; font-weight: 700; color: #1E293B;">Smartphone / App</td>
              <td style="padding: 12px 14px; color: #475569;">Mandatory smartphone & app</td>
              <td style="padding: 12px 14px; font-weight: 700; color: #0F172A; background: #FFF1F2;">Card works without a phone</td>
            </tr>
            <tr style="border-bottom: 1px solid #E2E8F0;">
              <td style="padding: 12px 14px; font-weight: 700; color: #1E293B;">Cross-Hospital Flow</td>
              <td style="padding: 12px 14px; color: #475569;">Consent-based network retrieval</td>
              <td style="padding: 12px 14px; font-weight: 700; color: #0F172A; background: #FFF1F2;">Signed receipts travel on card</td>
            </tr>
            <tr style="border-bottom: 1px solid #E2E8F0;">
              <td style="padding: 12px 14px; font-weight: 700; color: #1E293B;">Order-Time Warning</td>
              <td style="padding: 12px 14px; color: #475569;">Depends on record retrieval</td>
              <td style="padding: 12px 14px; font-weight: 700; color: #0F172A; background: #FFF1F2;">Built into the doctor console</td>
            </tr>
            <tr>
              <td style="padding: 12px 14px; font-weight: 700; color: #1E293B;">Built-In Accessibility</td>
              <td style="padding: 12px 14px; color: #475569;">App-based mobile interface</td>
              <td style="padding: 12px 14px; font-weight: 700; color: #0F172A; background: #FFF1F2;">Kiosk symbols, map, priority</td>
            </tr>
          </tbody>
        </table>

        <div style="margin-top: auto; padding-top: 14px; border-top: 1.5px dashed #CBD5E1; font-size: 22px; font-weight: 700; color: #1E40AF;">
          "MediVerse complements ABDM; ABHA linking is on our roadmap."
        </div>
      </div>

      <!-- Column 2: How It Solves the Problem -->
      <div class="card" style="padding: 24px; display: flex; flex-direction: column;">
        <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 16px;">
          <span class="badge-navy" style="font-size: 20px;">SOLUTION FIT</span>
          <h3 class="title-sm" style="margin: 0;">How It Solves the Problem</h3>
        </div>

        <div style="display: flex; flex-direction: column; gap: 16px; margin-top: 8px;">
          <div style="background: #F8FAFC; border-left: 4px solid #E51A24; padding: 14px; border-radius: 8px;">
            <div style="font-weight: 700; font-size: 22px; color: #1B2A4A; margin-bottom: 4px;">1. Stops Redundant Scans</div>
            <div class="caption-text">Hospital-signed test receipts travel on physical cards, warning doctors before repeat orders.</div>
          </div>

          <div style="background: #F8FAFC; border-left: 4px solid #2563EB; padding: 14px; border-radius: 8px;">
            <div style="font-weight: 700; font-size: 22px; color: #1B2A4A; margin-bottom: 4px;">2. Empowers Excluded Patients</div>
            <div class="caption-text">Multilingual symbol kiosks and 1-in-10 priority queues bridge digital and mobility divides.</div>
          </div>

          <div style="background: #F8FAFC; border-left: 4px solid #059669; padding: 14px; border-radius: 8px;">
            <div style="font-weight: 700; font-size: 22px; color: #1B2A4A; margin-bottom: 4px;">3. Protects Patient Privacy</div>
            <div class="caption-text">Patient PIN custody ensures health records decrypt only in doctor's temporary session.</div>
          </div>
        </div>
      </div>

      <!-- Column 3: USP -->
      <div class="card" style="padding: 24px; background: linear-gradient(145deg, #1B2A4A 0%, #0F172A 100%); color: white; display: flex; flex-direction: column; justify-content: space-between; border: 2px solid #E51A24;">
        <div>
          <span style="display: inline-block; background: #E51A24; color: white; padding: 4px 14px; border-radius: 9999px; font-size: 18px; font-weight: 800; letter-spacing: 1px;">
            PROPOSED USP
          </span>
          <div style="font-size: 34px; font-weight: 800; line-height: 1.35; margin-top: 24px; color: #FFFFFF;">
            "Works without a smartphone.<br><br>Verified history travels with the patient.<br><br>Accessibility built in."
          </div>
        </div>

        <div style="background: rgba(255,255,255,0.1); padding: 16px; border-radius: 12px; font-size: 20px; line-height: 1.4; color: #E2E8F0;">
          Offline verifiable cryptographic receipts &bull; Zero digital barrier &bull; Linked caregiver accompaniment
        </div>
      </div>
    </div>

    <!-- Footnote Sources -->
    <div class="footnote-text" style="padding-top: 8px; border-top: 1px solid #E2E8F0;">
      Context sources: ABDM Scan and Share manual (abdm.gov.in); HMPI report "From Infrastructure to Impact" (hmpi.org, July 2026); BMC Health Services Research article on ABHA adoption (link.springer.com/article/10.1186/s12913-026-14314-7); Cureus study on ABHA barriers in Jharkhand (ncbi.nlm.nih.gov/pmc/articles/PMC13738156).
    </div>
  </div>
</div>

<!-- SLIDE 4: FEATURES -->
<div class="slide" id="slide-4" style="background-image: url('${bgImages[4]}');">
  <div class="slide-content" style="gap: 16px;">
    <!-- 2-Column Grid Problem -> Feature -->
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; flex: 1;">
      <!-- Left Column (5 Features) -->
      <div style="display: flex; flex-direction: column; gap: 14px;">
        <!-- Feature 1 -->
        <div class="card" style="padding: 16px 20px; display: flex; align-items: center; gap: 16px;">
          <div style="width: 54px; height: 54px; border-radius: 12px; background: #EFF6FF; display: flex; align-items: center; justify-content: center; shrink: 0;">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#2563EB" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="m9 15 2 2 4-4"/></svg>
          </div>
          <div>
            <div style="font-size: 20px; font-weight: 600; color: #E51A24;">Doctors cannot see earlier tests</div>
            <div style="font-size: 24px; font-weight: 800; color: #1B2A4A;">Hospital-signed receipts on health card</div>
          </div>
        </div>

        <!-- Feature 2 -->
        <div class="card" style="padding: 16px 20px; display: flex; align-items: center; gap: 16px;">
          <div style="width: 54px; height: 54px; border-radius: 12px; background: #FEF2F2; display: flex; align-items: center; justify-content: center; shrink: 0;">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#DC2626" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          </div>
          <div>
            <div style="font-size: 20px; font-weight: 600; color: #E51A24;">Tests repeated unnecessarily</div>
            <div style="font-size: 24px; font-weight: 800; color: #1B2A4A;">Duplicate warning (never blocks)</div>
          </div>
        </div>

        <!-- Feature 3 -->
        <div class="card" style="padding: 16px 20px; display: flex; align-items: center; gap: 16px;">
          <div style="width: 54px; height: 54px; border-radius: 12px; background: #F0FDF4; display: flex; align-items: center; justify-content: center; shrink: 0;">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#16A34A" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
          </div>
          <div>
            <div style="font-size: 20px; font-weight: 600; color: #E51A24;">Cannot read English signs</div>
            <div style="font-size: 24px; font-weight: 800; color: #1B2A4A;">Multilingual symbol kiosk (EN, HI, ML)</div>
          </div>
        </div>

        <!-- Feature 4 -->
        <div class="card" style="padding: 16px 20px; display: flex; align-items: center; gap: 16px;">
          <div style="width: 54px; height: 54px; border-radius: 12px; background: #FFFBEB; display: flex; align-items: center; justify-content: center; shrink: 0;">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#D97706" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          </div>
          <div>
            <div style="font-size: 20px; font-weight: 600; color: #E51A24;">Long, exhausting, unclear queues</div>
            <div style="font-size: 24px; font-weight: 800; color: #1B2A4A;">Smart 1-in-10 priority queue & alerts</div>
          </div>
        </div>

        <!-- Feature 5 -->
        <div class="card" style="padding: 16px 20px; display: flex; align-items: center; gap: 16px;">
          <div style="width: 54px; height: 54px; border-radius: 12px; background: #FDF2F8; display: flex; align-items: center; justify-content: center; shrink: 0;">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#DB2777" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          </div>
          <div>
            <div style="font-size: 20px; font-weight: 600; color: #E51A24;">Caregiver separated from patient</div>
            <div style="font-size: 24px; font-weight: 800; color: #1B2A4A;">Linked attendant companion tokens</div>
          </div>
        </div>
      </div>

      <!-- Right Column (5 Features) -->
      <div style="display: flex; flex-direction: column; gap: 14px;">
        <!-- Feature 6 -->
        <div class="card" style="padding: 16px 20px; display: flex; align-items: center; gap: 16px;">
          <div style="width: 54px; height: 54px; border-radius: 12px; background: #F5F3FF; display: flex; align-items: center; justify-content: center; shrink: 0;">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
          </div>
          <div>
            <div style="font-size: 20px; font-weight: 600; color: #E51A24;">Different individual care needs</div>
            <div style="font-size: 24px; font-weight: 800; color: #1B2A4A;">Profile-driven accessibility (vision/hearing/mobility)</div>
          </div>
        </div>

        <!-- Feature 7 -->
        <div class="card" style="padding: 16px 20px; display: flex; align-items: center; gap: 16px;">
          <div style="width: 54px; height: 54px; border-radius: 12px; background: #ECFEFF; display: flex; align-items: center; justify-content: center; shrink: 0;">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#0891B2" stroke-width="2"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/></svg>
          </div>
          <div>
            <div style="font-size: 20px; font-weight: 600; color: #E51A24;">Wheelchair barriers and stairs</div>
            <div style="font-size: 24px; font-weight: 800; color: #1B2A4A;">Step-free hospital indoor navigation map</div>
          </div>
        </div>

        <!-- Feature 8 -->
        <div class="card" style="padding: 16px 20px; display: flex; align-items: center; gap: 16px;">
          <div style="width: 54px; height: 54px; border-radius: 12px; background: #F8FAFC; display: flex; align-items: center; justify-content: center; shrink: 0;">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#475569" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
          </div>
          <div>
            <div style="font-size: 20px; font-weight: 600; color: #E51A24;">Central database privacy risks</div>
            <div style="font-size: 24px; font-weight: 800; color: #1B2A4A;">Encrypted card, PIN, and doctor handshake</div>
          </div>
        </div>

        <!-- Feature 9 -->
        <div class="card" style="padding: 16px 20px; display: flex; align-items: center; gap: 16px;">
          <div style="width: 54px; height: 54px; border-radius: 12px; background: #FEF3C7; display: flex; align-items: center; justify-content: center; shrink: 0;">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#B45309" stroke-width="2"><path d="M21 2l-2 2m-6 6l-3-3L2 15l4 4 8-8m-2-2l2-2m4 4l2-2"/></svg>
          </div>
          <div>
            <div style="font-size: 20px; font-weight: 600; color: #E51A24;">Lost card anxiety</div>
            <div style="font-size: 24px; font-weight: 800; color: #1B2A4A;">Printed high-entropy recovery code</div>
          </div>
        </div>

        <!-- Feature 10 -->
        <div class="card" style="padding: 16px 20px; display: flex; align-items: center; gap: 16px;">
          <div style="width: 54px; height: 54px; border-radius: 12px; background: #F0FDF4; display: flex; align-items: center; justify-content: center; shrink: 0;">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#15803D" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
          </div>
          <div>
            <div style="font-size: 20px; font-weight: 600; color: #E51A24;">Patients cannot follow paper notes</div>
            <div style="font-size: 24px; font-weight: 800; color: #1B2A4A;">Doctor-approved summary & WhatsApp schedule</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>

<!-- SLIDE 5: PROCESS FLOW + USE CASE -->
<div class="slide" id="slide-5" style="background-image: url('${bgImages[5]}');">
  <div class="slide-content" style="gap: 20px;">
    <!-- Top Flowchart Section -->
    <div class="card" style="padding: 24px; display: flex; flex-direction: column;">
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px;">
        <span class="badge-red" style="font-size: 20px;">END-TO-END FLOW</span>
        <span class="body-sm" style="font-weight: 700; color: #1B2A4A;">Card-First Hospital Care Delivery Journey</span>
        <span class="footnote-text">Deterministic state progression across departments</span>
      </div>

      <!-- Flowchart SVG / Flex Nodes -->
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
        <!-- Node 1 -->
        <div style="flex: 1; background: #F8FAFC; border: 2px solid #3B82F6; border-radius: 12px; padding: 14px 10px; text-align: center;">
          <div style="font-size: 16px; font-weight: 800; color: #2563EB;">1. INTAKE</div>
          <div style="font-size: 20px; font-weight: 800; color: #1B2A4A; margin: 4px 0;">Card / QR</div>
          <div style="font-size: 17px; color: #475569;">Kiosk language & accessibility profile</div>
        </div>

        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" stroke-width="3"><polyline points="9 18 15 12 9 6"/></svg>

        <!-- Node 2 -->
        <div style="flex: 1; background: #F8FAFC; border: 2px solid #10B981; border-radius: 12px; padding: 14px 10px; text-align: center;">
          <div style="font-size: 16px; font-weight: 800; color: #059669;">2. QUEUE</div>
          <div style="font-size: 20px; font-weight: 800; color: #1B2A4A; margin: 4px 0;">Queue Token</div>
          <div style="font-size: 17px; color: #475569;">1-in-10 priority & attendant co-token</div>
        </div>

        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" stroke-width="3"><polyline points="9 18 15 12 9 6"/></svg>

        <!-- Node 3 -->
        <div style="flex: 1; background: #F8FAFC; border: 2px solid #8B5CF6; border-radius: 12px; padding: 14px 10px; text-align: center;">
          <div style="font-size: 16px; font-weight: 800; color: #7C3AED;">3. HANDSHAKE</div>
          <div style="font-size: 20px; font-weight: 800; color: #1B2A4A; margin: 4px 0;">Doctor Console</div>
          <div style="font-size: 17px; color: #475569;">PIN unlock or ECDH phone pairing</div>
        </div>

        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" stroke-width="3"><polyline points="9 18 15 12 9 6"/></svg>

        <!-- Node 4 -->
        <div style="flex: 1; background: #FFF1F2; border: 2px solid #E51A24; border-radius: 12px; padding: 14px 10px; text-align: center;">
          <div style="font-size: 16px; font-weight: 800; color: #DC2626;">4. HERO MOMENT</div>
          <div style="font-size: 20px; font-weight: 800; color: #991B1B; margin: 4px 0;">Duplicate Check</div>
          <div style="font-size: 17px; color: #7F1D1D;">Offline prior result warning (never blocks)</div>
        </div>

        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" stroke-width="3"><polyline points="9 18 15 12 9 6"/></svg>

        <!-- Node 5 -->
        <div style="flex: 1; background: #F8FAFC; border: 2px solid #06B6D4; border-radius: 12px; padding: 14px 10px; text-align: center;">
          <div style="font-size: 16px; font-weight: 800; color: #0891B2;">5. ISSUANCE</div>
          <div style="font-size: 20px; font-weight: 800; color: #1B2A4A; margin: 4px 0;">Lab / Radiology</div>
          <div style="font-size: 17px; color: #475569;">Digitally signed receipt saved to card</div>
        </div>

        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" stroke-width="3"><polyline points="9 18 15 12 9 6"/></svg>

        <!-- Node 6 -->
        <div style="flex: 1; background: #F8FAFC; border: 2px solid #F59E0B; border-radius: 12px; padding: 14px 10px; text-align: center;">
          <div style="font-size: 16px; font-weight: 800; color: #D97706;">6. DISCHARGE</div>
          <div style="font-size: 20px; font-weight: 800; color: #1B2A4A; margin: 4px 0;">Pharmacy & WA</div>
          <div style="font-size: 17px; color: #475569;">Pictorial schedule & patient summary</div>
        </div>
      </div>
    </div>

    <!-- Bottom Stakeholder Use-Case Panel -->
    <div class="card" style="padding: 24px; flex: 1; display: flex; flex-direction: column;">
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px;">
        <span class="badge-navy" style="font-size: 20px;">STAKEHOLDER ACTORS</span>
        <h3 class="title-sm" style="margin: 0;">Multi-Role Operational Responsibilities</h3>
      </div>

      <div style="display: grid; grid-template-columns: repeat(5, 1fr); gap: 16px; flex: 1;">
        <!-- Actor 1 -->
        <div style="background: #F8FAFC; border: 1.5px solid #E2E8F0; border-radius: 12px; padding: 14px;">
          <div style="font-size: 22px; font-weight: 800; color: #1B2A4A; margin-bottom: 6px;">Patient & Carer</div>
          <ul style="margin: 0; padding-left: 20px; font-size: 19px; color: #334155; line-height: 1.4;">
            <li>Taps physical card or QR</li>
            <li>Selects language & needs</li>
            <li>Receives linked tokens</li>
          </ul>
        </div>

        <!-- Actor 2 -->
        <div style="background: #F8FAFC; border: 1.5px solid #E2E8F0; border-radius: 12px; padding: 14px;">
          <div style="font-size: 22px; font-weight: 800; color: #1B2A4A; margin-bottom: 6px;">Doctor</div>
          <ul style="margin: 0; padding-left: 20px; font-size: 19px; color: #334155; line-height: 1.4;">
            <li>Verifies prior tests offline</li>
            <li>Receives duplicate warning</li>
            <li>Retains full ordering autonomy</li>
          </ul>
        </div>

        <!-- Actor 3 -->
        <div style="background: #F8FAFC; border: 1.5px solid #E2E8F0; border-radius: 12px; padding: 14px;">
          <div style="font-size: 22px; font-weight: 800; color: #1B2A4A; margin-bottom: 6px;">Lab / Radiology</div>
          <ul style="margin: 0; padding-left: 20px; font-size: 19px; color: #334155; line-height: 1.4;">
            <li>Enters assay & impressions</li>
            <li>Signs receipt with HSM key</li>
            <li>Encrypts record to patient key</li>
          </ul>
        </div>

        <!-- Actor 4 -->
        <div style="background: #F8FAFC; border: 1.5px solid #E2E8F0; border-radius: 12px; padding: 14px;">
          <div style="font-size: 22px; font-weight: 800; color: #1B2A4A; margin-bottom: 6px;">Pharmacist</div>
          <ul style="margin: 0; padding-left: 20px; font-size: 19px; color: #334155; line-height: 1.4;">
            <li>Checks medication conflicts</li>
            <li>Dispenses prescribed drugs</li>
            <li>Dispatches pictorial schedule</li>
          </ul>
        </div>

        <!-- Actor 5 -->
        <div style="background: #F8FAFC; border: 1.5px solid #E2E8F0; border-radius: 12px; padding: 14px;">
          <div style="font-size: 22px; font-weight: 800; color: #1B2A4A; margin-bottom: 6px;">Hospital Admin</div>
          <ul style="margin: 0; padding-left: 20px; font-size: 19px; color: #334155; line-height: 1.4;">
            <li>Monitors OPD queue load</li>
            <li>Audits emergency override</li>
            <li>Verifies cryptographic logs</li>
          </ul>
        </div>
      </div>
    </div>
  </div>
</div>

<!-- SLIDE 6: WIREFRAMES (OPTIONAL SLIDE) -->
<div class="slide" id="slide-6" style="background-image: url('${bgImages[6]}');">
  <div class="slide-content" style="gap: 16px;">
    <!-- Intro subtitle -->
    <div style="font-size: 24px; font-weight: 600; color: #475569; margin-bottom: 4px;">
      Low-Fidelity Vector Architectural Wireframes: Accessible Touchpoints & Decision Terminals
    </div>

    <!-- 3 Low-Fidelity Vector Wireframes -->
    <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; flex: 1;">
      <!-- Wireframe 1: Kiosk -->
      <div class="card" style="padding: 20px; background: #F8FAFC; border: 2px dashed #94A3B8; display: flex; flex-direction: column;">
        <div style="font-size: 22px; font-weight: 800; color: #1B2A4A; margin-bottom: 12px; text-align: center; border-bottom: 2px solid #E2E8F0; padding-bottom: 8px;">
          Kiosk Terminal Wireframe
        </div>
        <!-- Wireframe layout mockup -->
        <div style="border: 2px solid #CBD5E1; border-radius: 12px; background: #FFFFFF; padding: 14px; flex: 1; display: flex; flex-direction: column; gap: 10px;">
          <div style="height: 32px; background: #E2E8F0; border-radius: 6px; display: flex; align-items: center; padding: 0 10px; justify-content: space-between;">
            <div style="width: 80px; height: 14px; background: #94A3B8; border-radius: 4px;"></div>
            <div style="display: flex; gap: 6px;">
              <div style="width: 24px; height: 14px; background: #CBD5E1; border-radius: 3px;"></div>
              <div style="width: 24px; height: 14px; background: #CBD5E1; border-radius: 3px;"></div>
            </div>
          </div>
          <!-- 6 big symbol buttons grid -->
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; flex: 1;">
            <div style="border: 1.5px solid #CBD5E1; border-radius: 8px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; background: #F1F5F9;">
              <div style="width: 28px; height: 28px; border-radius: 6px; background: #94A3B8;"></div>
              <div style="width: 60px; height: 10px; background: #94A3B8; border-radius: 3px;"></div>
            </div>
            <div style="border: 1.5px solid #CBD5E1; border-radius: 8px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; background: #F1F5F9;">
              <div style="width: 28px; height: 28px; border-radius: 6px; background: #94A3B8;"></div>
              <div style="width: 60px; height: 10px; background: #94A3B8; border-radius: 3px;"></div>
            </div>
            <div style="border: 1.5px solid #CBD5E1; border-radius: 8px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; background: #F1F5F9;">
              <div style="width: 28px; height: 28px; border-radius: 6px; background: #94A3B8;"></div>
              <div style="width: 60px; height: 10px; background: #94A3B8; border-radius: 3px;"></div>
            </div>
            <div style="border: 1.5px solid #CBD5E1; border-radius: 8px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; background: #F1F5F9;">
              <div style="width: 28px; height: 28px; border-radius: 6px; background: #94A3B8;"></div>
              <div style="width: 60px; height: 10px; background: #94A3B8; border-radius: 3px;"></div>
            </div>
          </div>
          <!-- Card tap sensor wireframe -->
          <div style="height: 48px; border: 2px dashed #94A3B8; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 16px; font-weight: 700; color: #64748B;">
            [ Tap Card / Scan QR Slot ]
          </div>
        </div>
      </div>

      <!-- Wireframe 2: Doctor Console -->
      <div class="card" style="padding: 20px; background: #F8FAFC; border: 2px dashed #94A3B8; display: flex; flex-direction: column;">
        <div style="font-size: 22px; font-weight: 800; color: #1B2A4A; margin-bottom: 12px; text-align: center; border-bottom: 2px solid #E2E8F0; padding-bottom: 8px;">
          Doctor Console Wireframe
        </div>
        <!-- Wireframe layout mockup -->
        <div style="border: 2px solid #CBD5E1; border-radius: 12px; background: #FFFFFF; padding: 14px; flex: 1; display: flex; gap: 12px;">
          <!-- Left Queue Sidebar -->
          <div style="width: 32%; border-right: 1.5px solid #E2E8F0; padding-right: 10px; display: flex; flex-direction: column; gap: 8px;">
            <div style="height: 20px; background: #CBD5E1; border-radius: 4px;"></div>
            <div style="height: 36px; background: #F1F5F9; border-radius: 6px; border: 1px solid #CBD5E1;"></div>
            <div style="height: 36px; background: #FFF1F2; border-radius: 6px; border: 1.5px solid #FECDD3;"></div>
            <div style="height: 36px; background: #F1F5F9; border-radius: 6px; border: 1px solid #CBD5E1;"></div>
          </div>
          <!-- Main workspace -->
          <div style="flex: 1; display: flex; flex-direction: column; gap: 8px;">
            <!-- Patient header wireframe -->
            <div style="height: 30px; background: #E2E8F0; border-radius: 6px;"></div>
            <!-- Duplicate alert warning banner wireframe -->
            <div style="height: 44px; background: #FEF3C7; border: 1.5px solid #FCD34D; border-radius: 6px; display: flex; align-items: center; padding: 0 10px; font-size: 15px; font-weight: 700; color: #92400E;">
              ⚠️ Possible Duplicate: Brain MRI 24d ago
            </div>
            <!-- Trend graph mock -->
            <div style="flex: 1; border: 1.5px solid #E2E8F0; border-radius: 6px; padding: 8px; display: flex; flex-direction: column; justify-content: flex-end;">
              <svg width="100%" height="80" viewBox="0 0 200 80">
                <line x1="10" y1="70" x2="190" y2="70" stroke="#CBD5E1" stroke-width="2"/>
                <polyline points="20,60 70,55 120,40 170,20" fill="none" stroke="#2563EB" stroke-width="3"/>
                <circle cx="20" cy="60" r="4" fill="#2563EB"/>
                <circle cx="70" cy="55" r="4" fill="#2563EB"/>
                <circle cx="120" cy="40" r="4" fill="#2563EB"/>
                <circle cx="170" cy="20" r="4" fill="#E51A24"/>
              </svg>
            </div>
            <!-- Actions -->
            <div style="display: flex; gap: 8px;">
              <div style="flex: 1; height: 32px; background: #10B981; border-radius: 6px;"></div>
              <div style="flex: 1; height: 32px; background: #CBD5E1; border-radius: 6px;"></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Wireframe 3: Virtual Health Card -->
      <div class="card" style="padding: 20px; background: #F8FAFC; border: 2px dashed #94A3B8; display: flex; flex-direction: column;">
        <div style="font-size: 22px; font-weight: 800; color: #1B2A4A; margin-bottom: 12px; text-align: center; border-bottom: 2px solid #E2E8F0; padding-bottom: 8px;">
          Virtual Health Card Wireframe
        </div>
        <!-- Card physical mockup -->
        <div style="border: 2px solid #CBD5E1; border-radius: 12px; background: #FFFFFF; padding: 14px; flex: 1; display: flex; flex-direction: column; gap: 14px; justify-content: center;">
          <div style="height: 180px; border-radius: 14px; background: #0F172A; padding: 16px; color: white; display: flex; flex-direction: column; justify-content: space-between; border: 2px solid #334155;">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <div style="width: 38px; height: 28px; background: #F59E0B; border-radius: 4px;"></div>
              <div style="font-size: 14px; font-weight: 700; color: #94A3B8;">OFFLINE VERIFIABLE</div>
            </div>
            <div>
              <div style="font-size: 20px; font-weight: 800; letter-spacing: 1px;">PATIENT HEALTH CARD</div>
              <div style="font-size: 14px; color: #94A3B8; margin-top: 4px;">ECDH P-256 REGISTERED</div>
            </div>
            <div style="display: flex; justify-content: space-between; font-size: 13px; color: #64748B;">
              <span>PIN PROTECTED</span>
              <span>RECOVERY ENABLED</span>
            </div>
          </div>

          <div style="background: #F1F5F9; border-radius: 8px; padding: 10px; font-size: 16px; color: #475569; text-align: center; font-weight: 600;">
            Offline QR Token &bull; Tamper-Evident Digest
          </div>
        </div>
      </div>
    </div>
  </div>
</div>

<!-- SLIDE 7: ARCHITECTURE -->
<div class="slide" id="slide-7" style="background-image: url('${bgImages[7]}');">
  <div class="slide-content" style="gap: 14px;">
    <!-- Subtitle -->
    <div style="font-size: 24px; font-weight: 600; color: #475569;">
      End-to-End Cryptographic & Application Architecture Verified Against Codebase
    </div>

    <!-- 5 Horizontal Architecture Layers -->
    <div style="display: flex; flex-direction: column; gap: 12px; flex: 1;">
      <!-- Layer 1: Client UI -->
      <div class="card" style="padding: 14px 20px; border-left: 6px solid #2563EB;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <span style="font-size: 18px; font-weight: 800; color: #2563EB; text-transform: uppercase;">Layer 1: Presentation & Touchpoints (Client-Side SPA)</span>
          <span class="footnote-text">React 19.0.0 &bull; Vite 6.2.1 &bull; Tailwind CSS 3.4.17</span>
        </div>
        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
          <span class="badge-navy" style="font-size: 18px; padding: 4px 12px;">Self-Service Kiosk</span>
          <span class="badge-navy" style="font-size: 18px; padding: 4px 12px;">Virtual Card Wallet</span>
          <span class="badge-navy" style="font-size: 18px; padding: 4px 12px;">Doctor Console</span>
          <span class="badge-navy" style="font-size: 18px; padding: 4px 12px;">Lab Portal</span>
          <span class="badge-navy" style="font-size: 18px; padding: 4px 12px;">Radiology Portal</span>
          <span class="badge-navy" style="font-size: 18px; padding: 4px 12px;">Pharmacy Portal</span>
          <span class="badge-navy" style="font-size: 18px; padding: 4px 12px;">Indoor Floor Map</span>
          <span class="badge-navy" style="font-size: 18px; padding: 4px 12px;">Admin & Proofs</span>
        </div>
      </div>

      <!-- Arrow down -->
      <div style="text-align: center; color: #94A3B8; font-size: 16px; font-weight: 700; margin: -6px 0;">
        ▼ Client In-Memory Operations (Zero Disk Plaintext) ▼
      </div>

      <!-- Layer 2: Web Crypto -->
      <div class="card" style="padding: 14px 20px; border-left: 6px solid #10B981; background: #F0FDF4;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <span style="font-size: 18px; font-weight: 800; color: #059669; text-transform: uppercase;">Layer 2: Local Cryptographic Security Engine</span>
          <span class="footnote-text" style="color: #047857;">Native W3C Web Crypto API (In-Browser Execution)</span>
        </div>
        <div style="display: flex; gap: 12px; font-size: 21px; color: #065F46; font-weight: 600;">
          <span>&bull; ECDH P-256 Key Derivation</span>
          <span>&bull; AES-GCM-256 Authenticated Encryption</span>
          <span>&bull; PBKDF2 PIN Key Wrapping</span>
          <span>&bull; ECDSA P-256 Receipt Signatures</span>
          <span>&bull; Shamir Secret Sharing</span>
        </div>
      </div>

      <!-- Arrow down -->
      <div style="text-align: center; color: #94A3B8; font-size: 16px; font-weight: 700; margin: -6px 0;">
        ▼ Ephemeral Sync Channels & Encrypted Headers ▼
      </div>

      <!-- Layer 3: Firebase -->
      <div class="card" style="padding: 14px 20px; border-left: 6px solid #F59E0B;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <span style="font-size: 18px; font-weight: 800; color: #D97706; text-transform: uppercase;">Layer 3: Synchronization & Channel Broker</span>
          <span class="footnote-text">Firebase Firestore 11.4.0 (Anonymous Auth)</span>
        </div>
        <div style="display: flex; gap: 16px; font-size: 21px; color: #92400E; font-weight: 600;">
          <span>&bull; Anonymous Auth</span>
          <span>&bull; Real-Time OPD Queue Metadata</span>
          <span>&bull; Ephemeral Doctor-Phone ECDH Handshake</span>
          <span>&bull; Offline Receipt Storage</span>
        </div>
      </div>

      <!-- Arrow down -->
      <div style="text-align: center; color: #94A3B8; font-size: 16px; font-weight: 700; margin: -6px 0;">
        ▼ Minimized Context String Only (Zero PII, Zero Hospital Names) ▼
      </div>

      <!-- Layer 4: Serverless -->
      <div class="card" style="padding: 14px 20px; border-left: 6px solid #8B5CF6;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <span style="font-size: 18px; font-weight: 800; color: #7C3AED; text-transform: uppercase;">Layer 4: Serverless Edge Gateway</span>
          <span class="footnote-text">Vercel Serverless Function (/api/brief) &bull; Node.js</span>
        </div>
        <div style="display: flex; gap: 16px; font-size: 21px; color: #5B21B6; font-weight: 600;">
          <span>&bull; 20KB Payload Guard</span>
          <span>&bull; Server Timeout: 50,000ms</span>
          <span>&bull; Client Timeout: 55,000ms</span>
          <span>&bull; maxDuration: 60s</span>
          <span>&bull; Safe Telemetry Logging</span>
        </div>
      </div>

      <!-- Layer 5: Gemini -->
      <div class="card" style="padding: 14px 20px; border-left: 6px solid #E51A24; background: #FFF1F2;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <span style="font-size: 18px; font-weight: 800; color: #DC2626; text-transform: uppercase;">Layer 5: Decision Support Intelligence</span>
          <span class="footnote-text" style="color: #991B1B;">Google Gemini API (gemini-2.0-flash)</span>
        </div>
        <div style="display: flex; gap: 16px; font-size: 21px; color: #991B1B; font-weight: 600;">
          <span>&bull; Natural Language Phrasing Only</span>
          <span>&bull; Strict Number Guardrail (F4)</span>
          <span>&bull; Rule-Based Fallback Guarantee</span>
          <span>&bull; Doctor Decides Autonomously</span>
        </div>
      </div>
    </div>
  </div>
</div>

<!-- SLIDE 8: TECHNOLOGIES -->
<div class="slide" id="slide-8" style="background-image: url('${bgImages[8]}');">
  <div class="slide-content" style="gap: 16px;">
    <!-- 12 Technologies in 4x3 Grid -->
    <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; flex: 1;">
      <!-- Tech 1 -->
      <div class="card" style="padding: 18px; display: flex; flex-direction: column; justify-content: space-between;">
        <div style="font-size: 20px; font-weight: 800; color: #2563EB;">React</div>
        <div style="font-size: 32px; font-weight: 900; color: #1B2A4A;">v19.0.0</div>
        <div class="caption-text">Modern concurrent UI rendering & component architecture</div>
      </div>

      <!-- Tech 2 -->
      <div class="card" style="padding: 18px; display: flex; flex-direction: column; justify-content: space-between;">
        <div style="font-size: 20px; font-weight: 800; color: #D97706;">Vite</div>
        <div style="font-size: 32px; font-weight: 900; color: #1B2A4A;">v6.2.1</div>
        <div class="caption-text">High-performance ESM build pipeline & chunking</div>
      </div>

      <!-- Tech 3 -->
      <div class="card" style="padding: 18px; display: flex; flex-direction: column; justify-content: space-between;">
        <div style="font-size: 20px; font-weight: 800; color: #2563EB;">TypeScript</div>
        <div style="font-size: 32px; font-weight: 900; color: #1B2A4A;">v5.8.2</div>
        <div class="caption-text">Strict typing across all cryptographic and queue schemas</div>
      </div>

      <!-- Tech 4 -->
      <div class="card" style="padding: 18px; display: flex; flex-direction: column; justify-content: space-between;">
        <div style="font-size: 20px; font-weight: 800; color: #0891B2;">Tailwind CSS</div>
        <div style="font-size: 32px; font-weight: 900; color: #1B2A4A;">v3.4.17</div>
        <div class="caption-text">Utility-first styling with high-contrast accessibility modes</div>
      </div>

      <!-- Tech 5 -->
      <div class="card" style="padding: 18px; display: flex; flex-direction: column; justify-content: space-between;">
        <div style="font-size: 20px; font-weight: 800; color: #059669;">Web Crypto API</div>
        <div style="font-size: 32px; font-weight: 900; color: #1B2A4A;">W3C Native</div>
        <div class="caption-text">Hardware-accelerated ECDH P-256 & AES-GCM-256</div>
      </div>

      <!-- Tech 6 -->
      <div class="card" style="padding: 18px; display: flex; flex-direction: column; justify-content: space-between;">
        <div style="font-size: 20px; font-weight: 800; color: #D97706;">Firebase Firestore</div>
        <div style="font-size: 32px; font-weight: 900; color: #1B2A4A;">v11.4.0</div>
        <div class="caption-text">Real-time queue & ephemeral channel handshake broker</div>
      </div>

      <!-- Tech 7 -->
      <div class="card" style="padding: 18px; display: flex; flex-direction: column; justify-content: space-between;">
        <div style="font-size: 20px; font-weight: 800; color: #0F172A;">Vercel Serverless</div>
        <div style="font-size: 32px; font-weight: 900; color: #1B2A4A;">Node.js Edge</div>
        <div class="caption-text">Secure gateway with 60s maxDuration for API briefs</div>
      </div>

      <!-- Tech 8 -->
      <div class="card" style="padding: 18px; display: flex; flex-direction: column; justify-content: space-between;">
        <div style="font-size: 20px; font-weight: 800; color: #7C3AED;">Google Gemini API</div>
        <div style="font-size: 32px; font-weight: 900; color: #1B2A4A;">gemini-2.0</div>
        <div class="caption-text">Clinical phrasing assistant with number verification guard</div>
      </div>

      <!-- Tech 9 -->
      <div class="card" style="padding: 18px; display: flex; flex-direction: column; justify-content: space-between;">
        <div style="font-size: 20px; font-weight: 800; color: #16A34A;">Vitest</div>
        <div style="font-size: 32px; font-weight: 900; color: #1B2A4A;">v3.0.8</div>
        <div class="caption-text">Automated testing of all crypto, queue, and fallback paths</div>
      </div>

      <!-- Tech 10 -->
      <div class="card" style="padding: 18px; display: flex; flex-direction: column; justify-content: space-between;">
        <div style="font-size: 20px; font-weight: 800; color: #E51A24;">i18next Locales</div>
        <div style="font-size: 32px; font-weight: 900; color: #1B2A4A;">v24.2.2</div>
        <div class="caption-text">Multilingual translation in English, Hindi, and Malayalam</div>
      </div>

      <!-- Tech 11 -->
      <div class="card" style="padding: 18px; display: flex; flex-direction: column; justify-content: space-between;">
        <div style="font-size: 20px; font-weight: 800; color: #0891B2;">SVG Navigation</div>
        <div style="font-size: 32px; font-weight: 900; color: #1B2A4A;">Dijkstra</div>
        <div class="caption-text">Step-free constrained indoor hospital pathfinding graph</div>
      </div>

      <!-- Tech 12 -->
      <div class="card" style="padding: 18px; display: flex; flex-direction: column; justify-content: space-between;">
        <div style="font-size: 20px; font-weight: 800; color: #4338CA;">Antigravity IDE</div>
        <div style="font-size: 32px; font-weight: 900; color: #1B2A4A;">Google AGY</div>
        <div class="caption-text">Agentic AI engineering, deep thinking, and verification</div>
      </div>
    </div>
  </div>
</div>

<!-- SLIDE 9: ESTIMATED COST (OPTIONAL) -->
<div class="slide" id="slide-9" style="background-image: url('${bgImages[9]}');">
  <div class="slide-content" style="gap: 20px;">
    <!-- Cost Drivers Grid (Qualitative Only - No Figures) -->
    <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; flex: 1;">
      <!-- Driver 1 -->
      <div class="card" style="padding: 24px; display: flex; flex-direction: column; justify-content: space-between;">
        <div>
          <span class="badge-navy" style="margin-bottom: 12px;">INFRASTRUCTURE</span>
          <h3 class="title-sm" style="margin: 8px 0;">Cloud Hosting & Edge</h3>
          <p class="body-sm" style="margin: 0; color: #334155;">
            Serverless architecture scales automatically to zero when idle. Static assets hosted on global edge CDN with minimal compute overhead.
          </p>
        </div>
        <div style="background: #F8FAFC; padding: 12px; border-radius: 8px; font-size: 20px; font-weight: 600; color: #0F172A;">
          Zero idle server costs
        </div>
      </div>

      <!-- Driver 2 -->
      <div class="card" style="padding: 24px; display: flex; flex-direction: column; justify-content: space-between;">
        <div>
          <span class="badge-red" style="margin-bottom: 12px;">INTELLIGENCE</span>
          <h3 class="title-sm" style="margin: 8px 0;">AI Decision Support API</h3>
          <p class="body-sm" style="margin: 0; color: #334155;">
            Payload minimization sends pre-processed structured findings instead of raw notes, dramatically reducing model tokens per patient brief.
          </p>
        </div>
        <div style="background: #FFF1F2; padding: 12px; border-radius: 8px; font-size: 20px; font-weight: 600; color: #991B1B;">
          Token-efficient payloads
        </div>
      </div>

      <!-- Driver 3 -->
      <div class="card" style="padding: 24px; display: flex; flex-direction: column; justify-content: space-between;">
        <div>
          <span class="badge-navy" style="margin-bottom: 12px;">PATIENT MEDIA</span>
          <h3 class="title-sm" style="margin: 8px 0;">Card Printing (QR / NFC)</h3>
          <p class="body-sm" style="margin: 0; color: #334155;">
            High-density thermal printed PVC cards with durable QR codes, or low-cost standard NFC chips. Scanned by commodity device cameras.
          </p>
        </div>
        <div style="background: #F8FAFC; padding: 12px; border-radius: 8px; font-size: 20px; font-weight: 600; color: #0F172A;">
          Commodity card media
        </div>
      </div>

      <!-- Driver 4 -->
      <div class="card" style="padding: 24px; display: flex; flex-direction: column; justify-content: space-between;">
        <div>
          <span class="badge-navy" style="margin-bottom: 12px;">HOSPITAL HARDWARE</span>
          <h3 class="title-sm" style="margin: 8px 0;">Kiosk Hardware</h3>
          <p class="body-sm" style="margin: 0; color: #334155;">
            Standard off-the-shelf Android or Linux touchscreen tablets mounted on durable stands. Battery-backed for power cut resilience.
          </p>
        </div>
        <div style="background: #F8FAFC; padding: 12px; border-radius: 8px; font-size: 20px; font-weight: 600; color: #0F172A;">
          COTS hardware tablets
        </div>
      </div>

      <!-- Driver 5 -->
      <div class="card" style="padding: 24px; display: flex; flex-direction: column; justify-content: space-between;">
        <div>
          <span class="badge-navy" style="margin-bottom: 12px;">DEPLOYMENT</span>
          <h3 class="title-sm" style="margin: 8px 0;">Hospital Onboarding & Training</h3>
          <p class="body-sm" style="margin: 0; color: #334155;">
            Zero software installation required on doctor terminals; runs instantly in standard modern web browsers with intuitive symbol UI.
          </p>
        </div>
        <div style="background: #F8FAFC; padding: 12px; border-radius: 8px; font-size: 20px; font-weight: 600; color: #0F172A;">
          Zero-install web workflow
        </div>
      </div>

      <!-- Driver 6: Summary Statement Card -->
      <div class="card" style="padding: 24px; background: #F8FAFC; border: 2.5px solid #E51A24; display: flex; flex-direction: column; justify-content: center; text-align: center;">
        <span style="font-size: 22px; font-weight: 800; color: #E51A24; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 12px;">
          Implementation Phasing
        </span>
        <div style="font-size: 30px; font-weight: 800; color: #1B2A4A; line-height: 1.35;">
          "Prototype runs on free-tier developer services."
        </div>
        <div style="font-size: 26px; font-weight: 600; color: #475569; margin-top: 14px;">
          "Detailed costing after pilot scoping."
        </div>
      </div>
    </div>
  </div>
</div>

<!-- SLIDE 10: SNAPSHOTS OF THE PROTOTYPE -->
<div class="slide" id="slide-10" style="background-image: url('${bgImages[10]}');">
  <div class="slide-content" style="gap: 16px;">
    <!-- 2 Rows of 5 Screenshots Grid -->
    <div style="display: grid; grid-template-columns: repeat(5, 1fr); gap: 16px; flex: 1;">
      <!-- Shot 1 -->
      <div class="card" style="padding: 10px; display: flex; flex-direction: column; align-items: center; justify-content: space-between;">
        <div style="width: 100%; height: 280px; overflow: hidden; border-radius: 10px; border: 1.5px solid #CBD5E1; background: #000; display: flex; align-items: center; justify-content: center;">
          <img src="${screenshots[1]}" style="max-width: 100%; max-height: 100%; object-fit: contain;">
        </div>
        <div class="caption-text" style="font-weight: 700; color: #1B2A4A; text-align: center; margin-top: 8px;">
          Self-Service Multilingual Kiosk
        </div>
      </div>

      <!-- Shot 2 -->
      <div class="card" style="padding: 10px; display: flex; flex-direction: column; align-items: center; justify-content: space-between;">
        <div style="width: 100%; height: 280px; overflow: hidden; border-radius: 10px; border: 1.5px solid #CBD5E1; background: #000; display: flex; align-items: center; justify-content: center;">
          <img src="${screenshots[2]}" style="max-width: 100%; max-height: 100%; object-fit: contain;">
        </div>
        <div class="caption-text" style="font-weight: 700; color: #1B2A4A; text-align: center; margin-top: 8px;">
          Priority Queue Ticket Issued
        </div>
      </div>

      <!-- Shot 3 -->
      <div class="card" style="padding: 10px; display: flex; flex-direction: column; align-items: center; justify-content: space-between;">
        <div style="width: 100%; height: 280px; overflow: hidden; border-radius: 10px; border: 1.5px solid #CBD5E1; background: #000; display: flex; align-items: center; justify-content: center;">
          <img src="${screenshots[3]}" style="max-width: 100%; max-height: 100%; object-fit: contain;">
        </div>
        <div class="caption-text" style="font-weight: 700; color: #1B2A4A; text-align: center; margin-top: 8px;">
          Step-Free Accessible Indoor Map
        </div>
      </div>

      <!-- Shot 4 -->
      <div class="card" style="padding: 10px; display: flex; flex-direction: column; align-items: center; justify-content: space-between;">
        <div style="width: 100%; height: 280px; overflow: hidden; border-radius: 10px; border: 1.5px solid #CBD5E1; background: #000; display: flex; align-items: center; justify-content: center;">
          <img src="${screenshots[4]}" style="max-width: 100%; max-height: 100%; object-fit: contain;">
        </div>
        <div class="caption-text" style="font-weight: 700; color: #1B2A4A; text-align: center; margin-top: 8px;">
          Tamper-Proof Virtual Health Card
        </div>
      </div>

      <!-- Shot 5 -->
      <div class="card" style="padding: 10px; display: flex; flex-direction: column; align-items: center; justify-content: space-between;">
        <div style="width: 100%; height: 280px; overflow: hidden; border-radius: 10px; border: 1.5px solid #CBD5E1; background: #000; display: flex; align-items: center; justify-content: center;">
          <img src="${screenshots[5]}" style="max-width: 100%; max-height: 100%; object-fit: contain;">
        </div>
        <div class="caption-text" style="font-weight: 700; color: #1B2A4A; text-align: center; margin-top: 8px;">
          Doctor Consultation OPD Console
        </div>
      </div>

      <!-- Shot 6 -->
      <div class="card" style="padding: 10px; display: flex; flex-direction: column; align-items: center; justify-content: space-between;">
        <div style="width: 100%; height: 280px; overflow: hidden; border-radius: 10px; border: 1.5px solid #CBD5E1; background: #000; display: flex; align-items: center; justify-content: center;">
          <img src="${screenshots[6]}" style="max-width: 100%; max-height: 100%; object-fit: contain;">
        </div>
        <div class="caption-text" style="font-weight: 700; color: #1B2A4A; text-align: center; margin-top: 8px;">
          Non-Blocking Duplicate Test Warning
        </div>
      </div>

      <!-- Shot 7 -->
      <div class="card" style="padding: 10px; display: flex; flex-direction: column; align-items: center; justify-content: space-between;">
        <div style="width: 100%; height: 280px; overflow: hidden; border-radius: 10px; border: 1.5px solid #CBD5E1; background: #000; display: flex; align-items: center; justify-content: center;">
          <img src="${screenshots[7]}" style="max-width: 100%; max-height: 100%; object-fit: contain;">
        </div>
        <div class="caption-text" style="font-weight: 700; color: #1B2A4A; text-align: center; margin-top: 8px;">
          Clinical Decision Support Brief
        </div>
      </div>

      <!-- Shot 8 -->
      <div class="card" style="padding: 10px; display: flex; flex-direction: column; align-items: center; justify-content: space-between;">
        <div style="width: 100%; height: 280px; overflow: hidden; border-radius: 10px; border: 1.5px solid #CBD5E1; background: #000; display: flex; align-items: center; justify-content: center;">
          <img src="${screenshots[8]}" style="max-width: 100%; max-height: 100%; object-fit: contain;">
        </div>
        <div class="caption-text" style="font-weight: 700; color: #1B2A4A; text-align: center; margin-top: 8px;">
          Offline Cryptographic Lab Issuance
        </div>
      </div>

      <!-- Shot 9 -->
      <div class="card" style="padding: 10px; display: flex; flex-direction: column; align-items: center; justify-content: space-between;">
        <div style="width: 100%; height: 280px; overflow: hidden; border-radius: 10px; border: 1.5px solid #CBD5E1; background: #000; display: flex; align-items: center; justify-content: center;">
          <img src="${screenshots[9]}" style="max-width: 100%; max-height: 100%; object-fit: contain;">
        </div>
        <div class="caption-text" style="font-weight: 700; color: #1B2A4A; text-align: center; margin-top: 8px;">
          Pictorial WhatsApp Medication Schedule
        </div>
      </div>

      <!-- Shot 10 -->
      <div class="card" style="padding: 10px; display: flex; flex-direction: column; align-items: center; justify-content: space-between;">
        <div style="width: 100%; height: 280px; overflow: hidden; border-radius: 10px; border: 1.5px solid #CBD5E1; background: #000; display: flex; align-items: center; justify-content: center;">
          <img src="${screenshots[10]}" style="max-width: 100%; max-height: 100%; object-fit: contain;">
        </div>
        <div class="caption-text" style="font-weight: 700; color: #1B2A4A; text-align: center; margin-top: 8px;">
          Doctor-Approved Patient Care Summary
        </div>
      </div>
    </div>
  </div>
</div>

<!-- SLIDE 11: PERFORMANCE / BENCHMARKING -->
<div class="slide" id="slide-11" style="background-image: url('${bgImages[11]}');">
  <div class="slide-content" style="gap: 20px;">
    <!-- Measured Numbers Big-Card Grid -->
    <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; flex: 1;">
      <!-- Card 1: Tests -->
      <div class="card" style="padding: 28px; display: flex; flex-direction: column; justify-content: space-between; border-left: 8px solid #16A34A;">
        <div>
          <span class="badge-navy" style="font-size: 18px;">TEST SUITE VERIFICATION</span>
          <div style="font-size: 72px; font-weight: 900; color: #15803D; line-height: 1.1; margin: 12px 0 6px 0;">121</div>
          <div class="title-sm" style="color: #1B2A4A;">Tests Passed (100%)</div>
        </div>
        <div class="caption-text" style="color: #475569; background: #F0FDF4; padding: 12px; border-radius: 8px;">
          Verified across <strong>20 test files</strong> (unit, crypto, and safety rules)
        </div>
      </div>

      <!-- Card 2: Build Time -->
      <div class="card" style="padding: 28px; display: flex; flex-direction: column; justify-content: space-between; border-left: 8px solid #2563EB;">
        <div>
          <span class="badge-navy" style="font-size: 18px;">PRODUCTION BUILD</span>
          <div style="font-size: 72px; font-weight: 900; color: #1D4ED8; line-height: 1.1; margin: 12px 0 6px 0;">25.2s</div>
          <div class="title-sm" style="color: #1B2A4A;">Clean Compilation</div>
        </div>
        <div class="caption-text" style="color: #475569; background: #EFF6FF; padding: 12px; border-radius: 8px;">
          Complete TypeScript type-check and Vite rollup bundle creation
        </div>
      </div>

      <!-- Card 3: Bundle Size -->
      <div class="card" style="padding: 28px; display: flex; flex-direction: column; justify-content: space-between; border-left: 8px solid #D97706;">
        <div>
          <span class="badge-navy" style="font-size: 18px;">DIST BUNDLE PAYLOAD</span>
          <div style="font-size: 64px; font-weight: 900; color: #B45309; line-height: 1.1; margin: 12px 0 6px 0;">1,014 kB</div>
          <div class="title-sm" style="color: #1B2A4A;">273 kB Gzipped</div>
        </div>
        <div class="caption-text" style="color: #475569; background: #FFFBEB; padding: 12px; border-radius: 8px;">
          Lightweight single-page payload optimized for slow rural 3G networks
        </div>
      </div>

      <!-- Card 4: TypeScript Errors -->
      <div class="card" style="padding: 28px; display: flex; flex-direction: column; justify-content: space-between; border-left: 8px solid #7C3AED;">
        <div>
          <span class="badge-navy" style="font-size: 18px;">TYPE INTEGRITY</span>
          <div style="font-size: 72px; font-weight: 900; color: #6D28D9; line-height: 1.1; margin: 12px 0 6px 0;">0</div>
          <div class="title-sm" style="color: #1B2A4A;">TypeScript Errors</div>
        </div>
        <div class="caption-text" style="color: #475569; background: #F5F3FF; padding: 12px; border-radius: 8px;">
          Strict compiler checks across all crypto, schemas, and components
        </div>
      </div>

      <!-- Card 5: AI Brief Response Time Box (Mandatory wording) -->
      <div class="card" style="padding: 28px; display: flex; flex-direction: column; justify-content: space-between; border: 2.5px solid #E51A24; background: #FFF1F2;">
        <div>
          <span class="badge-red" style="font-size: 18px;">CLOUD MODEL LATENCY</span>
          <div style="font-size: 32px; font-weight: 800; color: #991B1B; line-height: 1.2; margin: 16px 0;">
            AI brief response time
          </div>
          <div style="background: #FFFFFF; border: 2px dashed #E51A24; padding: 16px; border-radius: 10px; font-size: 26px; font-weight: 800; color: #DC2626; text-align: center;">
            [to be measured on live site]
          </div>
        </div>
        <div class="caption-text" style="color: #7F1D1D; margin-top: 10px;">
          Server timeout configured to 50s; client fetch timeout 55s
        </div>
      </div>

      <!-- Card 6: Zero Offline Latency -->
      <div class="card" style="padding: 28px; display: flex; flex-direction: column; justify-content: space-between; border-left: 8px solid #0891B2;">
        <div>
          <span class="badge-navy" style="font-size: 18px;">OFFLINE VERIFICATION</span>
          <div style="font-size: 72px; font-weight: 900; color: #0E7490; line-height: 1.1; margin: 12px 0 6px 0;">0 ms</div>
          <div class="title-sm" style="color: #1B2A4A;">Network Delay for Receipts</div>
        </div>
        <div class="caption-text" style="color: #475569; background: #ECFEFF; padding: 12px; border-radius: 8px;">
          Signed receipts on card verified locally by terminal without internet
        </div>
      </div>
    </div>
  </div>
</div>

<!-- SLIDE 12: ADDITIONAL DETAILS / FUTURE DEVELOPMENT -->
<div class="slide" id="slide-12" style="background-image: url('${bgImages[12]}');">
  <div class="slide-content" style="gap: 20px;">
    <!-- 3-Stage Positive Roadmap Timeline -->
    <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; flex: 1;">
      <!-- Stage 1: NEXT (Pilot-Ready) -->
      <div class="card" style="padding: 24px; display: flex; flex-direction: column; border-top: 8px solid #10B981;">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px;">
          <span style="font-size: 22px; font-weight: 800; color: #059669; background: #ECFDF5; padding: 4px 14px; border-radius: 9999px;">
            STAGE 1: NEXT
          </span>
          <span class="footnote-text" style="font-weight: 700; color: #059669;">Pilot-Ready</span>
        </div>
        <h3 class="title-sm" style="margin: 0 0 16px 0; color: #1B2A4A;">Public Hospital Pilot</h3>

        <ul style="margin: 0; padding-left: 24px; font-size: 22px; color: #334155; line-height: 1.45; display: flex; flex-direction: column; gap: 14px;">
          <li>Deploy prototype in public hospital outpatient OPD setting.</li>
          <li>Calibrate indoor navigation graph with hospital facilities team.</li>
          <li>Validate Hindi and Malayalam translations with native speakers.</li>
          <li>Establish clinician review panel for clinical brief phrasing.</li>
        </ul>

        <div style="margin-top: auto; padding-top: 16px; border-top: 1px solid #E2E8F0; font-size: 20px; color: #065F46; font-weight: 600;">
          Focus: Clinical workflow feedback & facility validation
        </div>
      </div>

      <!-- Stage 2: THEN (Integration) -->
      <div class="card" style="padding: 24px; display: flex; flex-direction: column; border-top: 8px solid #2563EB;">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px;">
          <span style="font-size: 22px; font-weight: 800; color: #1D4ED8; background: #EFF6FF; padding: 4px 14px; border-radius: 9999px;">
            STAGE 2: THEN
          </span>
          <span class="footnote-text" style="font-weight: 700; color: #1D4ED8;">Integration</span>
        </div>
        <h3 class="title-sm" style="margin: 0 0 16px 0; color: #1B2A4A;">Ecosystem Standards</h3>

        <ul style="margin: 0; padding-left: 24px; font-size: 22px; color: #334155; line-height: 1.45; display: flex; flex-direction: column; gap: 14px;">
          <li>Link ABHA numbers and integrate ABDM consent managers.</li>
          <li>Connect with hospital information systems via HL7 FHIR.</li>
          <li>Expand regional languages: Tamil, Telugu, Kannada, Bengali.</li>
          <li>Enhance card recovery with institutional key-custody options.</li>
        </ul>

        <div style="margin-top: auto; padding-top: 16px; border-top: 1px solid #E2E8F0; font-size: 20px; color: #1E40AF; font-weight: 600;">
          Focus: Interoperability with national digital health grid
        </div>
      </div>

      <!-- Stage 3: LATER (Scale) -->
      <div class="card" style="padding: 24px; display: flex; flex-direction: column; border-top: 8px solid #7C3AED;">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px;">
          <span style="font-size: 22px; font-weight: 800; color: #6D28D9; background: #F5F3FF; padding: 4px 14px; border-radius: 9999px;">
            STAGE 3: LATER
          </span>
          <span class="footnote-text" style="font-weight: 700; color: #6D28D9;">Scale</span>
        </div>
        <h3 class="title-sm" style="margin: 0 0 16px 0; color: #1B2A4A;">Nationwide Deployment</h3>

        <ul style="margin: 0; padding-left: 24px; font-size: 22px; color: #334155; line-height: 1.45; display: flex; flex-direction: column; gap: 14px;">
          <li>Roll out physical NFC NTAG424 smart cards with tamper resistance.</li>
          <li>Expand multi-hospital network for cross-state duplicate prevention.</li>
          <li>Deploy open-weights clinical LLM on-premise within hospital perimeter.</li>
          <li>Support community health workers with mobile card readers.</li>
        </ul>

        <div style="margin-top: auto; padding-top: 16px; border-top: 1px solid #E2E8F0; font-size: 20px; color: #5B21B6; font-weight: 600;">
          Focus: Large-scale offline health resilience
        </div>
      </div>
    </div>
  </div>
</div>

<!-- SLIDE 13: GITHUB & DEMO VIDEO URL -->
<div class="slide" id="slide-13" style="background-image: url('${bgImages[13]}');">
  <div class="slide-content" style="gap: 24px;">
    <!-- 3 Columns: GitHub, Live Site, Demo Video -->
    <div style="display: grid; grid-template-columns: 520px 520px 1fr; gap: 24px; flex: 1;">
      <!-- Col 1: GitHub -->
      <div class="card" style="padding: 28px; display: flex; flex-direction: column; align-items: center; justify-content: space-between; text-align: center;">
        <div style="display: flex; align-items: center; gap: 10px;">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="#0F172A"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"/></svg>
          <h3 class="title-sm" style="margin: 0;">GitHub Repository</h3>
        </div>

        <div style="background: #FFFFFF; padding: 14px; border-radius: 14px; border: 2px solid #E2E8F0; box-shadow: 0 4px 12px rgba(0,0,0,0.05); margin: 16px 0;">
          <img src="${qrRepo}" style="width: 220px; height: 220px; display: block;">
        </div>

        <div>
          <a href="https://github.com/alan-k-albin/Our_Health-Our_Concern" style="font-size: 21px; font-weight: 700; color: #2563EB; text-decoration: none; word-break: break-all;">
            github.com/alan-k-albin/<br>Our_Health-Our_Concern
          </a>
          <div class="caption-text" style="color: #64748B; margin-top: 6px;">Open-source codebase, crypto tests, docs</div>
        </div>
      </div>

      <!-- Col 2: Live Prototype -->
      <div class="card" style="padding: 28px; display: flex; flex-direction: column; align-items: center; justify-content: space-between; text-align: center;">
        <div style="display: flex; align-items: center; gap: 10px;">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#E51A24" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
          <h3 class="title-sm" style="margin: 0;">Live Prototype</h3>
        </div>

        <div style="background: #FFFFFF; padding: 14px; border-radius: 14px; border: 2px solid #E2E8F0; box-shadow: 0 4px 12px rgba(0,0,0,0.05); margin: 16px 0;">
          <img src="${qrLive}" style="width: 220px; height: 220px; display: block;">
        </div>

        <div>
          <a href="https://ourhealth-ourconcern.vercel.app" style="font-size: 21px; font-weight: 700; color: #E51A24; text-decoration: none; word-break: break-all;">
            ourhealth-ourconcern.vercel.app
          </a>
          <div class="caption-text" style="color: #64748B; margin-top: 6px;">Hosted production prototype on Vercel Edge</div>
        </div>
      </div>

      <!-- Col 3: Demo Video Box -->
      <div class="card" style="padding: 28px; border: 3px dashed #E51A24; background: #FFF1F2; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center;">
        <div style="width: 80px; height: 80px; border-radius: 9999px; background: #FFE4E6; display: flex; align-items: center; justify-content: center; margin-bottom: 20px;">
          <svg width="44" height="44" viewBox="0 0 24 24" fill="#E51A24"><polygon points="5 3 19 12 5 21 5 3"/></svg>
        </div>

        <div style="font-size: 34px; font-weight: 900; color: #991B1B; margin-bottom: 12px;">
          Demo video link: to be added
        </div>

        <p class="body-sm" style="color: #4C0519; margin: 0; max-width: 500px;">
          Walkthrough covering multilingual symbol kiosk check-in, step-free navigation, offline duplicate warning, and AI clinical brief.
        </p>

        <div style="margin-top: 24px; padding: 10px 20px; background: #FFFFFF; border: 1.5px solid #FECDD3; border-radius: 8px; font-size: 20px; font-weight: 700; color: #BE123C;">
          Video format: 90-second hero journey
        </div>
      </div>
    </div>
  </div>
</div>

<!-- SLIDE 14: HACKATHON REQUIREMENTS -->
<div class="slide" id="slide-14" style="background-image: url('${bgImages[14]}');">
  <div class="slide-content" style="gap: 16px;">
    <!-- 3 Hackathon Criteria Cards -->
    <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; flex: 1;">
      <!-- Criterion 1 -->
      <div class="card" style="padding: 24px; display: flex; flex-direction: column; border-top: 8px solid #E51A24;">
        <span class="badge-red" style="font-size: 18px; margin-bottom: 12px;">HACKATHON THEME</span>
        <h3 class="title-sm" style="margin: 0 0 14px 0; color: #1B2A4A;">Health, Longevity & Biotechnology</h3>

        <ul style="margin: 0; padding-left: 20px; font-size: 21px; color: #334155; line-height: 1.45; display: flex; flex-direction: column; gap: 12px;">
          <li>Addresses India's aging demographic shift (22.7 crore seniors by 2036).</li>
          <li>Prevents unnecessary repeat radiation (CT/X-ray) and diagnostic costs.</li>
          <li>Multi-sensory accessibility for seniors, low-vision, and deaf patients.</li>
          <li>Card-first architecture ensures care equity without smartphone dependency.</li>
        </ul>
      </div>

      <!-- Criterion 2 -->
      <div class="card" style="padding: 24px; display: flex; flex-direction: column; border-top: 8px solid #2563EB;">
        <span class="badge-navy" style="font-size: 18px; margin-bottom: 12px;">RESPONSIBLE AI</span>
        <h3 class="title-sm" style="margin: 0 0 14px 0; color: #1B2A4A;">Clinician Oversight & Autonomy</h3>

        <ul style="margin: 0; padding-left: 20px; font-size: 21px; color: #334155; line-height: 1.45; display: flex; flex-direction: column; gap: 12px;">
          <li><strong>Decision support; the doctor decides</strong> at every ordering step.</li>
          <li>Duplicate detection is an advisory warning that never blocks.</li>
          <li>Deterministic findings only; AI solely phrases natural-language summaries.</li>
          <li>Strict number guardrail rejects any unverified numeric values.</li>
        </ul>
      </div>

      <!-- Criterion 3 -->
      <div class="card" style="padding: 24px; display: flex; flex-direction: column; border-top: 8px solid #059669;">
        <span class="badge-navy" style="font-size: 18px; margin-bottom: 12px;">DATA HYGIENE</span>
        <h3 class="title-sm" style="margin: 0 0 14px 0; color: #1B2A4A;">Privacy by Design Architecture</h3>

        <ul style="margin: 0; padding-left: 20px; font-size: 21px; color: #334155; line-height: 1.45; display: flex; flex-direction: column; gap: 12px;">
          <li>Kiosk never asks for a PIN or decrypts records on public screens.</li>
          <li>In-memory decryption only; zero plaintext notes stored centrally.</li>
          <li>Data minimization: zero patient names or hospital names sent to cloud AI.</li>
          <li>Offline verifiable ECDSA signatures protect hospital authenticity.</li>
        </ul>
      </div>
    </div>

    <!-- Mandatory Synthetic Data Line (Exact Rule: Stated once, only on slide 14) -->
    <div style="background: #FFF1F2; border: 2px solid #FECDD3; padding: 14px 20px; border-radius: 12px; text-align: center;">
      <span style="font-size: 26px; font-weight: 700; color: #BE123C;">
        Prototype built with synthetic data only.
      </span>
    </div>
  </div>
</div>

<!-- SLIDE 15: THANK YOU -->
<div class="slide" id="slide-15" style="background-image: url('${bgImages[15]}');">
  <!-- Team name below Thank You -->
  <div style="position: absolute; left: 0; top: 730px; width: 1920px; text-align: center;">
    <div style="font-size: 64px; font-weight: 900; color: #E51A24; letter-spacing: 2px;">
      MediVerse
    </div>
    <div style="font-size: 32px; font-weight: 700; color: #1B2A4A; margin-top: 8px; letter-spacing: 0.5px;">
      CareReceipt &bull; BUILD 2036
    </div>
    <div style="font-size: 24px; font-weight: 500; color: #64748B; margin-top: 10px;">
      Sreeparvathy N &bull; Alan K Albin &bull; Sneha Maria Joseph
    </div>
  </div>
</div>

</body>
</html>`;

fs.writeFileSync(path.join(__dirname, 'deck.html'), htmlContent);
console.log('Successfully generated deck.html!');

async function renderPdf() {
  console.log('Launching Puppeteer Chrome to render 15-page presentation PDF...');
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--allow-file-access-from-files']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });
  const deckHtmlPath = path.join(__dirname, 'deck.html');

  await page.goto('file:///' + deckHtmlPath.replace(/\\\\/g, '/'), {
    waitUntil: 'networkidle0'
  });

  const outPdf = path.join(__dirname, 'MediVerse_BUILD2036_Prototype_Submission.pdf');
  await page.pdf({
    path: outPdf,
    width: '1920px',
    height: '1080px',
    printBackground: true,
    preferCSSPageSize: true,
    margin: { top: 0, right: 0, bottom: 0, left: 0 }
  });

  console.log('PDF successfully rendered to:', outPdf);
  await browser.close();

  const stats = fs.statSync(outPdf);
  console.log(`PDF File size: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);
}

renderPdf().catch((err) => {
  console.error('Error rendering PDF:', err);
  process.exit(1);
});
