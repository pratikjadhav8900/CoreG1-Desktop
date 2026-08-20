import React from 'react';
import './ThermalReceipt.css';

export default function ThermalReceipt80mm({ invoice, settings }) {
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
    <div className="thermal-receipt thermal-80mm">
      {/* Header */}
      <div className="receipt-header">
        <h1>{settings?.company_name || 'CoreG1'}</h1>
        <p>{settings?.company_address || ''}</p>
        <p>Phone: {settings?.company_phone || ''} | Email: {settings?.company_email || ''}</p>
        {settings?.company_gst && <p>GSTIN: {settings.company_gst}</p>}
      </div>

      <div className="divider">================================================</div>

      {/* Invoice Details */}
      <div className="receipt-info">
        <div className="info-row">
          <span>Invoice No:</span>
          <span>{invoice.invoice_no}</span>
        </div>
        <div className="info-row">
          <span>Date:</span>
          <span>{formatDate(invoice.sale_date)} {formatTime(invoice.created_at)}</span>
        </div>
        {invoice.customer_name && (
          <>
            <div className="info-row">
              <span>Customer:</span>
              <span>{invoice.customer_name}</span>
            </div>
            {invoice.customer_phone && (
              <div className="info-row">
                <span>Phone:</span>
                <span>{invoice.customer_phone}</span>
              </div>
            )}
          </>
        )}
      </div>

      <div className="divider">------------------------------------------------</div>

      {/* Items Table */}
      <div className="receipt-items">
        <div className="items-header-80">
          <span style={{flex: 3}}>Item Name</span>
          <span style={{flex: 1, textAlign: 'center'}}>Qty</span>
          <span style={{flex: 1, textAlign: 'right'}}>Rate</span>
          <span style={{flex: 1, textAlign: 'right'}}>Amount</span>
        </div>
        <div className="divider">------------------------------------------------</div>
        {invoice.items?.map((item, index) => (
          <div key={index}>
            <div className="item-row-80">
              <span style={{flex: 3}}>{item.product_name}</span>
              <span style={{flex: 1, textAlign: 'center'}}>{item.quantity}</span>
              <span style={{flex: 1, textAlign: 'right'}}>₹{item.rate.toFixed(2)}</span>
              <span style={{flex: 1, textAlign: 'right'}}>₹{item.amount.toFixed(2)}</span>
            </div>
            {item.batch_no && (
              <div style={{fontSize: '8px', marginLeft: '4px', color: '#666'}}>
                Batch: {item.batch_no}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="divider">------------------------------------------------</div>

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
          <span>GST Amount:</span>
          <span>₹{invoice.tax_amount.toFixed(2)}</span>
        </div>
        <div className="divider">------------------------------------------------</div>
        <div className="total-row grand-total">
          <span>GRAND TOTAL:</span>
          <span>₹{invoice.net_amount.toFixed(2)}</span>
        </div>
      </div>

      <div className="divider">================================================</div>

      {/* Footer */}
      <div className="receipt-footer">
        <p>Payment Mode: {invoice.payment_mode}</p>
        <p className="thank-you">Thank You for Your Business!</p>
        <p>Please visit again</p>
        <p className="powered-by">Powered by CoreG1 Inventory Management System</p>
      </div>
    </div>
  );
}
