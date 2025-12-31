import React from 'react';
import './A4Invoice.css';

export default function A4InvoiceSimple({ invoice, settings }) {
  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  };

  return (
    <div className="a4-invoice simple">
      {/* Header */}
      <div className="invoice-header">
        <div className="company-info">
          <h1>{settings?.company_name || 'CoreG1'}</h1>
          <p>{settings?.company_address || ''}</p>
          <p>Ph: {settings?.company_phone || ''} | Email: {settings?.company_email || ''}</p>
          {settings?.company_gst && <p>GSTIN: {settings.company_gst}</p>}
        </div>
        <div className="invoice-title">
          <h2>INVOICE</h2>
          <div className="invoice-meta">
            <p><strong>No:</strong> {invoice.invoice_no}</p>
            <p><strong>Date:</strong> {formatDate(invoice.sale_date)}</p>
          </div>
        </div>
      </div>

      {/* Customer Details */}
      {invoice.customer_name && (
        <div className="customer-section">
          <p><strong>Customer:</strong> {invoice.customer_name}</p>
          {invoice.customer_phone && <p><strong>Phone:</strong> {invoice.customer_phone}</p>}
        </div>
      )}

      {/* Items Table */}
      <table className="items-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Item Name</th>
            <th>Qty</th>
            <th>Rate</th>
            <th>Amount</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items?.map((item, index) => (
            <tr key={index}>
              <td>{index + 1}</td>
              <td>{item.product_name}</td>
              <td>{item.quantity}</td>
              <td>₹{item.rate.toFixed(2)}</td>
              <td>₹{item.amount.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Totals */}
      <div className="invoice-footer">
        <div style={{flex: 1}}></div>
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
            <span>GST:</span>
            <span>₹{invoice.tax_amount.toFixed(2)}</span>
          </div>
          <div className="total-row grand-total">
            <span>Total:</span>
            <span>₹{invoice.net_amount.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Terms */}
      <div className="terms-section">
        <p style={{fontSize: '9pt', margin: 0}}>
          <strong>Note:</strong> Goods once sold will not be taken back. All disputes subject to local jurisdiction.
        </p>
      </div>

      {/* Signature */}
      <div className="signature-section">
        <div className="signature-box">
          <p>Customer Signature</p>
        </div>
        <div className="signature-box">
          <p>For {settings?.company_name || 'CoreG1'}</p>
        </div>
      </div>

      {/* Footer */}
      <div className="invoice-bottom-footer">
        <p>Thank you for your business!</p>
      </div>
    </div>
  );
}
