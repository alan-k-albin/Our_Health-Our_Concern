import puppeteer from 'puppeteer-core';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function renderPdf() {
  console.log('Launching Chrome for presentation rendering...');
  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-gpu',
      '--allow-file-access-from-files',
      '--enable-local-file-accesses'
    ]
  });

  const page = await browser.newPage();
  // 1920x1080 viewport
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });

  const htmlPath = path.join(__dirname, 'deck.html');
  const fileUrl = 'file:///' + htmlPath.replace(/\\/g, '/');
  console.log('Loading deck from:', fileUrl);

  await page.goto(fileUrl, { waitUntil: 'networkidle0' });

  // Brief pause to ensure all image rendering and fonts settle
  await new Promise(r => setTimeout(r, 1500));

  const outPdf = path.join(__dirname, 'MediVerse_BUILD2036_Prototype_Submission.pdf');
  console.log('Generating PDF to:', outPdf);

  await page.pdf({
    path: outPdf,
    width: '1920px',
    height: '1080px',
    printBackground: true,
    preferCSSPageSize: true,
    margin: { top: 0, right: 0, bottom: 0, left: 0 }
  });

  console.log('PDF generation complete!');
  await browser.close();
}

renderPdf().catch(err => {
  console.error('PDF generation error:', err);
  process.exit(1);
});
