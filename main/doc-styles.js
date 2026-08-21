/**
 * CoreG1 Document Design System — Shared Styles
 *
 * This module is required by all server-side PDF / print generators.
 * It exports:
 *   - COREDOC_STYLES  : a <style> block string to embed inside HTML documents
 *   - buildDocumentHtml(opts) : returns a complete HTML document string
 *
 * GST NOTE: This application is intra-state only.
 * CGST = SGST = tax_amount / 2 throughout the codebase (confirmed in
 * ipc-handlers.js line 1145-1148, SalesBilling.jsx line 921, and tests).
 * IGST is always 0 (future placeholder). No new business rule is introduced.
 */

'use strict';

const COREDOC_STYLES = `
<style>
  /* -- Reset ------------------------------------------------- */
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  /* -- Page / Body ------------------------------------------- */
  body {
    font-family: 'Segoe UI', Arial, sans-serif;
    font-size: 10.5px;
    line-height: 1.45;
    color: #111;
    background: #fff;
    padding: 20px;
    min-height: 100vh;
    display: flex;
    flex-direction: column;
  }
  .doc-content { flex: 1; }

  /* -- Document Header --------------------------------------- */
  .doc-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    padding-bottom: 10px;
    border-bottom: 2px solid #000;
    margin-bottom: 14px;
  }

  /* Company info (left) */
  .doc-company h1 {
    font-size: 19px;
    font-weight: 700;
    color: #000;
    margin-bottom: 2px;
    line-height: 1.2;
  }
  .doc-company .doc-company-contact {
    font-size: 9.5px;
    color: #333;
    margin: 2px 0 0 0;
    line-height: 1.5;
  }
  .doc-company .doc-company-contact span + span::before {
    content: ' | ';
    color: #999;
  }
  .doc-company p {
    font-size: 9.5px;
    color: #333;
    margin: 1px 0;
    line-height: 1.3;
  }
  .doc-company .doc-license {
    display: inline-block;
    margin-top: 3px;
    padding: 2px 6px;
    background: #f0f0f0;
    border: 1px solid #ccc;
    font-size: 8px;
    font-weight: 600;
    color: #444;
  }

  /* Title block (right) */
  .doc-title-block {
    text-align: right;
    min-width: 160px;
  }
  .doc-title-block h2 {
    display: inline-block;
    font-size: 18px;
    font-weight: 700;
    letter-spacing: 0.5px;
    color: #fff;
    background: #000;
    padding: 5px 14px;
    margin-bottom: 5px;
    line-height: 1.2;
  }
  .doc-title-block .doc-meta {
    font-size: 9.5px;
    color: #333;
    line-height: 1.6;
  }
  .doc-title-block .doc-meta strong { color: #000; }

  /* -- Party Block (Bill To / Supplier) ---------------------- */
  .doc-party {
    margin-bottom: 12px;
    padding: 7px 10px;
    background: #f8f8f8;
    border-left: 3px solid #000;
  }
  .doc-party h3 {
    font-size: 9px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin-bottom: 3px;
    color: #000;
  }
  .doc-party .party-name {
    font-size: 11px;
    font-weight: 700;
    color: #000;
    margin-bottom: 2px;
  }
  .doc-party p {
    font-size: 9px;
    color: #333;
    margin: 1px 0;
    line-height: 1.3;
  }

  /* -- Section Heading --------------------------------------- */
  .doc-section-title {
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: #fff;
    background: #000;
    display: block;
    padding: 4px 8px;
    margin: 16px 0 0 0;
  }

  /* Separate rule: section title always precedes its table with no gap */
  .doc-section-title + table { margin-top: 0; }

  table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 14px;
    font-size: 9.5px;
    table-layout: fixed;
    word-break: break-word;
  }
  thead { background: #000; color: #fff; }
  th {
    font-size: 9px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.3px;
    text-align: left;
    padding: 6px 6px;
    color: #fff;
    overflow: hidden;
  }
  td {
    padding: 5px 6px;
    border-bottom: 1px solid #e8e8e8;
    color: #222;
    font-size: 9.5px;
    vertical-align: top;
    overflow: hidden;
  }
  tbody tr:last-child td { border-bottom: 2px solid #000; }
  tbody tr:nth-child(even) { background: #f7f7f7; }
  .text-right  { text-align: right; }
  .text-center { text-align: center; }
  .text-bold   { font-weight: 700; }

  /* -- Empty state ------------------------------------------- */
  .doc-no-data {
    text-align: center;
    padding: 20px;
    font-style: italic;
    color: #666;
    font-size: 9.5px;
  }

  /* -- Totals Section ---------------------------------------- */
  .doc-totals {
    width: 260px;
    margin-left: auto;
    background: #f8f8f8;
    border: 1px solid #ddd;
    padding: 10px;
    margin-bottom: 12px;
  }
  .doc-totals-row, .totals-row {
    display: flex;
    justify-content: space-between;
    padding: 3px 0;
    font-size: 10px;
    color: #222;
  }
  .doc-totals-row.subtotal, .totals-row.subtotal { border-bottom: 1px solid #ddd; padding-bottom: 5px; }
  .doc-totals-row.net, .totals-row.net           { border-top: 2px solid #000; margin-top: 5px; padding-top: 6px; font-size: 12px; font-weight: 700; color: #000; }
  .doc-totals-row.gst-line, .totals-row.gst-line { font-size: 9.5px; color: #444; padding: 2px 0; }
  .doc-totals-row.discount-line, .totals-row.discount-line { font-size: 9.5px; color: #444; }

  /* -- Summary Cards (neutral, B&W-safe) --------------------- */
  .doc-summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
    gap: 10px;
    margin: 14px 0 14px 0;
    page-break-inside: avoid;
  }
  .doc-summary-card {
    background: #fff;
    border: 1.5px solid #000;
    padding: 9px 12px;
  }
  .doc-summary-card .card-label {
    display: block;
    font-size: 8.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.3px;
    color: #555;
    margin-bottom: 4px;
  }
  .doc-summary-card .card-value {
    display: block;
    font-size: 16px;
    font-weight: 700;
    color: #000;
  }

  /* -- Status Badges ----------------------------------------- */
  .status-badge { display: inline-block; padding: 2px 7px; font-size: 8.5px; font-weight: 700; text-transform: uppercase; border: 1px solid; }
  .status-paid    { border-color: #1a7a3a; color: #1a7a3a; }
  .status-pending { border-color: #7a5c00; color: #7a5c00; }
  .status-debit   { color: #c00; font-weight: 700; }
  .status-credit  { color: #1a7a3a; font-weight: 700; }

  /* -- Report Period Divider --------------------------------- */
  .doc-report-divider {
    border: none;
    border-top: 1px solid #ddd;
    margin: 12px 0 14px 0;
  }

  /* -- Footer ------------------------------------------------ */
  .doc-footer { margin-top: 16px; padding-top: 10px; border-top: 1px solid #ddd; }
  .doc-footer-content { display: flex; justify-content: space-between; align-items: flex-start; }
  .doc-footer-terms { flex: 1; }
  .doc-footer-terms h4 { font-size: 9px; font-weight: 700; text-transform: uppercase; margin-bottom: 4px; color: #000; }
  .doc-footer-terms p  { font-size: 8.5px; color: #444; margin: 1px 0; line-height: 1.3; }
  .doc-signature-line  { margin-top: 22px; padding-top: 5px; border-top: 1px solid #000; width: 130px; text-align: center; font-size: 8.5px; color: #000; }
  .doc-thank-you       { text-align: center; margin-top: 10px; font-size: 10px; font-weight: 700; color: #000; }
  .doc-generated-by    { text-align: center; margin-top: 8px; padding-top: 8px; border-top: 1px solid #eee; font-size: 8.5px; color: #888; }

  /* -- Print ------------------------------------------------- */
  @media print {
    body { padding: 0; }
    @page { size: A4; margin: 12mm; }
    thead { background: #000 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    th    { color: #fff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .doc-title-block h2 { background: #000 !important; color: #fff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .doc-section-title  { background: #000 !important; color: #fff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .doc-summary-card   { border-color: #000 !important; }
    .doc-summary-grid   { page-break-inside: avoid; }
    table               { page-break-inside: auto; }
    tr                  { page-break-inside: avoid; page-break-after: auto; }
    thead               { display: table-header-group; }
    tfoot               { display: table-footer-group; }
    .doc-totals, .doc-footer, .doc-party { page-break-inside: avoid; }
  }
</style>
`;

/**
 * Build a complete HTML document with the CoreG1 design system applied.
 * @param {object} opts
 * @param {string} opts.title        - Document title text (e.g. "INVOICE", "SALES REPORT")
 * @param {string} opts.companyBlock - HTML for the company info block (left of header)
 * @param {string} opts.metaBlock    - HTML for the meta block (right of header, below title badge)
 * @param {string} opts.content      - Main HTML content for the document body
 * @param {string} [opts.footerText] - Optional generated-by footer text
 * @returns {string} Complete HTML document string
 */
function buildDocumentHtml({ title, companyBlock, metaBlock, content, footerText }) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title}</title>
${COREDOC_STYLES}
</head>
<body>
  <div class="doc-header">
    <div class="doc-company">${companyBlock}</div>
    <div class="doc-title-block">
      <h2>${title}</h2>
      <div class="doc-meta">${metaBlock}</div>
    </div>
  </div>
  <div class="doc-content">${content}</div>
  ${footerText ? `<div class="doc-generated-by">${footerText}</div>` : ''}
</body>
</html>`;
}

module.exports = { COREDOC_STYLES, buildDocumentHtml };
