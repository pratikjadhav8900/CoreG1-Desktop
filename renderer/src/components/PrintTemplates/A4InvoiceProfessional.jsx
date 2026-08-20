import React from 'react';
import './A4Invoice.css';

export default function A4InvoiceProfessional({ invoice, settings }) {
  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  const calculateTaxBreakup = () => {
    const breakup = {};
    invoice.items?.forEach(item => {
      const rate = item.tax_rate || 0;
      if (!breakup[rate]) {
        breakup[rate] = { taxable: 0, tax: 0 };
      }
      const taxable = item.amount / (1 + rate / 100);
      const tax = item.amount - taxable;
      breakup[rate].taxable += taxable;
      breakup[rate].tax += tax;
    });
    return breakup;
  };

  const taxBreakup = calculateTaxBreakup();

  const companyContactParts = [
    settings?.company_address,
    settings?.company_phone ? `Phone: ${settings.company_phone}` : '',
    settings?.company_email ? `Email: ${settings.company_email}` : '',
    settings?.company_gst ? `GSTIN: ${settings.company_gst}` : ''
  ].filter(Boolean);

  return (
    <div className="a4-invoice professional">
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
            <th style={{ width: '6%' }}>#</th>
            <th style={{ width: '32%' }}>Item Description</th>
            <th style={{ width: '12%' }}>HSN</th>
            <th style={{ width: '12%' }}>Batch</th>
            <th style={{ width: '8%', textAlign: 'right' }}>Qty</th>
            <th style={{ width: '10%', textAlign: 'right' }}>Rate</th>
            <th style={{ width: '8%', textAlign: 'right' }}>Tax%</th>
            <th style={{ width: '12%', textAlign: 'right' }}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items?.map((item, index) => (
            <tr key={index}>
              <td>{index + 1}</td>
              <td><strong>{item.product_name}</strong></td>
              <td>{item.hsn_code || '-'}</td>
              <td>{item.batch_no || '-'}</td>
              <td style={{ textAlign: 'right' }}>{item.quantity}</td>
              <td style={{ textAlign: 'right' }}>₹{item.rate.toFixed(2)}</td>
              <td style={{ textAlign: 'right' }}>{item.tax_rate}%</td>
              <td style={{ textAlign: 'right' }}><strong>₹{item.amount.toFixed(2)}</strong></td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Tax Breakup & Totals */}
      <div className="invoice-footer">
        <div className="tax-breakup">
          {Object.keys(taxBreakup).length > 0 && (
            <>
              <h4>Tax Breakup:</h4>
              <table className="tax-table">
                <thead>
                  <tr>
                    <th>GST%</th>
                    <th>Taxable</th>
                    <th>CGST</th>
                    <th>SGST</th>
                    <th>Tax Total</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(taxBreakup).map(([rate, values]) => (
                    <tr key={rate}>
                      <td>{rate}%</td>
                      <td>₹{values.taxable.toFixed(2)}</td>
                      <td>₹{(values.tax / 2).toFixed(2)}</td>
                      <td>₹{(values.tax / 2).toFixed(2)}</td>
                      <td>₹{values.tax.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>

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
          {invoice.payment_mode && (
            <div className="total-row" style={{ marginTop: '4px', fontSize: '9px', color: '#555' }}>
              <span>Payment Mode:</span>
              <span>{invoice.payment_mode}</span>
            </div>
          )}
        </div>
      </div>

      {/* Terms & Conditions */}
      <div className="terms-section">
        <h4>Terms &amp; Conditions:</h4>
        <ol>
          <li>Goods once sold will not be taken back or exchanged</li>
          <li>All disputes subject to local jurisdiction only</li>
          <li>Please check all items before leaving the counter</li>
        </ol>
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
