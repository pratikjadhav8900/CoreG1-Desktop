import React from 'react';
import './A4Invoice.css';

export default function A4InvoiceSimple({ invoice, settings }) {
  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  const companyContactParts = [
    settings?.company_address,
    settings?.company_phone ? `Phone: ${settings.company_phone}` : '',
    settings?.company_email ? `Email: ${settings.company_email}` : '',
    settings?.company_gst ? `GSTIN: ${settings.company_gst}` : ''
  ].filter(Boolean);

  return (
    <div className="a4-invoice simple">
      {/* Header */}
      <div className="invoice-header">
        <div className="company-info">
          <h1>{settings?.company_name || 'CoreG1'}</h1>
          <div className="company-contact">
            {companyContactParts.map((text, i) => (
              <span key={i}>{text}</span>
            ))}
          </div>
          {settings?.drug_license && (
            <div className="license">License: {settings.drug_license}</div>
          )}
        </div>
        <div className="invoice-title">
          <div className="title-badge">INVOICE</div>
          <div className="invoice-meta">
            <p><strong>#</strong> {invoice.invoice_no}</p>
            <p><strong>Date:</strong> {formatDate(invoice.sale_date)}</p>
          </div>
        </div>
      </div>

      {/* Customer Details */}
      {invoice.customer_name && (
        <div className="customer-section">
          <h3>Bill To</h3>
          <div className="customer-details">
            <p className="customer-name">{invoice.customer_name}</p>
            {invoice.customer_phone && <p>Phone: {invoice.customer_phone}</p>}
            {invoice.customer_address && <p>Address: {invoice.customer_address}</p>}
            {invoice.customer_gst && <p>GSTIN: {invoice.customer_gst}</p>}
            {invoice.customer_food_license_no && <p>FSSAI / Food Lic: {invoice.customer_food_license_no}</p>}
          </div>
        </div>
      )}

      {/* Items Table */}
      <table className="items-table">
        <thead>
          <tr>
            <th style={{ width: '8%' }}>#</th>
            <th style={{ width: '48%' }}>Item Description</th>
            <th style={{ width: '12%', textAlign: 'right' }}>Qty</th>
            <th style={{ width: '16%', textAlign: 'right' }}>Rate</th>
            <th style={{ width: '16%', textAlign: 'right' }}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items?.map((item, index) => (
            <tr key={index}>
              <td>{index + 1}</td>
              <td><strong>{item.product_name}</strong></td>
              <td style={{ textAlign: 'right' }}>{item.quantity}</td>
              <td style={{ textAlign: 'right' }}>₹{item.rate.toFixed(2)}</td>
              <td style={{ textAlign: 'right' }}><strong>₹{item.amount.toFixed(2)}</strong></td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Totals */}
      <div className="invoice-footer">
        <div style={{ flex: 1 }}></div>
        <div className="totals-section">
          <div className="total-row subtotal">
            <span>Subtotal:</span>
            <span>₹{invoice.total_amount.toFixed(2)}</span>
          </div>
          {invoice.discount > 0 && (
            <div className="total-row">
              <span>Discount:</span>
              <span>-₹{invoice.discount.toFixed(2)}</span>
            </div>
          )}
          {invoice.tax_amount > 0 && (
            <>
              <div className="total-row gst-line">
                <span>CGST (50%):</span>
                <span>+₹{(invoice.tax_amount / 2).toFixed(2)}</span>
              </div>
              <div className="total-row gst-line">
                <span>SGST (50%):</span>
                <span>+₹{(invoice.tax_amount / 2).toFixed(2)}</span>
              </div>
            </>
          )}
          <div className="total-row grand-total">
            <span>Net Amount:</span>
            <span>₹{invoice.net_amount.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Terms */}
      <div className="terms-section">
        <h4>Terms &amp; Conditions:</h4>
        <p>Goods once sold will not be taken back or exchanged. All disputes subject to local jurisdiction.</p>
      </div>

      {/* Signature */}
      <div className="signature-section">
        <div className="signature-box">
          <p>Authorized Signatory</p>
          <p style={{ fontWeight: 600 }}>{settings?.company_name || 'CoreG1'}</p>
        </div>
      </div>

      {/* Footer */}
      <div className="invoice-bottom-footer">
        <p>Thank you for your business! Visit Again</p>
        <p style={{ marginTop: '2px', color: '#aaa' }}>CoreG1 Management System</p>
      </div>
    </div>
  );
}
