import React from 'react';
import './ThermalReceipt.css';

export default function ThermalReceipt58mm({ invoice, settings }) {
  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  };

  const formatTime = (date) => {
    return new Date(date).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="thermal-receipt thermal-58mm">
      {/* Header */}
      <div className="receipt-header">
        <h1>{settings?.company_name || 'CoreG1'}</h1>
        <p>{settings?.company_address || ''}</p>
        <p>Ph: {settings?.company_phone || ''}</p>
        {settings?.company_gst && <p>GSTIN: {settings.company_gst}</p>}
      </div>

      <div className="divider">================================</div>

      {/* Invoice Details */}
      <div className="receipt-info">
        <div className="info-row">
          <span>Invoice:</span>
          <span>{invoice.invoice_no}</span>
        </div>
        <div className="info-row">
          <span>Date:</span>
          <span>{formatDate(invoice.sale_date)}</span>
        </div>
        <div className="info-row">
          <span>Time:</span>
          <span>{formatTime(invoice.created_at)}</span>
        </div>
        {invoice.customer_name && (
          <div className="info-row">
            <span>Customer:</span>
            <span>{invoice.customer_name}</span>
          </div>
        )}
      </div>

      <div className="divider">--------------------------------</div>

      {/* Items */}
      <div className="receipt-items">
        <div className="items-header">
          <span>Item</span>
          <span>Qty</span>
          <span>Amt</span>
        </div>
        <div className="divider">--------------------------------</div>
        {invoice.items?.map((item, index) => (
          <div key={index} className="item-row">
            <div className="item-name">{item.product_name}</div>
            <div className="item-details">
              <span>{item.quantity}</span>
              <span>₹{item.amount.toFixed(2)}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="divider">--------------------------------</div>

      {/* Totals */}
      <div className="receipt-totals">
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
        <div className="divider">--------------------------------</div>
        <div className="total-row grand-total">
          <span>TOTAL:</span>
          <span>₹{invoice.net_amount.toFixed(2)}</span>
        </div>
      </div>

      <div className="divider">================================</div>

      {/* Footer */}
      <div className="receipt-footer">
        <p>Payment: {invoice.payment_mode}</p>
        <p className="thank-you">Thank You! Visit Again</p>
        <p className="powered-by">Powered by CoreG1</p>
      </div>
    </div>
  );
}
