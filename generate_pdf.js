const { chromium } = require('@playwright/test');
const path = require('path');

async function compilePDF(htmlFilename, pdfFilename) {
  let browser;
  try {
    browser = await chromium.launch();
    const page = await browser.newPage();
    
    const htmlPath = path.resolve(__dirname, htmlFilename);
    console.log(`Loading HTML file: ${htmlPath}`);
    await page.goto(`file:///${htmlPath.replace(/\\/g, '/')}`, { waitUntil: 'networkidle' });
    
    const pdfPath = path.resolve(__dirname, pdfFilename);
    await page.pdf({
      path: pdfPath,
      width: '210mm',
      height: '297mm',
      margin: { top: 0, bottom: 0, left: 0, right: 0 },
      printBackground: true
    });
    
    console.log(`✓ Success! PDF generated at: ${pdfPath}`);
  } catch (error) {
    console.error(`✗ Error generating PDF for ${htmlFilename}:`, error);
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}

async function main() {
  console.log('Starting PDF compilation process...');
  // Compile Developer/Architect Manual
  await compilePDF('workflow.html', 'CoreG1_Pharmacy_Workflow_Documentation.pdf');
  // Compile Client-Facing User Guide
  await compilePDF('user_workflow.html', 'CoreG1_Pharmacy_User_Guide.pdf');
  console.log('All PDF compilations complete.');
}

main();
