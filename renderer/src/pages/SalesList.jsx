import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Search, Eye, Trash2, ShoppingCart, FileText, Download, X, CheckCircle, Truck, DollarSign, CreditCard, Info, Printer, RefreshCw, Edit } from 'lucide-react';
import PaymentEntryModal from '../components/PaymentEntryModal';

export default function SalesList() {
  const [sales, setSales] = useState([]);
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: ''
  });
  const [loading, setLoading] = useState(true);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedSaleForPayment, setSelectedSaleForPayment] = useState(null);
  
  const [selectedSaleId, setSelectedSaleId] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    loadSettings();
    loadSales();
  }, []);

  const loadSettings = async () => {
    try {
      const data = await window.electronAPI.settings.getAll();
      setSettings(data || null);
    } catch (error) {
      console.error('Failed to load settings:', error);
    }
  };

  const loadSales = async () => {
    setLoading(true);
    try {
      const data = await window.electronAPI.sales.getAll(filters);
      setSales(data || []);
      if (data && data.length > 0) {
        handleSelectSale(data[0].id);
      } else {
        setSelectedSaleId(null);
        setPreviewData(null);
      }
    } catch (error) {
      console.error('Failed to load sales:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadSalesListOnly = async () => {
    try {
      const data = await window.electronAPI.sales.getAll(filters);
      setSales(data || []);
    } catch (error) {
      console.error('Failed to load sales list:', error);
    }
  };

  const handleSelectSale = async (id) => {
    setSelectedSaleId(id);
    setPreviewLoading(true);
    try {
      const data = await window.electronAPI.sales.getById(id);
      const paymentEntries = await window.electronAPI.sales.getPaymentEntries(id);
      const customer = data.customer_id ? await window.electronAPI.customers.getById(data.customer_id) : null;
      setPreviewData({ ...data, paymentEntries, customer });
    } catch (error) {
      console.error('Failed to load sale details:', error);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (confirm('Are you sure you want to delete this sale?')) {
      try {
        await window.electronAPI.sales.delete(id);
        alert('Sale deleted successfully');
        loadSales();
      } catch (error) {
        console.error('Failed to delete sale:', error);
        alert('Failed to delete sale');
      }
    }
  };

  const handleMarkDelivered = async () => {
    if (!previewData) return;
    try {
      await window.electronAPI.sales.updateDeliveryStatus(previewData.id, 'DELIVERED');
      alert('Marked as delivered!');
      await handleSelectSale(previewData.id);
      await loadSalesListOnly();
    } catch (error) {
      console.error('Failed to update delivery status:', error);
      alert('Failed to update status');
    }
  };

  const handleAddPayment = () => {
    setSelectedSaleForPayment(previewData);
    setShowPaymentModal(true);
  };

  const handleMarkPaid = async () => {
    if (!previewData) return;
    try {
      const totalPaid = (previewData.paymentEntries || []).reduce((sum, e) => sum + e.amount, 0);
      const remaining = previewData.net_amount - totalPaid;
      
      if (remaining <= 0) {
        alert('This sale is already fully paid');
        return;
      }

      await window.electronAPI.sales.createPaymentEntry({
        sale_id: previewData.id,
        entry_type: 'CASH',
        amount: remaining,
        entry_date: new Date().toISOString().split('T')[0],
        remarks: 'Quick Settlement'
      });

      alert('Balance marked as Paid!');
      await handleSelectSale(previewData.id);
      await loadSalesListOnly();
    } catch (error) {
      console.error('Failed to mark as paid:', error);
      alert('Failed to update status');
    }
  };

  const getStatusBadge = (sale) => {
    const { delivery_status, cash_received_status, has_cheque } = sale;
    
    if (delivery_status === 'DELIVERED' && cash_received_status === 'RECEIVED') {
      const text = has_cheque > 0 ? 'Delivered + Cheque Received' : 'Delivered + Cash Received';
      return { text, class: 'badge-success' };
    }
    if (delivery_status === 'DELIVERED' && cash_received_status === 'PENDING') {
      return { text: 'Delivered + Cash Pending', class: 'badge-warning' };
    }
    if (delivery_status === 'PENDING') {
      return { text: 'Pending Delivery', class: 'badge-secondary' };
    }
    return { text: sale.payment_status, class: 'badge-success' };
  };

  const generateInvoice = async (id) => {
    try {
      await window.electronAPI.sales.generateInvoice(id);
      alert('Invoice generated successfully!');
    } catch (error) {
      console.error('Failed to generate invoice:', error);
      alert('Failed to generate invoice');
    }
  };

  const downloadInvoicePDF = async (id) => {
    try {
      const result = await window.electronAPI.sales.downloadInvoicePDF(id);
      if (result?.success) {
        alert(`✅ Invoice PDF saved to:\n${result.filePath}`);
      }
    } catch (error) {
      console.error('Failed to download invoice PDF:', error);
      alert('Failed to download PDF: ' + (error.message || error));
    }
  };

  const filteredSales = sales.filter((sale) => {
    if (!searchQuery) return true;
    const queryLower = searchQuery.toLowerCase();
    const invoiceNo = `${settings?.invoice_prefix || 'INV'}-${sale.id.toString().padStart(6, '0')}`.toLowerCase();
    const shortNo = `#${sale.id}`.toLowerCase();
    const customer = (sale.customer_name || 'Walk-in Customer').toLowerCase();
    return invoiceNo.includes(queryLower) || shortNo.includes(queryLower) || customer.includes(queryLower);
  });

  return (
    <div className="flex flex-col space-y-4 min-h-[calc(100vh-80px)]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-2.5">
        <div>
          <h1 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-0.5">Sales History</h1>
          <p className="text-[10px] text-slate-500 dark:text-dark-400">View and manage all sales transactions</p>
        </div>
        <Link 
          to="/sales/new" 
          className="btn-primary py-1.5 px-3.5 flex items-center gap-1.5 text-xs font-semibold shrink-0"
        >
          <Plus size={14} />
          <span>New Sale</span>
        </Link>
      </div>

      {/* Filters */}
      <div className="card p-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 md:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Start Date</label>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
              className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">End Date</label>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
              className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white"
            />
          </div>
          <div>
            <button 
              onClick={loadSales} 
              className="btn-secondary py-1.5 px-3 w-full shadow-sm flex items-center justify-center gap-1.5 text-xs text-slate-300 hover:bg-white/5 border border-white/10"
            >
              <Search size={14} />
              <span>Filter</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-grow items-start">
        {/* Left Selector List */}
        <div className="lg:col-span-4 flex flex-col space-y-3">
          <div className="card p-3 flex flex-col space-y-3">
            <div className="flex justify-between items-center">
              <h2 className="text-xs font-black text-white uppercase tracking-wider">Invoices</h2>
              <span className="text-xs text-dark-400 bg-white/5 px-2 py-0.5 rounded">
                {filteredSales.length} Records
              </span>
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-dark-400" size={14} />
              <input
                type="text"
                placeholder="Search invoice or customer..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input pl-9 pr-4 py-1.5 text-xs w-full bg-dark-800 border-white/10 text-white"
              />
            </div>

            <div className="overflow-y-auto max-h-[60vh] pr-1 space-y-2 custom-scrollbar">
              {loading ? (
                <div className="flex justify-center py-8">
                  <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
                </div>
              ) : filteredSales.length === 0 ? (
                <div className="text-center py-8 text-dark-400">No invoices found</div>
              ) : (
                filteredSales.map((sale) => (
                  <div
                    key={sale.id}
                    onClick={() => handleSelectSale(sale.id)}
                    className={`p-3 rounded-md border transition-colors cursor-pointer ${
                      selectedSaleId === sale.id
                        ? 'bg-blue-600/10 border-blue-500'
                        : 'bg-dark-800/40 border-white/5 hover:bg-dark-800/80 hover:border-white/10'
                    }`}
                  >
                    <div className="flex justify-between items-start mb-1">
                      <span className="font-mono text-xs font-bold text-primary-400">
                        {settings?.invoice_prefix || 'INV'}-{sale.id.toString().padStart(6, '0')}
                      </span>
                      <span className="text-[10px] text-dark-400">{sale.sale_date}</span>
                    </div>
                    <div className="text-white text-sm font-medium truncate mb-1.5">
                      {sale.customer_name || 'Walk-in Customer'}
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-emerald-400 text-xs font-bold">₹{sale.net_amount?.toFixed(2)}</span>
                      <span className={`text-[9px] px-2 py-0.5 rounded-full badge ${getStatusBadge(sale).class}`}>
                        {getStatusBadge(sale).text}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Preview Pane */}
        <div className="lg:col-span-8 flex flex-col space-y-4">
          {selectedSaleId ? (
            previewLoading ? (
              <div className="card flex justify-center items-center h-[500px]">
                <div className="w-12 h-12 border-4 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : previewData ? (
              <div className="space-y-4">
                {/* Actions Panel */}
                <div className="card p-2.5 flex flex-wrap items-center justify-between gap-2 bg-dark-800/90 border-white/10">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white uppercase tracking-wider">Invoice Actions</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => generateInvoice(previewData.id)}
                      className="btn-primary py-1.5 px-3 text-xs flex items-center gap-1.5 font-semibold"
                      title="Print Invoice"
                    >
                      <Printer size={14} />
                      <span>Print</span>
                    </button>
                    <button
                      onClick={() => downloadInvoicePDF(previewData.id)}
                      className="btn-secondary py-1.5 px-3 text-xs flex items-center gap-1.5 border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/10"
                      title="Download PDF"
                    >
                      <Download size={14} />
                      <span>Download PDF</span>
                    </button>
                    <Link
                      to={`/sales/edit/${previewData.id}`}
                      className="btn-secondary py-1.5 px-3 text-xs flex items-center gap-1.5 border-blue-500/20 text-blue-400 hover:bg-blue-500/10 font-semibold"
                      title="Edit Invoice"
                    >
                      <Edit size={14} />
                      <span>Edit</span>
                    </Link>
                    <button
                      onClick={() => generateInvoice(previewData.id)}
                      className="btn-secondary py-1.5 px-3 text-xs flex items-center gap-1.5 text-slate-300 hover:bg-white/5 border-white/10"
                      title="Reprint Invoice"
                    >
                      <RefreshCw size={14} />
                      <span>Reprint</span>
                    </button>
                    <button
                      onClick={() => handleDelete(previewData.id)}
                      className="btn-secondary py-1.5 px-3 text-xs flex items-center gap-1.5 border-red-500/20 text-red-400 hover:bg-red-500/10"
                      title="Delete Invoice"
                    >
                      <Trash2 size={14} />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>

                {/* Print Format Invoice Preview */}
                <div className="overflow-y-auto max-h-[85vh] custom-scrollbar border border-slate-200 dark:border-white/10 rounded-lg bg-white p-6 shadow-md">
                  <div className="invoice-container text-black text-left select-text" style={{ fontSize: '10.5px', fontFamily: "'Segoe UI', Arial, sans-serif", color: '#111', lineHeight: 1.45 }}>
                    
                    {/* Header */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px', paddingBottom: '10px', borderBottom: '2px solid #000' }}>
                      <div style={{ flex: 1 }}>
                        <h1 style={{ color: '#000', fontSize: '19px', marginBottom: '2px', fontWeight: 700, margin: 0, lineHeight: 1.2 }}>
                          {settings?.company_name || 'CoreG1 Store'}
                        </h1>
                        <div style={{ fontSize: '9.5px', color: '#333', margin: '2px 0 0 0', lineHeight: 1.5 }}>
                          {[
                            settings?.company_address,
                            settings?.company_phone ? `Phone: ${settings.company_phone}` : '',
                            settings?.company_email ? `Email: ${settings.company_email}` : '',
                            settings?.company_gst ? `GSTIN: ${settings.company_gst}` : ''
                          ].filter(Boolean).map((text, idx, arr) => (
                            <span key={idx}>
                              {text}{idx < arr.length - 1 ? ' | ' : ''}
                            </span>
                          ))}
                        </div>
                        {settings?.drug_license && (
                          <div style={{ marginTop: '3px', padding: '2px 6px', backgroundColor: '#f0f0f0', border: '1px solid #ccc', display: 'inline-block', fontSize: '8px', fontWeight: 600, color: '#444' }}>
                            License: {settings.drug_license}
                          </div>
                        )}
                      </div>
                      <div style={{ textAlign: 'right', minWidth: '150px' }}>
                        <div style={{ display: 'inline-block', backgroundColor: '#000', color: '#fff', padding: '5px 14px', marginBottom: '5px', fontSize: '18px', fontWeight: 700, letterSpacing: '0.5px', lineHeight: 1.2 }}>
                          INVOICE
                        </div>
                        <div style={{ fontSize: '9.5px', color: '#333', lineHeight: 1.6 }}>
                          <div><strong>#</strong> {settings?.invoice_prefix || 'INV'}-{previewData.id.toString().padStart(6, '0')}</div>
                          <div>Date: {new Date(previewData.sale_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                        </div>
                      </div>
                    </div>

                    {/* Bill To */}
                    <div style={{ marginBottom: '10px', backgroundColor: '#f8f8f8', padding: '7px 10px', borderLeft: '3px solid #000' }}>
                      <h3 style={{ margin: '0 0 3px 0', fontSize: '9px', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.5px', color: '#000' }}>
                        Bill To
                      </h3>
                      <div style={{ fontSize: '11px', fontWeight: 700, marginBottom: '2px', color: '#000' }}>
                        {previewData.customer?.name || previewData.customer_name || 'Walk-in Customer'}
                      </div>
                      {(previewData.customer?.phone || previewData.customer_phone) && (
                        <p style={{ margin: '1px 0', fontSize: '9px', color: '#333' }}>
                          <strong>Phone:</strong> {previewData.customer?.phone || previewData.customer_phone}
                        </p>
                      )}
                      {(previewData.customer?.address || previewData.customer_address) && (
                        <p style={{ margin: '1px 0', fontSize: '9px', color: '#333' }}>
                          <strong>Address:</strong> {previewData.customer?.address || previewData.customer_address}
                        </p>
                      )}
                      {(previewData.customer?.gst_no || previewData.customer_gst) && (
                        <p style={{ margin: '1px 0', fontSize: '9px', color: '#333' }}>
                          <strong>GSTIN:</strong> {previewData.customer?.gst_no || previewData.customer_gst}
                        </p>
                      )}
                    </div>

                    {/* Items Table */}
                    <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '10px', fontSize: '9.5px', tableLayout: 'fixed', wordBreak: 'break-word' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#000', color: '#fff' }}>
                          <th style={{ fontWeight: 700, textAlign: 'left', padding: '6px 6px', fontSize: '9px', textTransform: 'uppercase', letterSpacing: '0.3px', width: '30%', color: '#fff' }}>Item</th>
                          <th style={{ fontWeight: 700, textAlign: 'left', padding: '6px 6px', fontSize: '9px', textTransform: 'uppercase', letterSpacing: '0.3px', width: '10%', color: '#fff' }}>Batch</th>
                          <th style={{ fontWeight: 700, textAlign: 'left', padding: '6px 6px', fontSize: '9px', textTransform: 'uppercase', letterSpacing: '0.3px', width: '10%', color: '#fff' }}>Expiry</th>
                          <th style={{ fontWeight: 700, textAlign: 'right', padding: '6px 6px', fontSize: '9px', textTransform: 'uppercase', letterSpacing: '0.3px', width: '8%', color: '#fff' }}>Qty</th>
                          <th style={{ fontWeight: 700, textAlign: 'right', padding: '6px 6px', fontSize: '9px', textTransform: 'uppercase', letterSpacing: '0.3px', width: '10%', color: '#fff' }}>Rate</th>
                          <th style={{ fontWeight: 700, textAlign: 'right', padding: '6px 6px', fontSize: '9px', textTransform: 'uppercase', letterSpacing: '0.3px', width: '8%', color: '#fff' }}>Disc%</th>
                          <th style={{ fontWeight: 700, textAlign: 'right', padding: '6px 6px', fontSize: '9px', textTransform: 'uppercase', letterSpacing: '0.3px', width: '8%', color: '#fff' }}>Tax%</th>
                          <th style={{ fontWeight: 700, textAlign: 'right', padding: '6px 6px', fontSize: '9px', textTransform: 'uppercase', letterSpacing: '0.3px', width: '14%', color: '#fff' }}>Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {previewData.items?.map((item, idx) => {
                          const expiryStr = item.expiry_date
                            ? new Date(item.expiry_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })
                            : '-';
                          const displayUnit = item.unit || item.base_unit || 'PCS';
                          return (
                            <tr key={idx} style={{ backgroundColor: idx % 2 === 1 ? '#f7f7f7' : '#fff' }}>
                              <td style={{ padding: '5px 6px', borderBottom: '1px solid #e8e8e8', verticalAlign: 'top' }}>
                                <div style={{ fontWeight: 600 }}>{item.product_name}</div>
                              </td>
                              <td style={{ padding: '5px 6px', borderBottom: '1px solid #e8e8e8', verticalAlign: 'top' }}>
                                <span style={{ fontSize: '8px', color: '#666' }}>{item.batch_no || '-'}</span>
                              </td>
                              <td style={{ padding: '5px 6px', borderBottom: '1px solid #e8e8e8', verticalAlign: 'top' }}>
                                <span style={{ fontSize: '8px', color: '#c00', fontWeight: 600 }}>{expiryStr}</span>
                              </td>
                              <td style={{ padding: '5px 6px', borderBottom: '1px solid #e8e8e8', textAlign: 'right', verticalAlign: 'top' }}>
                                {item.quantity} {displayUnit}
                              </td>
                              <td style={{ padding: '5px 6px', borderBottom: '1px solid #e8e8e8', textAlign: 'right', verticalAlign: 'top' }}>
                                ₹{item.rate?.toFixed(2)}
                              </td>
                              <td style={{ padding: '5px 6px', borderBottom: '1px solid #e8e8e8', textAlign: 'right', verticalAlign: 'top' }}>
                                {item.discount}%
                              </td>
                              <td style={{ padding: '5px 6px', borderBottom: '1px solid #e8e8e8', textAlign: 'right', verticalAlign: 'top' }}>
                                {item.tax_rate}%
                              </td>
                              <td style={{ padding: '5px 6px', borderBottom: '1px solid #e8e8e8', textAlign: 'right', fontWeight: 700, verticalAlign: 'top' }}>
                                ₹{item.amount?.toFixed(2)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>

                    {/* Totals & Payment Info Split */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: '10px' }}>
                      <div style={{ flex: 1, paddingRight: '15px' }}>
                        <p style={{ margin: '2px 0', fontSize: '9px' }}>
                          <strong>Payment Mode:</strong> {previewData.payment_mode || 'CASH'}
                        </p>
                        <p style={{ margin: '2px 0', fontSize: '9px' }}>
                          <strong>Payment Status:</strong> {previewData.cash_received_status || previewData.payment_status}
                        </p>
                        <p style={{ margin: '2px 0', fontSize: '9px' }}>
                          <strong>Delivery Status:</strong> {previewData.delivery_status || 'DELIVERED'}
                        </p>
                      </div>

                      <div style={{ width: '260px', backgroundColor: '#f8f8f8', border: '1px solid #ddd', padding: '10px', marginLeft: 'auto' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', fontSize: '10px', color: '#222' }}>
                          <span>Subtotal</span>
                          <span>₹{previewData.total_amount?.toFixed(2)}</span>
                        </div>
                        {previewData.discount > 0 && (
                          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', fontSize: '10px', color: '#222' }}>
                            <span>Discount</span>
                            <span>-₹{previewData.discount?.toFixed(2)}</span>
                          </div>
                        )}
                        {previewData.tax_amount > 0 && (
                          <>
                            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', fontSize: '9.5px', color: '#555' }}>
                              <span>CGST</span>
                              <span>+₹{(previewData.tax_amount / 2).toFixed(2)}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', fontSize: '9.5px', color: '#555' }}>
                              <span>SGST</span>
                              <span>+₹{(previewData.tax_amount / 2).toFixed(2)}</span>
                            </div>
                          </>
                        )}
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', fontSize: '9.5px', color: '#555' }}>
                          <span>Total Tax (GST)</span>
                          <span>+₹{previewData.tax_amount?.toFixed(2)}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '2px solid #000', marginTop: '5px', paddingTop: '6px', fontWeight: 700, fontSize: '12px', color: '#000' }}>
                          <span>Net Amount</span>
                          <span>₹{previewData.net_amount?.toFixed(2)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Footer */}
                    <div style={{ marginTop: '14px', paddingTop: '10px', borderTop: '1px solid #ddd' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div style={{ flex: 1 }}>
                          <h4 style={{ fontSize: '9px', marginBottom: '4px', textTransform: 'uppercase', margin: 0, fontWeight: 700, color: '#000' }}>
                            Terms &amp; Conditions
                          </h4>
                          <p style={{ fontSize: '8.5px', margin: '1px 0', lineHeight: 1.3, color: '#444' }}>• Goods once sold will not be taken back or exchanged</p>
                          <p style={{ fontSize: '8.5px', margin: '1px 0', lineHeight: 1.3, color: '#444' }}>• All disputes subject to local jurisdiction only</p>
                          <p style={{ fontSize: '8.5px', margin: '1px 0', lineHeight: 1.3, color: '#444' }}>• Please check items before leaving the counter</p>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ marginTop: '22px', paddingTop: '5px', borderTop: '1px solid #000', width: '130px', textAlign: 'center', fontSize: '8.5px', color: '#000' }}>
                            Authorized Signatory
                          </div>
                        </div>
                      </div>
                      <div style={{ textAlign: 'center', marginTop: '10px', fontSize: '10px', fontWeight: 700, color: '#000' }}>
                        Thank you for your business! Visit Again
                      </div>
                      <div style={{ textAlign: 'center', marginTop: '6px', fontSize: '8.5px', color: '#888' }}>
                        CoreG1 Management System
                      </div>
                    </div>

                  </div>
                </div>

                {/* Status displays & payment settlement action */}
                <div className="card p-6 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-dark-400 text-sm block mb-1">Delivery Status:</span>
                      <span className={`badge ${previewData.delivery_status === 'DELIVERED' ? 'badge-success' : 'badge-secondary'}`}>
                        {previewData.delivery_status || 'DELIVERED'}
                      </span>
                    </div>
                    <div>
                      <span className="text-dark-400 text-sm block mb-1">Payment Status:</span>
                      <span className={`badge ${previewData.cash_received_status === 'RECEIVED' ? 'badge-success' : 'badge-warning'}`}>
                        {previewData.cash_received_status || previewData.payment_status}
                      </span>
                    </div>
                  </div>

                  {(previewData.delivery_status === 'PENDING' || previewData.cash_received_status === 'PENDING') && (
                    <div className="flex gap-3 pt-2 border-t border-white/5">
                      {previewData.delivery_status === 'PENDING' && (
                        <button onClick={handleMarkDelivered} className="btn-primary flex items-center justify-center gap-2 flex-1 py-2">
                          <Truck size={16} />
                          Mark Delivered
                        </button>
                      )}
                      {previewData.cash_received_status === 'PENDING' && (
                        <>
                          <button onClick={handleAddPayment} className="btn-secondary flex items-center justify-center gap-2 flex-1 py-2">
                            <DollarSign size={16} />
                            Add Payment
                          </button>
                          <button onClick={handleMarkPaid} className="btn-primary flex items-center justify-center gap-2 flex-1 py-2">
                            <CheckCircle size={16} />
                            Settled Full
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  {/* Payment History */}
                  {previewData.paymentEntries && previewData.paymentEntries.length > 0 && (
                    <div className="pt-4 border-t border-white/5">
                      <h3 className="text-sm font-semibold text-dark-400 uppercase mb-3">Payment History</h3>
                      <div className="space-y-2">
                        {previewData.paymentEntries.map((entry, idx) => (
                          <div key={idx} className="p-3 rounded-lg bg-dark-700/50 border border-white/5 flex justify-between items-center">
                            <div>
                              <div className="flex items-center gap-2">
                                {entry.entry_type === 'CASH' ? (
                                  <DollarSign size={14} className="text-emerald-400" />
                                ) : (
                                  <CreditCard size={14} className="text-blue-400" />
                                )}
                                <span className="text-white font-medium text-sm">{entry.entry_type}</span>
                              </div>
                              <p className="text-[10px] text-dark-400 mt-0.5">{entry.entry_date}</p>
                              {entry.entry_type === 'CHEQUE' && (
                                <p className="text-[10px] text-dark-400">
                                  Cheque #{entry.cheque_no} - {entry.bank_name}
                                </p>
                              )}
                            </div>
                            <span className="text-emerald-400 font-bold text-sm">₹{entry.amount.toFixed(2)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="card flex justify-center items-center h-[500px]">
                <p className="text-dark-400">No sale details available</p>
              </div>
            )
          ) : (
            <div className="card flex flex-col justify-center items-center h-[500px] text-center p-6">
              <ShoppingCart size={64} className="text-dark-600 mb-4" />
              <h3 className="text-lg font-bold text-white mb-2">No Sale Selected</h3>
              <p className="text-dark-400 max-w-sm">
                Select an invoice from the left history pane or click the filters to search.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Payment Entry Modal */}
      <PaymentEntryModal
        isOpen={showPaymentModal}
        onClose={() => {
          setShowPaymentModal(false);
          setSelectedSaleForPayment(null);
        }}
        saleId={selectedSaleForPayment?.id}
        saleAmount={selectedSaleForPayment?.net_amount}
        onSuccess={async () => {
          setShowPaymentModal(false);
          setSelectedSaleForPayment(null);
          if (previewData) {
            await handleSelectSale(previewData.id);
          }
          await loadSalesListOnly();
        }}
      />
    </div>
  );
}

