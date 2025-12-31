import React from 'react';
import './A4Invoice.css';

export default function A4InvoiceProfessional({ invoice, settings }) {
  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: '2-digit',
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

  return (
    <div className="a4-invoice professional">
      {/* Header */}
      <div className="invoice-header">
        <div className="company-info">
          <h1>{settings?.company_name || 'CoreG1'}</h1>
          <p>{settings?.company_address || ''}</p>
          <p>Phone: {settings?.company_phone || ''}</p>
          <p>Email: {settings?.company_email || ''}</p>
          {settings?.company_gst && <p><strong>GSTIN:</strong> {settings.company_gst}</p>}
        </div>
        <div className="invoice-title">
          <h2>TAX INVOICE</h2>
          <div className="invoice-meta">
            <p><strong>Invoice No:</strong> {invoice.invoice_no}</p>
            <p><strong>Date:</strong> {formatDate(invoice.sale_date)}</p>
          </div>
        </div>
      </div>

      {/* Customer Details */}
      {invoice.customer_name && (
        <div className="customer-section">
          <h3>Bill To:</h3>
          <div className="customer-details">
            <p><strong>{invoice.customer_name}</strong></p>
            {invoice.customer_phone && <p>Phone: {invoice.customer_phone}</p>}
            {invoice.customer_address && <p>{invoice.customer_address}</p>}
            {invoice.customer_gst && <p>GSTIN: {invoice.customer_gst}</p>}
          </div>
        </div>
      )}

      {/* Items Table */}
      <table className="items-table">
        <thead>
          <tr>
            <th>S.No</th>
            <th>Item Description</th>
            <th>HSN</th>
            <th>Batch</th>
            <th>Qty</th>
            <th>Rate</th>
            <th>GST%</th>
            <th>Amount</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items?.map((item, index) => (
            <tr key={index}>
              <td>{index + 1}</td>
              <td>{item.product_name}</td>
              <td>{item.hsn_code || '-'}</td>
              <td>{item.batch_no || '-'}</td>
              <td>{item.quantity}</td>
              <td>₹{item.rate.toFixed(2)}</td>
              <td>{item.tax_rate}%</td>
              <td>₹{item.amount.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Tax Breakup & Totals */}
      <div className="invoice-footer">
        <div className="tax-breakup">
          <h4>Tax Breakup:</h4>
          <table className="tax-table">
            <thead>
              <tr>
                <th>GST%</th>
                <th>Taxable Amount</th>
                <th>Tax Amount</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(taxBreakup).map(([rate, values]) => (
                <tr key={rate}>
                  <td>{rate}%</td>
                  <td>₹{values.taxable.toFixed(2)}</td>
                  <td>₹{values.tax.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="totals-section">
          <div className="total-row">
            <span>Subtotal:</span>
            <span>₹{invoice.total_amount.toFixed(2)}</span>
          </div>
          {invoice.discount > 0 && (
            <div className="total-row">
              <span>Discount:</span>
              <span>-₹{invoice.discount.toFixed(2)}</span>
            </div>
          )}
          <div className="total-row">
            <span>Total GST:</span>
            <span>₹{invoice.tax_amount.toFixed(2)}</span>
          </div>
          <div className="total-row grand-total">
            <span>Grand Total:</span>
            <span>₹{invoice.net_amount.toFixed(2)}</span>
          </div>
          <div className="total-row">
            <span>Payment Mode:</span>
            <span>{invoice.payment_mode}</span>
          </div>
        </div>
      </div>

      {/* Terms & Conditions */}
      <div className="terms-section">
        <h4>Terms & Conditions:</h4>
        <ol>
          <li>Goods once sold will not be taken back or exchanged</li>
          <li>All disputes subject to local jurisdiction only</li>
          <li>Prescription medicines sold only against valid prescription</li>
        </ol>
      </div>

      {/* Signature */}
      <div className="signature-section">
        <div className="signature-box">
          <p>Customer Signature</p>
        </div>
        <div className="signature-box">
          <p>Authorized Signatory</p>
          <p className="company-name">{settings?.company_name || 'CoreG1'}</p>
        </div>
      </div>

      {/* Footer */}
      <div className="invoice-bottom-footer">
        <p>This is a computer-generated invoice</p>
        <p>Powered by CoreG1 Pharmacy Management System</p>
      </div>
    </div>
  );
}
