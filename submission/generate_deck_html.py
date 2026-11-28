import os
from PIL import Image
import numpy as np

def clean_template_backgrounds():
    print("Cleaning template backgrounds...")
    for p in range(2, 15):
        path = f'submission/template_pages/page_{p:02d}.png'
        if not os.path.exists(path):
            continue
        img = Image.open(path).convert('RGB')
        arr = np.array(img)
        # Clear body area: from y=301 to y=1035, and x=70 to 1850
        # This removes any leftover placeholder prompt text while keeping header titles and footer line
        arr[301:1035, 70:1850] = 255
        cleaned = Image.fromarray(arr)
        cleaned.save(path)
        print(f"Cleaned {path}")

def generate_deck_html():
    clean_template_backgrounds()
    
    html = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>MediVerse - CareReceipt BUILD 2036 Prototype Submission</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800;900&family=Inter:wght@400;500;600;700&display=swap');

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
    background-color: #0b0f19;
    font-family: 'Poppins', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    color: #0F172A;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .slide {
    width: 1920px;
    height: 1080px;
    position: relative;
    overflow: hidden;
    page-break-after: always;
    break-after: page;
    background-size: 1920px 1080px;
    background-position: center;
    background-repeat: no-repeat;
    background-color: #FFFFFF;
  }

  /* Slide Backgrounds */
  #slide-1 { background-image: url('template_pages/page_01.png'); }
  #slide-2 { background-image: url('template_pages/page_02.png'); }
  #slide-3 { background-image: url('template_pages/page_03.png'); }
  #slide-4 { background-image: url('template_pages/page_04.png'); }
  #slide-5 { background-image: url('template_pages/page_05.png'); }
  #slide-6 { background-image: url('template_pages/page_06.png'); }
  #slide-7 { background-image: url('template_pages/page_07.png'); }
  #slide-8 { background-image: url('template_pages/page_08.png'); }
  #slide-9 { background-image: url('template_pages/page_09.png'); }
  #slide-10 { background-image: url('template_pages/page_10.png'); }
  #slide-11 { background-image: url('template_pages/page_11.png'); }
  #slide-12 { background-image: url('template_pages/page_12.png'); }
  #slide-13 { background-image: url('template_pages/page_13.png'); }
  #slide-14 { background-image: url('template_pages/page_14.png'); }
  #slide-15 { background-image: url('template_pages/page_15.png'); }

  /* Standard Content Container across Slides 2 to 14 */
  .slide-content {
    position: absolute;
    left: 80px;
    top: 305px;
    width: 1760px;
    height: 715px;
    display: flex;
    flex-direction: column;
  }

  /* Typography Rules: Body >= 28px, Captions >= 22px, Footnotes >= 18px */
  .text-hero { font-size: 38px; font-weight: 800; line-height: 1.25; color: #0F172A; }
  .text-h1 { font-size: 32px; font-weight: 700; line-height: 1.25; color: #0F172A; }
  .text-h2 { font-size: 28px; font-weight: 700; line-height: 1.3; color: #0F172A; }
  .text-h3 { font-size: 24px; font-weight: 600; line-height: 1.3; color: #0F172A; }
  .text-body { font-size: 28px; font-weight: 400; line-height: 1.4; color: #1E293B; }
  .text-body-bold { font-size: 28px; font-weight: 600; line-height: 1.4; color: #0F172A; }
  .text-caption { font-size: 22px; font-weight: 400; line-height: 1.35; color: #475569; }
  .text-caption-bold { font-size: 22px; font-weight: 600; line-height: 1.35; color: #0F172A; }
  .text-footnote { font-size: 18px; font-weight: 400; line-height: 1.4; color: #64748B; }

  /* Color Palette */
  .color-red { color: #E51A24; }
  .color-navy { color: #0F172A; }
  .color-blue { color: #2563EB; }
  .color-slate { color: #475569; }

  /* Cards & UI Elements */
  .card-white {
    background: #FFFFFF;
    border: 2px solid #E2E8F0;
    border-radius: 18px;
    padding: 20px;
    box-shadow: 0 4px 14px rgba(15, 23, 42, 0.05);
  }

  .card-subtle {
    background: #F8FAFC;
    border: 2px solid #E2E8F0;
    border-radius: 16px;
    padding: 18px;
  }

  .card-red {
    background: #FEF2F2;
    border: 2px solid #FCA5A5;
    border-radius: 16px;
    padding: 20px;
  }

  .badge-red {
    display: inline-block;
    background: #FEE2E2;
    color: #DC2626;
    font-size: 18px;
    font-weight: 700;
    padding: 4px 12px;
    border-radius: 8px;
    border: 1px solid #FCA5A5;
  }

  .badge-navy {
    display: inline-block;
    background: #E2E8F0;
    color: #0F172A;
    font-size: 18px;
    font-weight: 700;
    padding: 4px 12px;
    border-radius: 8px;
  }

  .badge-blue {
    display: inline-block;
    background: #DBEAFE;
    color: #1D4ED8;
    font-size: 18px;
    font-weight: 700;
    padding: 4px 12px;
    border-radius: 8px;
    border: 1px solid #BFDBFE;
  }

  /* Utility Flex/Grid */
  .flex-row { display: flex; flex-direction: row; }
  .flex-col { display: flex; flex-direction: column; }
  .items-center { align-items: center; }
  .justify-between { justify-content: space-between; }
  .justify-center { justify-content: center; }
  .gap-12 { gap: 12px; }
  .gap-16 { gap: 16px; }
  .gap-20 { gap: 20px; }
  .flex-1 { flex: 1; }
</style>
</head>
<body>

<!-- ==========================================
     SLIDE 1: TITLE & TEAM
     ========================================== -->
<div class="slide" id="slide-1">
  <div style="position: absolute; left: 100px; top: 670px; width: 1720px;">
    <!-- Team Name -->
    <div style="display: flex; align-items: baseline; gap: 20px; margin-bottom: 24px;">
      <span style="font-size: 34px; font-weight: 700; color: #0F172A;">Team Name :</span>
      <span style="font-size: 42px; font-weight: 800; color: #E51A24; letter-spacing: 1px;">MediVerse</span>
      <span style="font-size: 28px; font-weight: 600; color: #475569; margin-left: 20px; background: #F1F5F9; padding: 6px 18px; border-radius: 12px; border: 1px solid #CBD5E1;">Product: CareReceipt</span>
    </div>

    <!-- Team Leader Name & Members -->
    <div style="display: flex; align-items: baseline; gap: 20px; margin-bottom: 28px;">
      <span style="font-size: 34px; font-weight: 700; color: #0F172A;">Team Leader Name :</span>
      <span style="font-size: 36px; font-weight: 700; color: #0F172A;">Sreeparvathy N</span>
      <span style="font-size: 24px; font-weight: 500; color: #64748B; margin-left: 30px;">
        Team Members: <strong style="color: #1E293B; font-weight: 600;">Alan K Albin, Sneha Maria Joseph</strong>
      </span>
    </div>

    <!-- Problem Statement -->
    <div style="display: flex; align-items: flex-start; gap: 20px;">
      <span style="font-size: 34px; font-weight: 700; color: #0F172A; white-space: nowrap; margin-top: 2px;">Problem Statement :</span>
      <div style="font-size: 28px; font-weight: 500; line-height: 1.45; color: #1E293B; background: #FFFFFF; padding: 18px 24px; border-radius: 16px; border: 2px solid #E2E8F0; box-shadow: 0 4px 12px rgba(15,23,42,0.04); max-width: 1300px;">
        &ldquo;Patient records are scattered across hospitals, so tests get repeated. The people who need care most, such as seniors, people with disabilities, and patients without smartphones, face the hardest queues, language barriers, and navigation, with no safe way to carry their own health history.&rdquo;
      </div>
    </div>
  </div>
</div>

<!-- ==========================================
     SLIDE 2: BRIEF ABOUT THE PROTOTYPE
     ========================================== -->
<div class="slide" id="slide-2">
  <div class="slide-content">
    <!-- One-line core vision card -->
    <div class="card-white" style="border-left: 8px solid #E51A24; padding: 16px 24px; margin-bottom: 18px;">
      <div class="text-body-bold" style="color: #0F172A; font-size: 28px;">
        &ldquo;CareReceipt is a card-first hospital system. Verified test receipts travel with the patient, the doctor sees them before ordering, and every step works for seniors and people with disabilities.&rdquo;
      </div>
    </div>

    <!-- Scenario Heading -->
    <div style="margin-bottom: 14px; display: flex; align-items: center; justify-content: space-between;">
      <div class="text-h2" style="font-size: 26px; color: #E51A24;">
        <span class="badge-red" style="font-size: 18px; vertical-align: middle; margin-right: 12px;">WALKTHROUGH</span>
        An imagined scenario: Ramesh Kumar, 67 (Retired farmer, reads Hindi, walks with stick)
      </div>
      <div class="text-caption" style="color: #64748B;">
        Brain MRI conducted 6 weeks ago &bull; Hospital report lost &bull; Avoids redundant repeat scan
      </div>
    </div>

    <!-- 5 Illustrated Step Cards -->
    <div class="flex-row gap-16 flex-1">
      <!-- Step 1 -->
      <div class="card-subtle flex-1 flex-col justify-between" style="border-top: 6px solid #2563EB;">
        <div>
          <div class="flex-row items-center gap-12" style="margin-bottom: 12px;">
            <div style="width: 48px; height: 48px; background: #DBEAFE; border-radius: 12px; display: flex; align-items: center; justify-content: center;">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#1D4ED8" stroke-width="2.2"><rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>
            </div>
            <div>
              <span class="badge-navy" style="font-size: 15px; padding: 2px 8px;">STEP 1</span>
              <div class="text-h3" style="font-size: 22px; margin-top: 2px;">1. Symbol Kiosk</div>
            </div>
          </div>
          <ul style="margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 8px;">
            <li class="text-caption-bold">Taps card at kiosk with large symbols in Hindi.</li>
            <li class="text-caption">Zero typing or smartphone required for check-in.</li>
          </ul>
        </div>
        <div class="text-footnote" style="color: #2563EB; font-weight: 600; margin-top: 8px;">Self Kiosk &bull; Offline NFC/QR</div>
      </div>

      <!-- Step 2 -->
      <div class="card-subtle flex-1 flex-col justify-between" style="border-top: 6px solid #E51A24;">
        <div>
          <div class="flex-row items-center gap-12" style="margin-bottom: 12px;">
            <div style="width: 48px; height: 48px; background: #FEE2E2; border-radius: 12px; display: flex; align-items: center; justify-content: center;">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#DC2626" stroke-width="2.2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            </div>
            <div>
              <span class="badge-red" style="font-size: 15px; padding: 2px 8px;">STEP 2</span>
              <div class="text-h3" style="font-size: 22px; margin-top: 2px;">2. Linked Tokens</div>
            </div>
          </div>
          <ul style="margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 8px;">
            <li class="text-caption-bold">Gets priority queue token for senior mobility.</li>
            <li class="text-caption">Daughter gets linked companion token to stay together.</li>
          </ul>
        </div>
        <div class="text-footnote" style="color: #DC2626; font-weight: 600; margin-top: 8px;">Smart Queue &bull; 1-in-10 Rule</div>
      </div>

      <!-- Step 3 -->
      <div class="card-subtle flex-1 flex-col justify-between" style="border-top: 6px solid #059669;">
        <div>
          <div class="flex-row items-center gap-12" style="margin-bottom: 12px;">
            <div style="width: 48px; height: 48px; background: #D1FAE5; border-radius: 12px; display: flex; align-items: center; justify-content: center;">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2.2"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>
            </div>
            <div>
              <span class="badge-navy" style="font-size: 15px; padding: 2px 8px;">STEP 3</span>
              <div class="text-h3" style="font-size: 22px; margin-top: 2px;">3. Step-Free Map</div>
            </div>
          </div>
          <ul style="margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 8px;">
            <li class="text-caption-bold">Interactive map charts obstacle-free path avoiding stairs.</li>
            <li class="text-caption">Guided directly via operational platform lift.</li>
          </ul>
        </div>
        <div class="text-footnote" style="color: #059669; font-weight: 600; margin-top: 8px;">Accessibility Map &bull; Dijkstra Engine</div>
      </div>

      <!-- Step 4 -->
      <div class="card-subtle flex-1 flex-col justify-between" style="border-top: 6px solid #7C3AED;">
        <div>
          <div class="flex-row items-center gap-12" style="margin-bottom: 12px;">
            <div style="width: 48px; height: 48px; background: #EDE9FE; border-radius: 12px; display: flex; align-items: center; justify-content: center;">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" stroke-width="2.2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
            </div>
            <div>
              <span class="badge-navy" style="font-size: 15px; padding: 2px 8px;">STEP 4</span>
              <div class="text-h3" style="font-size: 22px; margin-top: 2px;">4. Duplicate Warning</div>
            </div>
          </div>
          <ul style="margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 8px;">
            <li class="text-caption-bold">Doctor sees earlier MRI with hospital and date.</li>
            <li class="text-caption">Advisory warning alerts doctor before ordering repeat.</li>
          </ul>
        </div>
        <div class="text-footnote" style="color: #7C3AED; font-weight: 600; margin-top: 8px;">Doctor Console &bull; Non-Blocking</div>
      </div>

      <!-- Step 5 -->
      <div class="card-subtle flex-1 flex-col justify-between" style="border-top: 6px solid #0D9488;">
        <div>
          <div class="flex-row items-center gap-12" style="margin-bottom: 12px;">
            <div style="width: 48px; height: 48px; background: #CCFBF1; border-radius: 12px; display: flex; align-items: center; justify-content: center;">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#0D9488" stroke-width="2.2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
            </div>
            <div>
              <span class="badge-navy" style="font-size: 15px; padding: 2px 8px;">STEP 5</span>
              <div class="text-h3" style="font-size: 22px; margin-top: 2px;">5. Private Summary</div>
            </div>
          </div>
          <ul style="margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 8px;">
            <li class="text-caption-bold">Records stay encrypted, opening only with PIN.</li>
            <li class="text-caption">Hindi prescription and instructions reach WhatsApp.</li>
          </ul>
        </div>
        <div class="text-footnote" style="color: #0D9488; font-weight: 600; margin-top: 8px;">Pharmacy &bull; Patient Care Summary</div>
      </div>
    </div>
  </div>
</div>

<!-- ==========================================
     SLIDE 3: OPPORTUNITY & DIFFERENTIATION
     ========================================== -->
<div class="slide" id="slide-3">
  <div class="slide-content">
    <!-- Header with badges -->
    <div style="margin-bottom: 16px; display: flex; align-items: center; justify-content: space-between;">
      <div>
        <span class="badge-navy" style="vertical-align: middle;">DIFFERENTIATION</span>
        <span class="text-h2" style="margin-left: 14px; vertical-align: middle;">ABDM / ABHA App vs CareReceipt</span>
      </div>
      <div class="text-caption" style="color: #64748B;">
        Bridging the critical digital divide in outpatient public healthcare
      </div>
    </div>

    <!-- 3-Column Layout -->
    <div class="flex-row gap-20 flex-1">
      <!-- Col 1: Comparison Table -->
      <div class="card-white" style="flex: 1.15; padding: 18px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 22px;">
          <thead>
            <tr style="border-bottom: 2px solid #CBD5E1; text-align: left;">
              <th style="padding: 10px 12px; color: #475569; font-weight: 600; width: 28%;">Capability</th>
              <th style="padding: 10px 12px; color: #475569; font-weight: 600; width: 34%;">ABDM / ABHA App</th>
              <th style="padding: 10px 12px; color: #DC2626; font-weight: 700; width: 38%;">MediVerse CareReceipt</th>
            </tr>
          </thead>
          <tbody>
            <tr style="border-bottom: 1px solid #E2E8F0;">
              <td style="padding: 10px 12px; font-weight: 600; color: #0F172A;">Needs smartphone &amp; app</td>
              <td style="padding: 10px 12px; color: #475569;">Yes (app mandatory)</td>
              <td style="padding: 10px 12px; color: #0F172A; font-weight: 700;">Card works without phone</td>
            </tr>
            <tr style="border-bottom: 1px solid #E2E8F0; background: #F8FAFC;">
              <td style="padding: 10px 12px; font-weight: 600; color: #0F172A;">Records move between hospitals</td>
              <td style="padding: 10px 12px; color: #475569;">Consent retrieval over network</td>
              <td style="padding: 10px 12px; color: #0F172A; font-weight: 700;">Signed receipts travel on card</td>
            </tr>
            <tr style="border-bottom: 1px solid #E2E8F0;">
              <td style="padding: 10px 12px; font-weight: 600; color: #0F172A;">Warning at order time</td>
              <td style="padding: 10px 12px; color: #475569;">Depends on record retrieval</td>
              <td style="padding: 10px 12px; color: #0F172A; font-weight: 700;">Built into doctor console</td>
            </tr>
            <tr style="border-bottom: 1px solid #E2E8F0; background: #F8FAFC;">
              <td style="padding: 10px 12px; font-weight: 600; color: #0F172A;">Accessibility built in</td>
              <td style="padding: 10px 12px; color: #475569;">App-based interface</td>
              <td style="padding: 10px 12px; color: #0F172A; font-weight: 700;">Symbol kiosk, priority queue, map</td>
            </tr>
          </tbody>
        </table>

        <!-- Road-map alignment note -->
        <div style="margin-top: 14px; padding: 12px 16px; background: #EFF6FF; border-radius: 12px; border: 1px solid #BFDBFE;">
          <span class="text-caption-bold" style="color: #1E40AF;">
            &bull; MediVerse complements ABDM; ABHA linking is on our roadmap.
          </span>
        </div>
      </div>

      <!-- Col 2: How It Solves the Problem -->
      <div class="card-white" style="flex: 0.95; padding: 18px; display: flex; flex-direction: column; justify-content: space-between;">
        <div>
          <div style="margin-bottom: 12px;">
            <span class="badge-red">SOLUTION</span>
            <span class="text-h2" style="font-size: 26px; margin-left: 10px; vertical-align: middle;">How It Solves the Problem</span>
          </div>

          <div style="display: flex; flex-direction: column; gap: 12px;">
            <div class="card-subtle" style="padding: 14px 16px;">
              <div class="text-body-bold" style="font-size: 22px; color: #0F172A; margin-bottom: 4px;">1. Offline Verified History</div>
              <div class="text-caption">Hospital-signed receipts on card alert doctors instantly before repeat tests.</div>
            </div>

            <div class="card-subtle" style="padding: 14px 16px;">
              <div class="text-body-bold" style="font-size: 22px; color: #0F172A; margin-bottom: 4px;">2. Zero-Barrier Access</div>
              <div class="text-caption">Touch symbol kiosks and priority queues work without smartphone or literacy.</div>
            </div>

            <div class="card-subtle" style="padding: 14px 16px;">
              <div class="text-body-bold" style="font-size: 22px; color: #0F172A; margin-bottom: 4px;">3. Privacy by Design</div>
              <div class="text-caption">Records stay encrypted on-card; central servers hold zero clinical data.</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Col 3: Unique Selling Proposition -->
      <div class="card-white" style="flex: 0.9; padding: 18px; border-top: 8px solid #E51A24; display: flex; flex-direction: column; justify-content: space-between;">
        <div>
          <div style="margin-bottom: 12px;">
            <span class="badge-red">VALUE</span>
            <span class="text-h2" style="font-size: 26px; margin-left: 10px; vertical-align: middle;">Unique Selling Proposition</span>
          </div>

          <div class="card-red" style="margin-bottom: 14px; padding: 16px;">
            <div class="text-body-bold" style="color: #DC2626; font-size: 26px; line-height: 1.35;">
              &ldquo;Works without a smartphone. Verified history travels with the patient. Accessibility built in.&rdquo;
            </div>
          </div>

          <ul style="margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 10px;">
            <li class="text-caption-bold">100% offline cryptographic verification</li>
            <li class="text-caption-bold">Inclusive senior &amp; disability priority queue</li>
            <li class="text-caption-bold">Doctor retains full decision authority</li>
          </ul>
        </div>
      </div>
    </div>

    <!-- Footnote Sources -->
    <div style="margin-top: 12px; text-align: left;">
      <span class="text-footnote" style="font-size: 16px; color: #64748B;">
        <strong>Sources:</strong> ABDM Scan and Share manual (abdm.gov.in); HMPI report &ldquo;From Infrastructure to Impact&rdquo; (hmpi.org, July 2026); BMC Health Services Research article on ABHA adoption (link.springer.com/article/10.1186/s12913-026-14314-7); Cureus study on ABHA barriers in Jharkhand (ncbi.nlm.nih.gov/pmc/articles/PMC13738156). Contextual references only.
      </span>
    </div>
  </div>
</div>

<!-- ==========================================
     SLIDE 4: LIST OF FEATURES
     ========================================== -->
<div class="slide" id="slide-4">
  <div class="slide-content">
    <!-- Header with badges -->
    <div style="margin-bottom: 14px; display: flex; align-items: center; justify-content: space-between;">
      <div>
        <span class="badge-red" style="vertical-align: middle;">PROBLEM &rarr; FEATURE MAPPING</span>
        <span class="text-h2" style="margin-left: 14px; vertical-align: middle;">Verified implementation across active codebase components</span>
      </div>
    </div>

    <!-- 10 Features in 2 Columns x 5 Rows -->
    <div class="flex-col gap-12 flex-1 justify-between">
      <!-- Row 1 -->
      <div class="flex-row gap-16 flex-1">
        <div class="card-white flex-1 flex-row items-center gap-16" style="padding: 12px 16px;">
          <div class="badge-red" style="font-size: 14px; width: 110px; text-align: center; flex-shrink: 0;">DOCTOR BLIND</div>
          <div>
            <div class="text-caption-bold" style="font-size: 20px;">Hospital-Signed Receipts on Health Card</div>
            <div class="text-caption" style="font-size: 18px;">Doctors cannot see earlier tests &rarr; Verified offline receipts travel with patient.</div>
          </div>
        </div>
        <div class="card-white flex-1 flex-row items-center gap-16" style="padding: 12px 16px;">
          <div class="badge-navy" style="font-size: 14px; width: 110px; text-align: center; flex-shrink: 0;">STAIRS</div>
          <div>
            <div class="text-caption-bold" style="font-size: 20px;">Step-Free Indoor Hospital Map</div>
            <div class="text-caption" style="font-size: 18px;">Wheelchair barriers &rarr; Dijkstra pathfinding routes via platform lift avoiding stairs.</div>
          </div>
        </div>
      </div>

      <!-- Row 2 -->
      <div class="flex-row gap-16 flex-1">
        <div class="card-white flex-1 flex-row items-center gap-16" style="padding: 12px 16px;">
          <div class="badge-red" style="font-size: 14px; width: 110px; text-align: center; flex-shrink: 0;">REPEAT TESTS</div>
          <div>
            <div class="text-caption-bold" style="font-size: 20px;">Advisory Duplicate Warning (Never Blocks)</div>
            <div class="text-caption" style="font-size: 18px;">Tests repeated unnecessarily &rarr; Prior scan warning alerts; doctor always decides.</div>
          </div>
        </div>
        <div class="card-white flex-1 flex-row items-center gap-16" style="padding: 12px 16px;">
          <div class="badge-navy" style="font-size: 14px; width: 110px; text-align: center; flex-shrink: 0;">SECURITY</div>
          <div>
            <div class="text-caption-bold" style="font-size: 20px;">Encrypted Card with ECDH Handshake</div>
            <div class="text-caption" style="font-size: 18px;">Privacy risks &rarr; 6-digit PIN encryption and match-code verified phone handshake.</div>
          </div>
        </div>
      </div>

      <!-- Row 3 -->
      <div class="flex-row gap-16 flex-1">
        <div class="card-white flex-1 flex-row items-center gap-16" style="padding: 12px 16px;">
          <div class="badge-red" style="font-size: 14px; width: 110px; text-align: center; flex-shrink: 0;">LANGUAGE</div>
          <div>
            <div class="text-caption-bold" style="font-size: 20px;">Multilingual Touch Symbol Kiosk</div>
            <div class="text-caption" style="font-size: 18px;">Cannot read English signs &rarr; English, Hindi, and Malayalam symbol navigation.</div>
          </div>
        </div>
        <div class="card-white flex-1 flex-row items-center gap-16" style="padding: 12px 16px;">
          <div class="badge-navy" style="font-size: 14px; width: 110px; text-align: center; flex-shrink: 0;">LOST CARD</div>
          <div>
            <div class="text-caption-bold" style="font-size: 20px;">High-Entropy Printed Recovery Code</div>
            <div class="text-caption" style="font-size: 18px;">Lost card &rarr; Printed one-time recovery code allows safe key recovery to new card.</div>
          </div>
        </div>
      </div>

      <!-- Row 4 -->
      <div class="flex-row gap-16 flex-1">
        <div class="card-white flex-1 flex-row items-center gap-16" style="padding: 12px 16px;">
          <div class="badge-red" style="font-size: 14px; width: 110px; text-align: center; flex-shrink: 0;">QUEUE CHAOS</div>
          <div>
            <div class="text-caption-bold" style="font-size: 20px;">Smart Queue with 1-in-10 Senior Priority</div>
            <div class="text-caption" style="font-size: 18px;">Long unclear queues &rarr; Priority interleaving and audio alerts 5 tokens ahead.</div>
          </div>
        </div>
        <div class="card-white flex-1 flex-row items-center gap-16" style="padding: 12px 16px;">
          <div class="badge-navy" style="font-size: 14px; width: 110px; text-align: center; flex-shrink: 0;">ADHERENCE</div>
          <div>
            <div class="text-caption-bold" style="font-size: 20px;">Multilingual Summary &amp; WhatsApp Schedule</div>
            <div class="text-caption" style="font-size: 18px;">Patients cannot follow notes &rarr; Doctor-approved Hindi/Malayalam instructions to family.</div>
          </div>
        </div>
      </div>

      <!-- Row 5 -->
      <div class="flex-row gap-16 flex-1">
        <div class="card-white flex-1 flex-row items-center gap-16" style="padding: 12px 16px;">
          <div class="badge-red" style="font-size: 14px; width: 110px; text-align: center; flex-shrink: 0;">SEPARATION</div>
          <div>
            <div class="text-caption-bold" style="font-size: 20px;">Linked Attendant Companion Co-Tokens</div>
            <div class="text-caption" style="font-size: 18px;">Caregiver separated &rarr; Linked tokens ensure patient and caregiver enter together.</div>
          </div>
        </div>
        <div class="card-white flex-1 flex-row items-center gap-16" style="padding: 12px 16px;">
          <div class="badge-navy" style="font-size: 14px; width: 110px; text-align: center; flex-shrink: 0;">DOCTOR TIME</div>
          <div>
            <div class="text-caption-bold" style="font-size: 20px;">Console with Trajectory Chart &amp; AI Brief</div>
            <div class="text-caption" style="font-size: 18px;">Doctor time constrained &rarr; Longitudinal biomarker slope and decision support brief.</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>

<!-- ==========================================
     SLIDE 5: PROCESS FLOW DIAGRAM
     ========================================== -->
<div class="slide" id="slide-5">
  <div class="slide-content">
    <!-- Header with badges -->
    <div style="margin-bottom: 14px; display: flex; align-items: center; justify-content: space-between;">
      <div class="text-h2" style="font-size: 26px; color: #DC2626;">
        End-to-End Hospital Process Flow: <span style="color: #0F172A;">Offline-First Patient Journey</span>
      </div>
      <span class="badge-navy">Zero Central Plaintext Storage</span>
    </div>

    <!-- Process Flow Steps (Horizontal Pipeline) -->
    <div class="card-white" style="margin-bottom: 16px; padding: 18px 20px;">
      <div class="flex-row items-center justify-between">
        <!-- Step 1 -->
        <div style="text-align: center; width: 190px;">
          <div class="card-subtle" style="border: 2px solid #2563EB; padding: 12px 8px;">
            <div class="text-caption-bold" style="color: #1D4ED8; font-size: 20px;">1. Check-In</div>
            <div class="text-footnote" style="margin-top: 4px;">Card / QR Tap<br>at Kiosk</div>
          </div>
        </div>
        <div style="font-size: 24px; color: #94A3B8; font-weight: 700;">&rarr;</div>

        <!-- Step 2 -->
        <div style="text-align: center; width: 190px;">
          <div class="card-subtle" style="border: 2px solid #2563EB; padding: 12px 8px;">
            <div class="text-caption-bold" style="color: #1D4ED8; font-size: 20px;">2. Adaptation</div>
            <div class="text-footnote" style="margin-top: 4px;">Language &amp;<br>Accessibility</div>
          </div>
        </div>
        <div style="font-size: 24px; color: #94A3B8; font-weight: 700;">&rarr;</div>

        <!-- Step 3 -->
        <div style="text-align: center; width: 190px;">
          <div class="card-subtle" style="border: 2px solid #DC2626; padding: 12px 8px;">
            <div class="text-caption-bold" style="color: #DC2626; font-size: 20px;">3. Queue</div>
            <div class="text-footnote" style="margin-top: 4px;">Priority &amp;<br>Attendant Token</div>
          </div>
        </div>
        <div style="font-size: 24px; color: #94A3B8; font-weight: 700;">&rarr;</div>

        <!-- Step 4 -->
        <div style="text-align: center; width: 190px;">
          <div class="card-subtle" style="border: 2px solid #7C3AED; padding: 12px 8px;">
            <div class="text-caption-bold" style="color: #6D28D9; font-size: 20px;">4. Doctor Console</div>
            <div class="text-footnote" style="margin-top: 4px;">PIN or Phone<br>Handshake</div>
          </div>
        </div>
        <div style="font-size: 24px; color: #94A3B8; font-weight: 700;">&rarr;</div>

        <!-- Step 5 -->
        <div style="text-align: center; width: 190px;">
          <div class="card-subtle" style="border: 2px solid #DC2626; padding: 12px 8px;">
            <div class="text-caption-bold" style="color: #DC2626; font-size: 20px;">5. Duplicate Check</div>
            <div class="text-footnote" style="margin-top: 4px;">Warning (Never<br>Blocks)</div>
          </div>
        </div>
        <div style="font-size: 24px; color: #94A3B8; font-weight: 700;">&rarr;</div>

        <!-- Step 6 -->
        <div style="text-align: center; width: 190px;">
          <div class="card-subtle" style="border: 2px solid #059669; padding: 12px 8px;">
            <div class="text-caption-bold" style="color: #047857; font-size: 20px;">6. Lab / Imaging</div>
            <div class="text-footnote" style="margin-top: 4px;">Hospital Signs<br>Receipt</div>
          </div>
        </div>
        <div style="font-size: 24px; color: #94A3B8; font-weight: 700;">&rarr;</div>

        <!-- Step 7 -->
        <div style="text-align: center; width: 190px;">
          <div class="card-subtle" style="border: 2px solid #0D9488; padding: 12px 8px;">
            <div class="text-caption-bold" style="color: #0F766E; font-size: 20px;">7. Discharge</div>
            <div class="text-footnote" style="margin-top: 4px;">WhatsApp<br>Schedule</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Actors & Roles Section -->
    <div class="card-white flex-1" style="padding: 18px 20px;">
      <div style="margin-bottom: 12px;">
        <span class="badge-red">ACTORS</span>
        <span class="text-h2" style="font-size: 24px; margin-left: 10px; vertical-align: middle;">System Roles &amp; Real-World Responsibilities</span>
      </div>

      <div class="flex-row gap-16" style="height: 290px;">
        <div class="card-subtle flex-1 flex-col justify-between" style="border-left: 5px solid #2563EB; padding: 14px;">
          <div>
            <div class="text-body-bold" style="font-size: 22px; color: #1D4ED8; margin-bottom: 8px;">Patient &amp; Attendant</div>
            <div class="text-caption">Taps card, follows step-free map, enters clinic together with linked token.</div>
          </div>
        </div>

        <div class="card-subtle flex-1 flex-col justify-between" style="border-left: 5px solid #7C3AED; padding: 14px;">
          <div>
            <div class="text-body-bold" style="font-size: 22px; color: #6D28D9; margin-bottom: 8px;">Attending Doctor</div>
            <div class="text-caption">Reviews offline verified receipts, receives duplicate warnings, decides order.</div>
          </div>
        </div>

        <div class="card-subtle flex-1 flex-col justify-between" style="border-left: 5px solid #059669; padding: 14px;">
          <div>
            <div class="text-body-bold" style="font-size: 22px; color: #047857; margin-bottom: 8px;">Lab / Radiology Tech</div>
            <div class="text-caption">Performs diagnostic assay, signs digital receipt with hospital key.</div>
          </div>
        </div>

        <div class="card-subtle flex-1 flex-col justify-between" style="border-left: 5px solid #0D9488; padding: 14px;">
          <div>
            <div class="text-body-bold" style="font-size: 22px; color: #0F766E; margin-bottom: 8px;">Pharmacist</div>
            <div class="text-caption">Dispenses prescribed drugs, verifies dosages, generates pictorial schedule.</div>
          </div>
        </div>

        <div class="card-subtle flex-1 flex-col justify-between" style="border-left: 5px solid #0F172A; padding: 14px;">
          <div>
            <div class="text-body-bold" style="font-size: 22px; color: #0F172A; margin-bottom: 8px;">Hospital Admin</div>
            <div class="text-caption">Inspects privacy proofs, anonymous queue times, and duplicate warnings.</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>

<!-- ==========================================
     SLIDE 6: WIREFRAMES / MOCK DIAGRAMS
     ========================================== -->
<div class="slide" id="slide-6">
  <div class="slide-content">
    <!-- Header with badges -->
    <div style="margin-bottom: 14px; display: flex; align-items: center; justify-content: space-between;">
      <div>
        <span class="badge-navy" style="vertical-align: middle;">LOW-FIDELITY ARCHITECTURAL BLUEPRINTS</span>
        <span class="text-h2" style="margin-left: 14px; vertical-align: middle;">Core interface layouts designed for accessibility and clinical focus</span>
      </div>
    </div>

    <!-- 3 Wireframe Cards -->
    <div class="flex-row gap-20 flex-1">
      <!-- Wireframe 1: Kiosk -->
      <div class="card-white flex-1 flex-col" style="border: 2px dashed #94A3B8; padding: 18px;">
        <div class="text-body-bold" style="font-size: 22px; margin-bottom: 4px;">1. Self-Service Kiosk Terminal</div>
        <div class="text-caption" style="font-size: 18px; margin-bottom: 12px; color: #64748B;">High-contrast symbols, zero typing check-in</div>
        
        <!-- Mockup Visual -->
        <div style="background: #F8FAFC; border: 2px solid #CBD5E1; border-radius: 12px; padding: 14px; flex: 1; display: flex; flex-direction: column; justify-content: space-between;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
            <div style="width: 80px; height: 16px; background: #94A3B8; border-radius: 4px;"></div>
            <div style="display: flex; gap: 8px;">
              <div style="width: 30px; height: 16px; background: #64748B; border-radius: 4px;"></div>
              <div style="width: 40px; height: 16px; background: #CBD5E1; border-radius: 4px;"></div>
            </div>
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; flex: 1;">
            <div style="background: #EFF6FF; border: 2px solid #93C5FD; border-radius: 10px; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 10px;">
              <div style="width: 36px; height: 36px; background: #2563EB; border-radius: 8px; margin-bottom: 8px;"></div>
              <div style="width: 60px; height: 10px; background: #93C5FD; border-radius: 3px;"></div>
            </div>
            <div style="background: #F0FDF4; border: 2px solid #86EFAC; border-radius: 10px; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 10px;">
              <div style="width: 36px; height: 36px; background: #16A34A; border-radius: 8px; margin-bottom: 8px;"></div>
              <div style="width: 60px; height: 10px; background: #86EFAC; border-radius: 3px;"></div>
            </div>
            <div style="background: #FEF9C3; border: 2px solid #FDE047; border-radius: 10px; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 10px;">
              <div style="width: 36px; height: 36px; background: #CA8A04; border-radius: 8px; margin-bottom: 8px;"></div>
              <div style="width: 60px; height: 10px; background: #FDE047; border-radius: 3px;"></div>
            </div>
            <div style="background: #FAF5FF; border: 2px solid #D8B4FE; border-radius: 10px; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 10px;">
              <div style="width: 36px; height: 36px; background: #9333EA; border-radius: 8px; margin-bottom: 8px;"></div>
              <div style="width: 60px; height: 10px; background: #D8B4FE; border-radius: 3px;"></div>
            </div>
          </div>

          <div style="margin-top: 10px; padding: 8px; background: #FFFFFF; border: 1px dashed #94A3B8; border-radius: 8px; text-align: center;">
            <span class="text-footnote" style="font-size: 14px;">[ Camera QR Viewfinder / Enter Card ID ]</span>
          </div>
        </div>
      </div>

      <!-- Wireframe 2: Doctor Console -->
      <div class="card-white flex-1 flex-col" style="border: 2px dashed #94A3B8; padding: 18px;">
        <div class="text-body-bold" style="font-size: 22px; margin-bottom: 4px;">2. Doctor Consultation Console</div>
        <div class="text-caption" style="font-size: 18px; margin-bottom: 12px; color: #64748B;">Queue list, duplicate warning, trajectory chart</div>
        
        <!-- Mockup Visual -->
        <div style="background: #F8FAFC; border: 2px solid #CBD5E1; border-radius: 12px; padding: 14px; flex: 1; display: flex; flex-direction: column; justify-content: space-between;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
            <div style="width: 100px; height: 18px; background: #475569; border-radius: 4px;"></div>
            <div style="width: 70px; height: 20px; background: #16A34A; border-radius: 6px;"></div>
          </div>

          <!-- Duplicate Alert Strip -->
          <div style="background: #FEE2E2; border: 2px solid #F87171; border-radius: 8px; padding: 8px 12px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
            <div style="width: 150px; height: 12px; background: #DC2626; border-radius: 3px;"></div>
            <div style="display: flex; gap: 6px;">
              <div style="width: 44px; height: 16px; background: #16A34A; border-radius: 4px;"></div>
              <div style="width: 44px; height: 16px; background: #CBD5E1; border-radius: 4px;"></div>
            </div>
          </div>

          <!-- Chart Area -->
          <div style="background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 8px; padding: 10px; flex: 1; display: flex; flex-direction: column; justify-content: center; position: relative;">
            <div style="width: 120px; height: 10px; background: #64748B; border-radius: 3px; position: absolute; top: 8px; left: 8px;"></div>
            <!-- Trend line SVG -->
            <svg width="100%" height="80" viewBox="0 0 300 80" style="margin-top: 15px;">
              <line x1="20" y1="70" x2="280" y2="70" stroke="#E2E8F0" stroke-width="2"/>
              <path d="M 30 60 Q 150 45 270 20" fill="none" stroke="#7C3AED" stroke-width="3"/>
              <circle cx="30" cy="60" r="4" fill="#7C3AED"/>
              <circle cx="150" cy="45" r="4" fill="#7C3AED"/>
              <circle cx="270" cy="20" r="4" fill="#7C3AED"/>
            </svg>
          </div>

          <!-- Buttons at bottom -->
          <div style="display: flex; justify-content: space-between; margin-top: 10px;">
            <div style="width: 40px; height: 10px; background: #94A3B8; border-radius: 2px;"></div>
            <div style="width: 40px; height: 10px; background: #94A3B8; border-radius: 2px;"></div>
            <div style="width: 40px; height: 10px; background: #94A3B8; border-radius: 2px;"></div>
          </div>
        </div>
      </div>

      <!-- Wireframe 3: Virtual Health Card -->
      <div class="card-white flex-1 flex-col" style="border: 2px dashed #94A3B8; padding: 18px;">
        <div class="text-body-bold" style="font-size: 22px; margin-bottom: 4px;">3. Virtual Health Card</div>
        <div class="text-caption" style="font-size: 18px; margin-bottom: 12px; color: #64748B;">Patient-custody offline cryptographic token</div>
        
        <!-- Mockup Visual -->
        <div style="background: #F8FAFC; border: 2px solid #CBD5E1; border-radius: 12px; padding: 14px; flex: 1; display: flex; flex-direction: column; justify-content: space-between;">
          <!-- Card Graphic -->
          <div style="background: #064E3B; border-radius: 12px; padding: 14px; color: #FFFFFF; flex: 1; display: flex; flex-direction: column; justify-content: space-between;">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <div style="width: 28px; height: 22px; background: #F59E0B; border-radius: 4px;"></div>
              <div style="width: 60px; height: 12px; background: #34D399; border-radius: 3px;"></div>
            </div>
            <div>
              <div style="width: 100px; height: 14px; background: #FFFFFF; border-radius: 3px; margin-bottom: 6px;"></div>
              <div style="width: 130px; height: 10px; background: #6EE7B7; border-radius: 3px;"></div>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <div style="width: 60px; height: 10px; background: #6EE7B7; border-radius: 2px;"></div>
              <div style="width: 40px; height: 14px; background: #34D399; border-radius: 4px;"></div>
            </div>
          </div>

          <!-- PIN Pad hint -->
          <div style="margin-top: 12px; padding: 10px; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 8px; text-align: center;">
            <div style="width: 110px; height: 10px; background: #64748B; border-radius: 3px; margin: 0 auto 8px auto;"></div>
            <div style="display: flex; justify-content: center; gap: 6px;">
              <div style="width: 22px; height: 22px; border: 1px solid #CBD5E1; border-radius: 4px;"></div>
              <div style="width: 22px; height: 22px; border: 1px solid #CBD5E1; border-radius: 4px;"></div>
              <div style="width: 22px; height: 22px; border: 1px solid #CBD5E1; border-radius: 4px;"></div>
              <div style="width: 22px; height: 22px; border: 1px solid #CBD5E1; border-radius: 4px;"></div>
              <div style="width: 22px; height: 22px; border: 1px solid #CBD5E1; border-radius: 4px;"></div>
              <div style="width: 22px; height: 22px; border: 1px solid #CBD5E1; border-radius: 4px;"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>

<!-- ==========================================
     SLIDE 7: ARCHITECTURE DIAGRAM
     ========================================== -->
<div class="slide" id="slide-7">
  <div class="slide-content">
    <!-- Header with badges -->
    <div style="margin-bottom: 12px; display: flex; align-items: center; justify-content: space-between;">
      <div>
        <span class="badge-red" style="vertical-align: middle;">LAYERED ARCHITECTURE</span>
        <span class="text-h2" style="margin-left: 14px; vertical-align: middle;">Verified real code components &amp; cryptographic boundaries</span>
      </div>
      <span class="badge-navy">Zero Central Database Honeypot</span>
    </div>

    <!-- 4 Architecture Layers -->
    <div class="flex-col gap-12 flex-1 justify-between">
      <!-- Layer 1: Client UI -->
      <div class="card-white flex-row items-center justify-between" style="border-left: 8px solid #2563EB; padding: 12px 18px;">
        <div>
          <div class="text-body-bold" style="color: #1D4ED8; font-size: 22px;">1. Client UI Modules</div>
          <div class="text-caption" style="font-size: 18px;">React 19 &bull; Vite &bull; TypeScript</div>
        </div>
        <div class="flex-row gap-12">
          <span class="badge-navy" style="font-size: 15px;">Self Kiosk</span>
          <span class="badge-navy" style="font-size: 15px;">Card Wallet</span>
          <span class="badge-navy" style="font-size: 15px;">Doctor Console</span>
          <span class="badge-navy" style="font-size: 15px;">Lab Portal</span>
          <span class="badge-navy" style="font-size: 15px;">Radiology</span>
          <span class="badge-navy" style="font-size: 15px;">Pharmacy</span>
          <span class="badge-navy" style="font-size: 15px;">Indoor Map</span>
        </div>
      </div>

      <div style="text-align: center; color: #64748B; font-weight: 600; font-size: 14px; margin: -4px 0;">
        &darr; Local In-Browser Function Calls &amp; Reactive State &darr;
      </div>

      <!-- Layer 2: Cryptographic Engine -->
      <div class="card-white flex-row items-center justify-between" style="border-left: 8px solid #DC2626; padding: 12px 18px;">
        <div>
          <div class="text-body-bold" style="color: #DC2626; font-size: 22px;">2. Cryptographic Core</div>
          <div class="text-caption" style="font-size: 18px;">Web Crypto API (W3C Native)</div>
        </div>
        <div class="flex-row gap-12">
          <span class="badge-red" style="font-size: 15px;">ECDH P-256 Key Derivation</span>
          <span class="badge-red" style="font-size: 15px;">AES-GCM-256 Encrypted Records</span>
          <span class="badge-red" style="font-size: 15px;">ECDSA Offline Receipt Signing</span>
          <span class="badge-red" style="font-size: 15px;">PBKDF2 100k PIN Key Wrapping</span>
        </div>
      </div>

      <div style="text-align: center; color: #64748B; font-weight: 600; font-size: 14px; margin: -4px 0;">
        &darr; Anonymous Channel Synchronization &amp; Queue Telemetry &darr;
      </div>

      <!-- Layer 3: Cloud State Engine -->
      <div class="card-white flex-row items-center justify-between" style="border-left: 8px solid #D97706; padding: 12px 18px;">
        <div>
          <div class="text-body-bold" style="color: #D97706; font-size: 22px;">3. Cloud State Engine</div>
          <div class="text-caption" style="font-size: 18px;">Firebase Firestore (Anonymous Auth)</div>
        </div>
        <div class="flex-row gap-12">
          <span class="badge-navy" style="font-size: 15px;">Anonymous Auth (Zero PII)</span>
          <span class="badge-navy" style="font-size: 15px;">Priority Queue Real-Time Sync</span>
          <span class="badge-navy" style="font-size: 15px;">Ephemeral Doctor-Phone Channel</span>
          <span class="badge-navy" style="font-size: 15px;">Encrypted Receipt Storage</span>
        </div>
      </div>

      <div style="text-align: center; color: #64748B; font-weight: 600; font-size: 14px; margin: -4px 0;">
        &darr; Minimized Structured Findings Only (Zero PII, Zero Hospital Names) &darr;
      </div>

      <!-- Layer 4: Edge Gateway & AI -->
      <div class="flex-row gap-16">
        <div class="card-white flex-1" style="border-left: 8px solid #7C3AED; padding: 12px 18px;">
          <div class="text-body-bold" style="color: #6D28D9; font-size: 20px;">4. Edge Serverless Gateway</div>
          <div class="text-caption" style="font-size: 16px; margin: 4px 0;">Vercel Serverless /api/brief (maxDuration 60s)</div>
          <div class="text-caption-bold" style="font-size: 16px;">Strict number verification guard &bull; 50s/55s timeout controller &bull; In-memory rate limiting</div>
        </div>
        <div class="card-white flex-1" style="border-left: 8px solid #059669; padding: 12px 18px;">
          <div class="text-body-bold" style="color: #047857; font-size: 20px;">5. AI Decision Support</div>
          <div class="text-caption" style="font-size: 16px; margin: 4px 0;">Google Gemini 2.0 Flash API</div>
          <div class="text-caption-bold" style="font-size: 16px;">Phrases deterministic biomarker slope &bull; Non-diagnostic assistance &bull; Doctor decides</div>
        </div>
      </div>
    </div>
  </div>
</div>

<!-- ==========================================
     SLIDE 8: TECHNOLOGIES TO BE USED
     ========================================== -->
<div class="slide" id="slide-8">
  <div class="slide-content">
    <!-- Header with badges -->
    <div style="margin-bottom: 14px; display: flex; align-items: center; justify-content: space-between;">
      <div>
        <span class="badge-navy" style="vertical-align: middle;">TECHNOLOGY STACK</span>
        <span class="text-h2" style="margin-left: 14px; vertical-align: middle;">Verified library versions from production package.json</span>
      </div>
      <span class="badge-red">100% Production Ready</span>
    </div>

    <!-- 12 Technology Cards (4 Cols x 3 Rows) -->
    <div class="flex-col gap-12 flex-1 justify-between">
      <!-- Row 1 -->
      <div class="flex-row gap-16 flex-1">
        <div class="card-white flex-1 flex-col justify-between" style="padding: 12px 16px;">
          <div>
            <div class="text-body-bold" style="color: #2563EB; font-size: 22px;">React 19.0.0</div>
            <div class="text-caption" style="font-size: 17px; margin-top: 4px;">Modern component-driven UI library for reactive hospital portals.</div>
          </div>
          <div class="text-footnote" style="font-size: 15px;">Core Frontend</div>
        </div>
        <div class="card-white flex-1 flex-col justify-between" style="padding: 12px 16px;">
          <div>
            <div class="text-body-bold" style="color: #7C3AED; font-size: 22px;">Vite 6.2.1</div>
            <div class="text-caption" style="font-size: 17px; margin-top: 4px;">Sub-second HMR and optimized production bundle compilation.</div>
          </div>
          <div class="text-footnote" style="font-size: 15px;">Build Engine</div>
        </div>
        <div class="card-white flex-1 flex-col justify-between" style="padding: 12px 16px;">
          <div>
            <div class="text-body-bold" style="color: #0F172A; font-size: 22px;">TypeScript 5.8.2</div>
            <div class="text-caption" style="font-size: 17px; margin-top: 4px;">Strict static type checking across all clinical state models.</div>
          </div>
          <div class="text-footnote" style="font-size: 15px;">Language</div>
        </div>
        <div class="card-white flex-1 flex-col justify-between" style="padding: 12px 16px;">
          <div>
            <div class="text-body-bold" style="color: #0284C7; font-size: 22px;">Tailwind CSS 3.4.17</div>
            <div class="text-caption" style="font-size: 17px; margin-top: 4px;">High-contrast accessibility styling and fluid layouts.</div>
          </div>
          <div class="text-footnote" style="font-size: 15px;">Styling Framework</div>
        </div>
      </div>

      <!-- Row 2 -->
      <div class="flex-row gap-16 flex-1">
        <div class="card-white flex-1 flex-col justify-between" style="padding: 12px 16px;">
          <div>
            <div class="text-body-bold" style="color: #DC2626; font-size: 22px;">Web Crypto API</div>
            <div class="text-caption" style="font-size: 17px; margin-top: 4px;">W3C standard ECDH P-256 and AES-GCM-256 in browser.</div>
          </div>
          <div class="text-footnote" style="font-size: 15px;">Local Cryptography</div>
        </div>
        <div class="card-white flex-1 flex-col justify-between" style="padding: 12px 16px;">
          <div>
            <div class="text-body-bold" style="color: #D97706; font-size: 22px;">Firebase Firestore</div>
            <div class="text-caption" style="font-size: 17px; margin-top: 4px;">Real-time state broker with anonymous authentication (v11.4.0).</div>
          </div>
          <div class="text-footnote" style="font-size: 15px;">Cloud Broker</div>
        </div>
        <div class="card-white flex-1 flex-col justify-between" style="padding: 12px 16px;">
          <div>
            <div class="text-body-bold" style="color: #0F172A; font-size: 22px;">Vercel Serverless</div>
            <div class="text-caption" style="font-size: 17px; margin-top: 4px;">Edge execution of privacy gateway with 60s maxDuration.</div>
          </div>
          <div class="text-footnote" style="font-size: 15px;">Serverless Functions</div>
        </div>
        <div class="card-white flex-1 flex-col justify-between" style="padding: 12px 16px;">
          <div>
            <div class="text-body-bold" style="color: #7C3AED; font-size: 22px;">Google Gemini API</div>
            <div class="text-caption" style="font-size: 17px; margin-top: 4px;">Gemini 2.0 Flash for privacy-minimized clinical summaries.</div>
          </div>
          <div class="text-footnote" style="font-size: 15px;">AI Decision Support</div>
        </div>
      </div>

      <!-- Row 3 -->
      <div class="flex-row gap-16 flex-1">
        <div class="card-white flex-1 flex-col justify-between" style="padding: 12px 16px;">
          <div>
            <div class="text-body-bold" style="color: #059669; font-size: 22px;">Vitest 3.0.8</div>
            <div class="text-caption" style="font-size: 17px; margin-top: 4px;">121 passing tests for crypto, triage priority, and sanitizers.</div>
          </div>
          <div class="text-footnote" style="font-size: 15px;">Testing Engine</div>
        </div>
        <div class="card-white flex-1 flex-col justify-between" style="padding: 12px 16px;">
          <div>
            <div class="text-body-bold" style="color: #0F766E; font-size: 22px;">i18next 24.2.2</div>
            <div class="text-caption" style="font-size: 17px; margin-top: 4px;">Multilingual i18n support in English, Hindi, and Malayalam.</div>
          </div>
          <div class="text-footnote" style="font-size: 15px;">Localization</div>
        </div>
        <div class="card-white flex-1 flex-col justify-between" style="padding: 12px 16px;">
          <div>
            <div class="text-body-bold" style="color: #4F46E5; font-size: 22px;">SVG Navigation</div>
            <div class="text-caption" style="font-size: 17px; margin-top: 4px;">Interactive floor graph with Dijkstra barrier avoidance.</div>
          </div>
          <div class="text-footnote" style="font-size: 15px;">Pathfinding</div>
        </div>
        <div class="card-white flex-1 flex-col justify-between" style="padding: 12px 16px;">
          <div>
            <div class="text-body-bold" style="color: #DC2626; font-size: 22px;">Google Antigravity</div>
            <div class="text-caption" style="font-size: 17px; margin-top: 4px;">Autonomous multi-agent environment for robust engineering.</div>
          </div>
          <div class="text-footnote" style="font-size: 15px;">Development Platform</div>
        </div>
      </div>
    </div>
  </div>
</div>

<!-- ==========================================
     SLIDE 9: ESTIMATED IMPLEMENTATION COST
     ========================================== -->
<div class="slide" id="slide-9">
  <div class="slide-content">
    <!-- Header with badges -->
    <div style="margin-bottom: 14px; display: flex; align-items: center; justify-content: space-between;">
      <div>
        <span class="badge-navy" style="vertical-align: middle;">QUALITATIVE COST ARCHITECTURE</span>
        <span class="text-h2" style="margin-left: 14px; vertical-align: middle;">Analysis of deployment drivers &amp; pilot operational scope</span>
      </div>
      <span class="badge-red">Zero Specialized Equipment</span>
    </div>

    <!-- 6 Drivers in 3 Cols x 2 Rows -->
    <div class="flex-col gap-14 flex-1 justify-between">
      <div class="flex-row gap-16 flex-1">
        <div class="card-white flex-1 flex-col justify-between" style="padding: 16px 18px;">
          <div>
            <div class="text-body-bold" style="color: #2563EB; font-size: 22px; margin-bottom: 6px;">1. Cloud &amp; Edge Hosting</div>
            <div class="text-caption" style="font-size: 18px;">Serverless static distribution and edge microservices scale to zero when idle.</div>
          </div>
        </div>

        <div class="card-white flex-1 flex-col justify-between" style="padding: 16px 18px;">
          <div>
            <div class="text-body-bold" style="color: #7C3AED; font-size: 22px; margin-bottom: 6px;">2. AI Decision Support API</div>
            <div class="text-caption" style="font-size: 18px;">Strict data minimization sends concise structured findings only, conserving tokens.</div>
          </div>
        </div>

        <div class="card-white flex-1 flex-col justify-between" style="padding: 16px 18px;">
          <div>
            <div class="text-body-bold" style="color: #059669; font-size: 22px; margin-bottom: 6px;">3. Card Media &amp; Printing</div>
            <div class="text-caption" style="font-size: 18px;">Works on standard low-cost paper/PVC QR cards or reusable standard NFC chips.</div>
          </div>
        </div>
      </div>

      <div class="flex-row gap-16 flex-1">
        <div class="card-white flex-1 flex-col justify-between" style="padding: 16px 18px;">
          <div>
            <div class="text-body-bold" style="color: #D97706; font-size: 22px; margin-bottom: 6px;">4. Kiosk Hardware Deployment</div>
            <div class="text-caption" style="font-size: 18px;">Standard off-the-shelf Android/Linux touch tablets in durable standing enclosures.</div>
          </div>
        </div>

        <div class="card-white flex-1 flex-col justify-between" style="padding: 16px 18px;">
          <div>
            <div class="text-body-bold" style="color: #0F172A; font-size: 22px; margin-bottom: 6px;">5. Hospital Staff Onboarding</div>
            <div class="text-caption" style="font-size: 18px;">Zero database overhaul; runs in standard modern web browsers without native software.</div>
          </div>
        </div>

        <div class="card-white flex-1 flex-col justify-between" style="padding: 16px 18px;">
          <div>
            <div class="text-body-bold" style="color: #DC2626; font-size: 22px; margin-bottom: 6px;">6. Patient Smartphone Burden</div>
            <div class="text-caption" style="font-size: 18px;">Zero patient cost; no mobile device, data plan, or app installation required.</div>
          </div>
        </div>
      </div>

      <!-- Mandatory Qualitative Cost Statement Card -->
      <div class="card-white" style="border: 2px solid #E51A24; text-align: center; padding: 18px 24px;">
        <div class="text-body-bold" style="color: #E51A24; font-size: 28px; margin-bottom: 6px;">
          &ldquo;Prototype runs on free-tier developer services.&rdquo;
        </div>
        <div class="text-body-bold" style="color: #0F172A; font-size: 24px;">
          Detailed costing after pilot scoping.
        </div>
      </div>
    </div>
  </div>
</div>

<!-- ==========================================
     SLIDE 10: SNAPSHOTS OF THE PROTOTYPE
     ========================================== -->
<div class="slide" id="slide-10">
  <div class="slide-content">
    <!-- Header with badges -->
    <div style="margin-bottom: 12px; display: flex; align-items: center; justify-content: space-between;">
      <div>
        <span class="badge-red" style="vertical-align: middle;">PROTOTYPE DEMONSTRATION</span>
        <span class="text-h2" style="margin-left: 14px; vertical-align: middle;">Live captures from active CareReceipt web application</span>
      </div>
      <span class="badge-navy">10 Active Portals</span>
    </div>

    <!-- 10 Screenshots (2 Rows x 5 Cols) -->
    <div class="flex-col gap-12 flex-1 justify-between">
      <!-- Row 1: Screenshots 01 to 05 -->
      <div class="flex-row gap-16 flex-1">
        <!-- 01 -->
        <div class="card-white flex-1 flex-col items-center justify-between" style="padding: 8px 10px;">
          <img src="screenshots/01.jpg" style="height: 200px; width: auto; max-width: 100%; object-fit: contain; border-radius: 8px; border: 1px solid #E2E8F0;">
          <div class="text-caption-bold" style="font-size: 18px; margin-top: 6px; text-align: center;">Self-Service Multilingual Kiosk</div>
        </div>
        <!-- 02 -->
        <div class="card-white flex-1 flex-col items-center justify-between" style="padding: 8px 10px;">
          <img src="screenshots/02.jpg" style="height: 200px; width: auto; max-width: 100%; object-fit: contain; border-radius: 8px; border: 1px solid #E2E8F0;">
          <div class="text-caption-bold" style="font-size: 18px; margin-top: 6px; text-align: center;">Priority Queue Ticket Issued</div>
        </div>
        <!-- 03 -->
        <div class="card-white flex-1 flex-col items-center justify-between" style="padding: 8px 10px;">
          <img src="screenshots/03.jpg" style="height: 200px; width: auto; max-width: 100%; object-fit: contain; border-radius: 8px; border: 1px solid #E2E8F0;">
          <div class="text-caption-bold" style="font-size: 18px; margin-top: 6px; text-align: center;">Step-Free Accessible Indoor Map</div>
        </div>
        <!-- 04 -->
        <div class="card-white flex-1 flex-col items-center justify-between" style="padding: 8px 10px;">
          <img src="screenshots/04.jpg" style="height: 200px; width: auto; max-width: 100%; object-fit: contain; border-radius: 8px; border: 1px solid #E2E8F0;">
          <div class="text-caption-bold" style="font-size: 18px; margin-top: 6px; text-align: center;">Tamper-Proof Virtual Health Card</div>
        </div>
        <!-- 05 -->
        <div class="card-white flex-1 flex-col items-center justify-between" style="padding: 8px 10px;">
          <img src="screenshots/05.jpg" style="height: 200px; width: auto; max-width: 100%; object-fit: contain; border-radius: 8px; border: 1px solid #E2E8F0;">
          <div class="text-caption-bold" style="font-size: 18px; margin-top: 6px; text-align: center;">Doctor Consultation OPD Console</div>
        </div>
      </div>

      <!-- Row 2: Screenshots 06 to 10 -->
      <div class="flex-row gap-16 flex-1">
        <!-- 06 -->
        <div class="card-white flex-1 flex-col items-center justify-between" style="padding: 8px 10px;">
          <img src="screenshots/06.jpg" style="height: 200px; width: auto; max-width: 100%; object-fit: contain; border-radius: 8px; border: 1px solid #E2E8F0;">
          <div class="text-caption-bold" style="font-size: 18px; margin-top: 6px; text-align: center;">Non-Blocking Duplicate Test Warning</div>
        </div>
        <!-- 07 -->
        <div class="card-white flex-1 flex-col items-center justify-between" style="padding: 8px 10px;">
          <img src="screenshots/07.jpg" style="height: 200px; width: auto; max-width: 100%; object-fit: contain; border-radius: 8px; border: 1px solid #E2E8F0;">
          <div class="text-caption-bold" style="font-size: 18px; margin-top: 6px; text-align: center;">Clinical Decision Support Brief</div>
        </div>
        <!-- 08 -->
        <div class="card-white flex-1 flex-col items-center justify-between" style="padding: 8px 10px;">
          <img src="screenshots/08.jpg" style="height: 200px; width: auto; max-width: 100%; object-fit: contain; border-radius: 8px; border: 1px solid #E2E8F0;">
          <div class="text-caption-bold" style="font-size: 18px; margin-top: 6px; text-align: center;">Offline Cryptographic Lab Issuance</div>
        </div>
        <!-- 09 -->
        <div class="card-white flex-1 flex-col items-center justify-between" style="padding: 8px 10px;">
          <img src="screenshots/09.jpg" style="height: 200px; width: auto; max-width: 100%; object-fit: contain; border-radius: 8px; border: 1px solid #E2E8F0;">
          <div class="text-caption-bold" style="font-size: 18px; margin-top: 6px; text-align: center;">Pictorial WhatsApp Medication Schedule</div>
        </div>
        <!-- 10 -->
        <div class="card-white flex-1 flex-col items-center justify-between" style="padding: 8px 10px;">
          <img src="screenshots/10.jpg" style="height: 200px; width: auto; max-width: 100%; object-fit: contain; border-radius: 8px; border: 1px solid #E2E8F0;">
          <div class="text-caption-bold" style="font-size: 18px; margin-top: 6px; text-align: center;">Doctor-Approved Patient Care Summary</div>
        </div>
      </div>
    </div>
  </div>
</div>

<!-- ==========================================
     SLIDE 11: PERFORMANCE & BENCHMARKING
     ========================================== -->
<div class="slide" id="slide-11">
  <div class="slide-content">
    <!-- Header with badges -->
    <div style="margin-bottom: 14px; display: flex; align-items: center; justify-content: space-between;">
      <div>
        <span class="badge-red" style="vertical-align: middle;">MEASURED BENCHMARKS</span>
        <span class="text-h2" style="margin-left: 14px; vertical-align: middle;">Empirical build, test, and bundle metrics from production repo</span>
      </div>
      <span class="badge-navy">Zero Estimated Metrics</span>
    </div>

    <!-- 6 Benchmark Cards (3 Cols x 2 Rows) -->
    <div class="flex-col gap-14 flex-1 justify-between">
      <!-- Row 1 -->
      <div class="flex-row gap-16 flex-1">
        <!-- Vitest -->
        <div class="card-white flex-1 flex-col justify-between" style="border-top: 6px solid #059669; padding: 18px 20px;">
          <div>
            <span class="badge-blue" style="font-size: 14px;">TEST SUITE VERIFICATION</span>
            <div style="font-size: 48px; font-weight: 900; color: #059669; margin: 8px 0;">121 Passed</div>
            <div class="text-body-bold" style="font-size: 22px;">100% Passing Unit &amp; Integration Tests</div>
          </div>
          <div class="text-caption" style="font-size: 18px;">Zero test failures across all 20 test suite files in Vitest.</div>
        </div>

        <!-- Files -->
        <div class="card-white flex-1 flex-col justify-between" style="border-top: 6px solid #2563EB; padding: 18px 20px;">
          <div>
            <span class="badge-blue" style="font-size: 14px;">TEST COVERAGE</span>
            <div style="font-size: 48px; font-weight: 900; color: #2563EB; margin: 8px 0;">20 Files</div>
            <div class="text-body-bold" style="font-size: 22px;">Complete Security &amp; Clinical Coverage</div>
          </div>
          <div class="text-caption" style="font-size: 18px;">Testing ECDH crypto, triage queue, duplicate engine, and i18n.</div>
        </div>

        <!-- Build Time -->
        <div class="card-white flex-1 flex-col justify-between" style="border-top: 6px solid #7C3AED; padding: 18px 20px;">
          <div>
            <span class="badge-blue" style="font-size: 14px;">PRODUCTION BUILD</span>
            <div style="font-size: 48px; font-weight: 900; color: #7C3AED; margin: 8px 0;">25.2s</div>
            <div class="text-body-bold" style="font-size: 22px;">TypeScript Check &amp; Vite Bundling</div>
          </div>
          <div class="text-caption" style="font-size: 18px;">Clean compilation of 2,287 production modules.</div>
        </div>
      </div>

      <!-- Row 2 -->
      <div class="flex-row gap-16 flex-1">
        <!-- TS Errors -->
        <div class="card-white flex-1 flex-col justify-between" style="border-top: 6px solid #059669; padding: 18px 20px;">
          <div>
            <span class="badge-navy" style="font-size: 14px;">STATIC CODE INTEGRITY</span>
            <div style="font-size: 48px; font-weight: 900; color: #059669; margin: 8px 0;">0 Errors</div>
            <div class="text-body-bold" style="font-size: 22px;">TypeScript Static Type Safety</div>
          </div>
          <div class="text-caption" style="font-size: 18px;">Zero type errors under strict TypeScript compiler rules.</div>
        </div>

        <!-- Bundle Size -->
        <div class="card-white flex-1 flex-col justify-between" style="border-top: 6px solid #0F172A; padding: 18px 20px;">
          <div>
            <span class="badge-navy" style="font-size: 14px;">DISTRIBUTION BUNDLE</span>
            <div style="font-size: 48px; font-weight: 900; color: #0F172A; margin: 8px 0;">273 kB</div>
            <div class="text-body-bold" style="font-size: 22px;">Gzipped Production JS Bundle</div>
          </div>
          <div class="text-caption" style="font-size: 18px;">1,014 kB raw uncompressed; fast loading over 3G/4G.</div>
        </div>

        <!-- AI Latency placeholder box -->
        <div class="card-white flex-1 flex-col justify-between" style="border-top: 6px solid #DC2626; padding: 18px 20px;">
          <div>
            <span class="badge-red" style="font-size: 14px;">AI DECISION LATENCY</span>
            <!-- Explicit required placeholder box -->
            <div style="border: 2px dashed #DC2626; border-radius: 10px; padding: 10px; margin: 8px 0; text-align: center; background: #FEF2F2;">
              <span style="font-size: 26px; font-weight: 800; color: #DC2626;">[to be measured on live site]</span>
            </div>
            <div class="text-body-bold" style="font-size: 22px;">Production Model Latency Tracking</div>
          </div>
          <div class="text-caption" style="font-size: 18px;">Server timeout set to 50s; client timeout to 55s for resilient fallback.</div>
        </div>
      </div>
    </div>
  </div>
</div>

<!-- ==========================================
     SLIDE 12: STRATEGIC ROADMAP
     ========================================== -->
<div class="slide" id="slide-12">
  <div class="slide-content">
    <!-- Header with badges -->
    <div style="margin-bottom: 14px; display: flex; align-items: center; justify-content: space-between;">
      <div>
        <span class="badge-red" style="vertical-align: middle;">STRATEGIC ROADMAP</span>
        <span class="text-h2" style="margin-left: 14px; vertical-align: middle;">Iterative progression from prototype validation to public health scale</span>
      </div>
      <span class="badge-navy">Positive Future Progression</span>
    </div>

    <!-- 3 Roadmap Horizons -->
    <div class="flex-row gap-20 flex-1">
      <!-- Horizon 1: Next -->
      <div class="card-white flex-1 flex-col justify-between" style="border-top: 8px solid #2563EB; padding: 20px 22px;">
        <div>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
            <div class="text-h2" style="color: #1D4ED8; font-size: 28px;">Next</div>
            <span class="badge-blue" style="font-size: 14px;">PILOT-READY</span>
          </div>
          <ul style="margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 12px;">
            <li class="text-caption-bold">Public hospital pilot deployment in outpatient OPD.</li>
            <li class="text-caption">Facilities validation of indoor map CAD blueprints.</li>
            <li class="text-caption">Native-speaker review of Hindi and Malayalam texts.</li>
            <li class="text-caption">Clinician validation panel for AI summary phrasing.</li>
            <li class="text-caption">Independent security and cryptographic key audit.</li>
          </ul>
        </div>
        <div class="card-subtle" style="padding: 10px 14px;">
          <div class="text-footnote" style="color: #1D4ED8; font-weight: 700;">Target: Clinical workflow calibration</div>
        </div>
      </div>

      <!-- Horizon 2: Then -->
      <div class="card-white flex-1 flex-col justify-between" style="border-top: 8px solid #7C3AED; padding: 20px 22px;">
        <div>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
            <div class="text-h2" style="color: #6D28D9; font-size: 28px;">Then</div>
            <span class="badge-navy" style="font-size: 14px;">INTEGRATION</span>
          </div>
          <ul style="margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 12px;">
            <li class="text-caption-bold">ABHA number linking and consent via ABDM gateway.</li>
            <li class="text-caption">HL7 FHIR connectivity for Hospital Information Systems.</li>
            <li class="text-caption">Dual-secret card recovery and institutional key custody.</li>
            <li class="text-caption">Expanded language coverage (Tamil, Telugu, Kannada).</li>
            <li class="text-caption">Emergency break-glass multisig override protocol.</li>
          </ul>
        </div>
        <div class="card-subtle" style="padding: 10px 14px;">
          <div class="text-footnote" style="color: #6D28D9; font-weight: 700;">Target: National ecosystem interoperability</div>
        </div>
      </div>

      <!-- Horizon 3: Later -->
      <div class="card-white flex-1 flex-col justify-between" style="border-top: 8px solid #DC2626; padding: 20px 22px;">
        <div>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
            <div class="text-h2" style="color: #DC2626; font-size: 28px;">Later</div>
            <span class="badge-red" style="font-size: 14px;">SCALE</span>
          </div>
          <ul style="margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 12px;">
            <li class="text-caption-bold">Physical tamper-evident NFC smart cards (NTAG424).</li>
            <li class="text-caption">Regional multi-hospital duplicate reduction network.</li>
            <li class="text-caption">Edge/on-premise open clinical LLM deployment.</li>
            <li class="text-caption">Automated caregiver care network coordination.</li>
            <li class="text-caption">District-wide senior preventive wellness pathways.</li>
          </ul>
        </div>
        <div class="card-subtle" style="padding: 10px 14px;">
          <div class="text-footnote" style="color: #DC2626; font-weight: 700;">Target: Universal population health impact</div>
        </div>
      </div>
    </div>
  </div>
</div>

<!-- ==========================================
     SLIDE 13: GITHUB & DEMO VIDEO URL
     ========================================== -->
<div class="slide" id="slide-13">
  <div class="slide-content">
    <!-- Header with badges -->
    <div style="margin-bottom: 14px; display: flex; align-items: center; justify-content: space-between;">
      <div>
        <span class="badge-navy" style="vertical-align: middle;">VERIFIABLE ASSETS</span>
        <span class="text-h2" style="margin-left: 14px; vertical-align: middle;">Open-source prototype repository &amp; active cloud deployment</span>
      </div>
      <span class="badge-red">Live &amp; Interactive</span>
    </div>

    <!-- 3 Cards -->
    <div class="flex-row gap-20 flex-1">
      <!-- Repo Card -->
      <div class="card-white flex-1 flex-col items-center justify-between" style="padding: 24px 20px; text-align: center;">
        <div>
          <div class="text-h2" style="font-size: 26px; color: #0F172A; margin-bottom: 6px;">Source Code Repository</div>
          <div class="text-caption" style="margin-bottom: 16px;">Full implementation, tests, and documentation</div>
          <!-- QR Code Image -->
          <div style="background: #FFFFFF; padding: 12px; border-radius: 16px; border: 2px solid #E2E8F0; display: inline-block; box-shadow: 0 4px 12px rgba(15,23,42,0.06);">
            <img src="qr_repo.png" style="width: 220px; height: 220px; display: block;">
          </div>
        </div>
        <div style="width: 100%;">
          <div class="card-subtle" style="padding: 10px 14px; margin-bottom: 8px;">
            <span class="text-caption-bold" style="font-size: 17px; color: #1D4ED8; word-break: break-all;">
              github.com/alan-k-albin/Our_Health-Our_Concern
            </span>
          </div>
          <div class="text-footnote" style="font-size: 16px;">121 tests passing &bull; Zero central plaintext</div>
        </div>
      </div>

      <!-- Live Site Card -->
      <div class="card-white flex-1 flex-col items-center justify-between" style="padding: 24px 20px; text-align: center;">
        <div>
          <div class="text-h2" style="font-size: 26px; color: #0F172A; margin-bottom: 6px;">Live Deployed Prototype</div>
          <div class="text-caption" style="margin-bottom: 16px;">Live on Vercel with Firestore cloud synchronization</div>
          <!-- QR Code Image -->
          <div style="background: #FFFFFF; padding: 12px; border-radius: 16px; border: 2px solid #E2E8F0; display: inline-block; box-shadow: 0 4px 12px rgba(15,23,42,0.06);">
            <img src="qr_live.png" style="width: 220px; height: 220px; display: block;">
          </div>
        </div>
        <div style="width: 100%;">
          <div class="card-subtle" style="padding: 10px 14px; margin-bottom: 8px;">
            <span class="text-caption-bold" style="font-size: 18px; color: #1D4ED8; word-break: break-all;">
              ourhealth-ourconcern.vercel.app
            </span>
          </div>
          <div class="text-footnote" style="font-size: 16px;">10 interactive portals &bull; Mobile-responsive</div>
        </div>
      </div>

      <!-- Demo Video Placeholder Card -->
      <div class="card-white flex-1 flex-col items-center justify-between" style="border: 2px dashed #94A3B8; padding: 24px 20px; text-align: center;">
        <div>
          <div class="text-h2" style="font-size: 26px; color: #0F172A; margin-bottom: 6px;">Walkthrough Demo Video</div>
          <div class="text-caption" style="margin-bottom: 24px;">90-second hero walkthrough of clinical workflow</div>
          
          <!-- Dashed Box for Video Link -->
          <div style="border: 2px dashed #DC2626; border-radius: 16px; padding: 28px 16px; background: #FEF2F2; margin: 10px 0;">
            <div style="width: 56px; height: 56px; background: #FEE2E2; border-radius: 28px; display: flex; align-items: center; justify-content: center; margin: 0 auto 12px auto;">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="#DC2626"><polygon points="5 3 19 12 5 21 5 3"/></svg>
            </div>
            <div class="text-body-bold" style="color: #DC2626; font-size: 24px; margin-bottom: 6px;">
              Demo video link: to be added
            </div>
            <div class="text-caption" style="font-size: 18px;">Screen recording &amp; clinical walkthrough</div>
          </div>
        </div>
        <div class="text-caption" style="font-size: 17px; color: #475569;">
          Demonstrates Kiosk check-in, duplicate detection, and doctor AI brief.
        </div>
      </div>
    </div>
  </div>
</div>

<!-- ==========================================
     SLIDE 14: HACKATHON REQUIREMENTS
     ========================================== -->
<div class="slide" id="slide-14">
  <div class="slide-content">
    <!-- Header with badges -->
    <div style="margin-bottom: 14px; display: flex; align-items: center; justify-content: space-between;">
      <div>
        <span class="badge-red" style="vertical-align: middle;">HACKATHON ALIGNMENT</span>
        <span class="text-h2" style="margin-left: 14px; vertical-align: middle;">BUILD 2036 Track: Health, Longevity &amp; Biotechnology</span>
      </div>
      <span class="badge-navy">Responsible AI Framework</span>
    </div>

    <!-- 3 Columns -->
    <div class="flex-row gap-20 flex-1">
      <!-- Track & Problem Fit -->
      <div class="card-white flex-1 flex-col justify-between" style="border-top: 8px solid #2563EB; padding: 18px 20px;">
        <div>
          <div class="text-h2" style="color: #1D4ED8; font-size: 26px; margin-bottom: 10px;">Track &amp; Problem Fit</div>
          <ul style="margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 12px;">
            <li class="text-caption-bold">Targeted at India's 2036 demographic shift (22.7 crore seniors).</li>
            <li class="text-caption">Eliminates repeated diagnostic radiation and out-of-pocket costs.</li>
            <li class="text-caption">Works for patients without smartphones, internet, or literacy.</li>
            <li class="text-caption">Built-in accessibility for seniors, low-vision, and deaf patients.</li>
          </ul>
        </div>
        <div class="card-subtle" style="padding: 10px 14px;">
          <div class="text-footnote" style="color: #1D4ED8; font-weight: 700;">Theme: Inclusive Health &amp; Active Longevity</div>
        </div>
      </div>

      <!-- Responsible AI -->
      <div class="card-white flex-1 flex-col justify-between" style="border-top: 8px solid #7C3AED; padding: 18px 20px;">
        <div>
          <div class="text-h2" style="color: #6D28D9; font-size: 26px; margin-bottom: 10px;">Responsible AI</div>
          <ul style="margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 12px;">
            <li class="text-caption-bold">Decision support only; the attending doctor always decides.</li>
            <li class="text-caption">AI only phrases deterministic findings; strict number verification.</li>
            <li class="text-caption">Duplicate test detection is a warning that never blocks ordering.</li>
            <li class="text-caption">Strict data minimization: zero names or identifiers sent to cloud.</li>
          </ul>
        </div>
        <div class="card-subtle" style="padding: 10px 14px;">
          <div class="text-footnote" style="color: #6D28D9; font-weight: 700;">Human-in-the-loop clinical governance</div>
        </div>
      </div>

      <!-- Privacy by Design -->
      <div class="card-white flex-1 flex-col justify-between" style="border-top: 8px solid #059669; padding: 18px 20px;">
        <div>
          <div class="text-h2" style="color: #047857; font-size: 26px; margin-bottom: 10px;">Privacy by Design</div>
          <ul style="margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 12px;">
            <li class="text-caption-bold">Self kiosk never asks for PIN or decrypts medical records.</li>
            <li class="text-caption">Decryption occurs in volatile browser memory only.</li>
            <li class="text-caption">Central servers store zero plaintext clinical records or impressions.</li>
            <li class="text-caption">Patient retains physical custody of cryptographic health history.</li>
          </ul>
        </div>
        <div class="card-subtle" style="padding: 10px 14px;">
          <div class="text-footnote" style="color: #047857; font-weight: 700;">Zero central surveillance or data honeypots</div>
        </div>
      </div>
    </div>

    <!-- MANDATORY SINGLE LINE AT BOTTOM (stated once, only on slide 14) -->
    <div style="margin-top: 14px; padding-top: 8px; border-top: 2px solid #E2E8F0; text-align: center;">
      <span class="text-body-bold" style="font-size: 24px; color: #475569; letter-spacing: 0.5px;">
        Prototype built with synthetic data only.
      </span>
    </div>
  </div>
</div>

<!-- ==========================================
     SLIDE 15: THANK YOU
     ========================================== -->
<div class="slide" id="slide-15">
  <div style="position: absolute; left: 100px; top: 924px; width: 1720px; text-align: center;">
    <div style="font-size: 34px; font-weight: 800; color: #0F172A; letter-spacing: 1px; margin-bottom: 4px;">
      Team MediVerse &bull; CareReceipt
    </div>
    <div style="font-size: 22px; font-weight: 600; color: #E51A24; margin-bottom: 4px;">
      Card-First Hospital Diagnostic Safeguard &bull; BUILD 2036
    </div>
    <div style="font-size: 18px; font-weight: 500; color: #64748B;">
      Live Prototype: <strong style="color: #2563EB;">ourhealth-ourconcern.vercel.app</strong> &bull; GitHub: <strong style="color: #2563EB;">github.com/alan-k-albin/Our_Health-Our_Concern</strong>
    </div>
  </div>
</div>

</body>
</html>
"""
    with open('submission/deck.html', 'w', encoding='utf-8') as f:
        f.write(html)
    print("Generated submission/deck.html successfully!")

if __name__ == '__main__':
    generate_deck_html()
