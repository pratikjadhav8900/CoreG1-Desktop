import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Save, X, Plus, Trash2, Search, User, ShoppingBag, Printer } from 'lucide-react';
import InlinePartyForm from '../components/InlinePartyForm';

export default function PurchaseForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [products, setProducts] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [items, setItems] = useState([]);
  const [formData, setFormData] = useState({
    invoice_no: '',
    purchase_date: new Date().toISOString().split('T')[0],
    supplier_id: null
  });
  const [loading, setLoading] = useState(false);
  const [suppliers, setSuppliers] = useState([]);
  const [showSupplierForm, setShowSupplierForm] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [productBatches, setProductBatches] = useState([]);
  const [showBatchSelector, setShowBatchSelector] = useState(false);

  const supplierOptions = useMemo(() => {
    return suppliers.map((supplier) => (
      <option key={supplier.id} value={supplier.id}>
        {supplier.name} {supplier.phone ? `(${supplier.phone})` : ''}
      </option>
    ));
  }, [suppliers]);

  useEffect(() => {
    loadProducts();
    loadSuppliers();
    if (id) {
      loadPurchase(id);
    } else {
      generateInvoiceNumber();
    }
  }, [id]);

  const loadPurchase = async (purchaseId) => {
    try {
      const data = await window.electronAPI.purchases.getById(purchaseId);
      if (data) {
        setFormData({
          invoice_no: data.invoice_no,
          purchase_date: data.purchase_date,
          supplier_id: data.supplier_id
        });
        
        if (data.items) {
          setItems(data.items.map(item => ({
            product_id: item.product_id,
            product_name: item.product_name || 'Unknown Product',
            product_code: item.product_code || '',
            batch_no: item.batch_no,
            expiry_date: item.expiry_date,
            quantity: item.quantity,
            rate: item.rate,
            margin_percent: item.margin_percent || 0,
            sale_rate: item.sale_rate || 0,
            discount: item.discount || 0,
            tax_rate: item.tax_rate || 0,
            amount: item.amount
          })));
        }
      }
    } catch (error) {
      console.error('Failed to load purchase:', error);
      alert('Failed to load purchase details');
      navigate('/purchases');
    }
  };

  const loadSuppliers = async () => {
    try {
      const data = await window.electronAPI.suppliers.getAll();
      setSuppliers(data || []);
    } catch (error) {
      console.error('Failed to load suppliers:', error);
    }
  };

  const loadProducts = async () => {
    try {
      const data = await window.electronAPI.products.getAll();
      setProducts(data || []);
    } catch (error) {
      console.error('Failed to load products:', error);
    }
  };

  const generateInvoiceNumber = async () => {
    try {
      const purchases = await window.electronAPI.purchases.getAll();
      
      if (purchases && purchases.length > 0) {
        const invoiceNumbers = purchases
          .map(p => p.invoice_no)
          .filter(inv => inv && inv.startsWith('INV-'))
          .map(inv => parseInt(inv.replace('INV-', '')))
          .filter(num => !isNaN(num));
        
        const maxNumber = invoiceNumbers.length > 0 ? Math.max(...invoiceNumbers) : 0;
        const nextNumber = maxNumber + 1;
        const newInvoiceNo = `INV-${String(nextNumber).padStart(3, '0')}`;
        
        setFormData(prev => ({ ...prev, invoice_no: newInvoiceNo }));
      } else {
        setFormData(prev => ({ ...prev, invoice_no: 'INV-001' }));
      }
    } catch (error) {
      console.error('Failed to generate invoice number:', error);
      setFormData(prev => ({ ...prev, invoice_no: 'INV-001' }));
    }
  };

  const searchProducts = (query) => {
    if (!query) {
      setSearchResults([]);
      return;
    }
    const results = products.filter(p => 
      p.name.toLowerCase().includes(query.toLowerCase()) ||
      (p.code && p.code.toLowerCase().includes(query.toLowerCase()))
    );
    setSearchResults(results.slice(0, 10));
  };

  const handleProductClick = async (product) => {
    setSelectedProduct(product);
    try {
      const batches = await window.electronAPI.inventory.getByProduct(product.id);
      setProductBatches(batches || []);
      setShowBatchSelector(true);
      setSearchResults([]);
      setSearchTerm('');
    } catch (error) {
      console.error('Failed to load batches:', error);
      addItemWithBatch(product, null);
    }
  };

  const addItemWithBatch = async (product, batch = null) => {
    let finalBatchNo = batch?.batch_no || '';
    let finalExpiry = batch?.expiry_date || '';

    if (!batch) {
      try {
        finalBatchNo = await window.electronAPI.inventory.getNextBatch(product.id);
      } catch (error) {
        console.error('Failed to get next batch:', error);
      }
    }

    setItems([...items, {
      product_id: product.id,
      product_name: product.name,
      product_code: product.code || '',
      batch_no: finalBatchNo,
      expiry_date: finalExpiry,
      quantity: 1,
      rate: product.purchase_rate || 0,
      margin_percent: product.purchase_rate > 0 ? ((product.sale_rate - product.purchase_rate) / product.purchase_rate) * 100 : 0,
      sale_rate: product.sale_rate || 0,
      discount: 0,
      tax_rate: product.gst_rate || 0,
      amount: product.purchase_rate || 0
    }]);
    setShowBatchSelector(false);
    setSelectedProduct(null);
    setProductBatches([]);
  };

  const updateItem = (index, field, value) => {
    const newItems = [...items];
    newItems[index][field] = value;
    
    const item = newItems[index];

    if (field === 'margin_percent') {
      item.sale_rate = item.rate * (1 + value / 100);
    } else if (field === 'sale_rate') {
      item.margin_percent = item.rate > 0 ? ((value - item.rate) / item.rate) * 100 : 0;
    } else if (field === 'rate') {
      item.sale_rate = value * (1 + (item.margin_percent || 0) / 100);
    }

    const subtotal = item.quantity * item.rate;
    const discountAmount = (subtotal * item.discount) / 100;
    const taxableAmount = subtotal - discountAmount;
    const taxAmount = (taxableAmount * item.tax_rate) / 100;
    item.amount = taxableAmount + taxAmount;
    
    setItems(newItems);
  };

  const removeItem = (index) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const calculateTotals = () => {
    const subtotal = items.reduce((sum, item) => sum + (item.quantity * item.rate), 0);
    const totalDiscount = items.reduce((sum, item) => {
      const itemSubtotal = item.quantity * item.rate;
      return sum + ((itemSubtotal * item.discount) / 100);
    }, 0);
    const totalTax = items.reduce((sum, item) => {
      const itemSubtotal = item.quantity * item.rate;
      const itemDiscount = (itemSubtotal * item.discount) / 100;
      const itemTaxable = itemSubtotal - itemDiscount;
      return sum + ((itemTaxable * item.tax_rate) / 100);
    }, 0);
    const netAmount = subtotal - totalDiscount + totalTax;
    
    return { subtotal, totalDiscount, totalTax, netAmount };
  };

  const handleSubmit = async (e, andPrint = false) => {
    if (e && e.preventDefault) e.preventDefault();
    
    if (!formData.invoice_no || formData.invoice_no.trim() === '') {
      alert('Please enter an Invoice Number');
      return;
    }
    
    if (!formData.purchase_date) {
      alert('Please select a Purchase Date');
      return;
    }
    
    if (items.length === 0) {
      alert('Please add items');
      return;
    }

    for (const item of items) {
      if (!item.batch_no || item.batch_no.trim() === '') {
        alert(`Please enter Batch No for ${item.product_name}`);
        return;
      }
      if (!item.expiry_date) {
        alert(`Please enter Expiry Date for ${item.product_name}`);
        return;
      }
      if (item.quantity <= 0) {
        alert(`Quantity must be greater than 0 for ${item.product_name}`);
        return;
      }
    }

    setLoading(true);
    try {
      const totals = calculateTotals();
      const purchaseData = {
        ...formData,
        total_amount: totals.subtotal,
        discount: totals.totalDiscount,
        tax_amount: totals.totalTax,
        net_amount: totals.netAmount,
        items
      };

      let savedResult;
      if (id) {
        savedResult = await window.electronAPI.purchases.update(id, purchaseData);
        alert('Purchase updated successfully!');
      } else {
        savedResult = await window.electronAPI.purchases.create(purchaseData);
        alert('Purchase saved successfully!');
      }

      if (andPrint) {
        const purchaseIdToPrint = id || savedResult?.id || savedResult;
        if (purchaseIdToPrint) {
          await window.electronAPI.purchases.downloadPDF(purchaseIdToPrint);
        }
      }

      navigate('/purchases');
    } catch (error) {
      console.error('Failed to save purchase:', error);
      const errorMessage = error.message ? 
        (error.message.includes('Error:') ? error.message.split('Error:')[1].trim() : error.message) 
        : 'Failed to save purchase';
      alert(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const totals = calculateTotals();
  const selectedSupplier = suppliers.find(s => s.id === formData.supplier_id);

  return (
    <div className="flex flex-col space-y-4 min-h-[calc(100vh-80px)]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-2.5">
        <div>
          <h1 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-0.5">
            {id ? `Edit Purchase #${formData.invoice_no}` : 'Purchase Billing'}
          </h1>
          <p className="text-[10px] text-slate-500 dark:text-dark-400">
            {id ? 'Update purchase entry details' : 'Create new purchase order / goods receipt'}
          </p>
        </div>
        <div className="flex gap-2">
          <button 
            onClick={() => navigate('/purchases')} 
            className="btn-secondary py-1.5 px-3 shadow-sm flex items-center gap-1.5 text-xs text-slate-300 hover:bg-white/5 border border-white/10"
          >
            <X size={14} />
            Cancel
          </button>
          <button 
            onClick={(e) => handleSubmit(e, false)} 
            disabled={loading || items.length === 0} 
            className="btn-secondary py-1.5 px-3 flex items-center gap-1.5 text-xs text-slate-300 hover:bg-white/5 border border-white/10"
          >
            <Save size={14} />
            {loading ? '...' : (id ? 'Update' : 'Save Only')}
          </button>
          <button 
            onClick={(e) => handleSubmit(e, true)} 
            disabled={loading || items.length === 0} 
            className="btn-primary py-1.5 px-3.5 flex items-center gap-1.5 text-xs font-semibold"
          >
            <Printer size={14} />
            {loading ? '...' : 'Save & Print'}
          </button>
        </div>
      </div>

      {/* Top Search & Supplier Area */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 card p-3 relative z-20">
        {/* Left: Product Search */}
        <div className="md:col-span-8 relative">
          <label className="block text-xs font-semibold text-slate-300 mb-1 uppercase tracking-wider">Product Search</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 dark:text-dark-400" size={16} />
            <input
              type="text"
              placeholder="Search product by name / code / barcode..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                searchProducts(e.target.value);
              }}
              className="input pl-9 pr-4 py-1.5 text-sm w-full bg-dark-800 border-white/20 focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
              autoFocus
            />
            {searchResults.length > 0 && (
              <div className="absolute z-50 w-full mt-1 bg-white dark:bg-dark-800 border border-gray-200 dark:border-white/10 rounded-lg shadow-2xl max-h-64 overflow-y-auto custom-scrollbar divide-y divide-slate-100 dark:divide-white/5">
                {searchResults.map((product) => (
                  <button
                    key={product.id}
                    onClick={() => handleProductClick(product)}
                    className="w-full p-2.5 text-left hover:bg-slate-50 dark:hover:bg-white/5 transition-colors flex justify-between items-center group"
                  >
                    <div>
                      <div className="font-bold text-sm text-slate-800 dark:text-white group-hover:text-primary-400 truncate max-w-[320px]">
                        {product.name}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-dark-400 mt-0.5">
                        Code: <span className="font-medium text-slate-700 dark:text-white">{product.code || 'N/A'}</span> | Pur Rate: <span className="font-medium text-emerald-400">₹{product.purchase_rate || 0}</span> | MRP: <span className="font-medium text-slate-300">₹{product.sale_rate || 0}</span>
                      </div>
                    </div>
                    <div className="p-1 rounded bg-primary-500/10 text-primary-400 group-hover:bg-primary-500 group-hover:text-white transition-colors">
                      <Plus size={14} />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Supplier Selector */}
        <div className="md:col-span-4 flex flex-col">
          <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Supplier *</label>
          <div className="flex gap-1.5 items-center">
            <select
              value={formData.supplier_id || ''}
              onChange={(e) => setFormData({ ...formData, supplier_id: parseInt(e.target.value) || null })}
              className="input py-1.5 px-3 text-sm flex-grow font-bold text-white bg-dark-800 border-white/20 focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
              required
            >
              <option value="">Select a supplier...</option>
              {supplierOptions}
            </select>
            <button
              type="button"
              onClick={() => setShowSupplierForm(true)}
              className="btn-secondary py-2 px-2.5 shadow-sm flex items-center justify-center shrink-0 border-white/20 hover:bg-white/5"
              title="Create New Supplier"
            >
              <Plus size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Main Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-grow items-start">
        {/* Left Side: Purchase Items Grid */}
        <div className="lg:col-span-8 space-y-4">
          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="card p-3">
            <div className="flex justify-between items-center mb-2.5">
              <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-wider">Purchase Items</h3>
              <span className="text-xs text-dark-400 bg-white/5 px-2 py-0.5 rounded">
                {items.length} Items
              </span>
            </div>

            {items.length === 0 ? (
              <div className="text-center py-16">
                <ShoppingBag size={40} className="mx-auto text-slate-200 dark:text-dark-600 mb-3" />
                <p className="text-slate-400 dark:text-dark-400 text-xs">Add products to start the purchase</p>
              </div>
            ) : (
              <div className="overflow-x-auto border border-white/5 rounded-lg shadow-inner">
                <div className="overflow-y-auto max-h-[50vh] min-h-[38vh] custom-scrollbar">
                  <table className="table-fixed w-full text-xs text-left border-collapse">
                    <thead className="sticky top-0 bg-dark-800 z-10 shadow border-b border-white/10 text-slate-400">
                      <tr>
                        <th className="px-2.5 py-2.5 w-[22%] font-semibold uppercase tracking-wider text-xs">Product</th>
                        <th className="px-2 py-2.5 w-[12%] font-semibold uppercase tracking-wider text-xs">Batch</th>
                        <th className="px-2 py-2.5 w-[14%] font-semibold uppercase tracking-wider text-xs">Expiry</th>
                        <th className="px-2 py-2.5 w-[7%] font-semibold uppercase tracking-wider text-xs text-center">Qty</th>
                        <th className="px-2 py-2.5 w-[9%] font-semibold uppercase tracking-wider text-xs text-right">Net Rate</th>
                        <th className="px-2 py-2.5 w-[7%] font-semibold uppercase tracking-wider text-xs text-center">Margin %</th>
                        <th className="px-2 py-2.5 w-[8%] font-semibold uppercase tracking-wider text-xs text-right">Sale Rate</th>
                        <th className="px-2 py-2.5 w-[6%] font-semibold uppercase tracking-wider text-xs text-center">Disc%</th>
                        <th className="px-2 py-2.5 w-[5%] font-semibold uppercase tracking-wider text-xs text-center">GST%</th>
                        <th className="px-2.5 py-2.5 w-[11%] font-semibold uppercase tracking-wider text-xs text-right">Amount</th>
                        <th className="px-1.5 py-2.5 w-[4%] text-center"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 bg-dark-900/35">
                      {items.map((item, index) => {
                        const isBatchMissing = !item.batch_no || item.batch_no.trim() === '';
                        const isExpiryMissing = !item.expiry_date;
                        return (
                          <tr key={index} className="hover:bg-white/5 focus-within:bg-primary-500/5 transition-colors">
                            <td className="px-2.5 py-1 text-slate-100 font-medium">
                              <div className="truncate text-xs font-bold text-white" title={item.product_name}>{item.product_name}</div>
                              <div className="text-[10px] text-dark-400 select-none font-mono">{item.product_code || 'N/A'}</div>
                            </td>
                            <td className="px-1.5 py-1">
                              <input
                                type="text"
                                value={item.batch_no}
                                onChange={(e) => updateItem(index, 'batch_no', e.target.value)}
                                onFocus={(e) => e.target.select()}
                                className={`input px-1.5 py-0.5 text-xs w-full bg-white/5 border rounded text-white focus:ring-1 focus:ring-primary-500 font-mono ${
                                  isBatchMissing ? 'border-amber-500/50 bg-amber-500/5 placeholder-amber-400/60' : 'border-white/10'
                                }`}
                                placeholder="Batch *"
                              />
                            </td>
                            <td className="px-1.5 py-1">
                              <input
                                type="date"
                                value={item.expiry_date}
                                onChange={(e) => updateItem(index, 'expiry_date', e.target.value)}
                                className={`input px-1 py-0.5 text-xs w-full bg-white/5 border rounded text-white focus:ring-1 focus:ring-primary-500 ${
                                  isExpiryMissing ? 'border-amber-500/50 bg-amber-500/5' : 'border-white/10'
                                }`}
                              />
                            </td>
                            <td className="px-1 py-1">
                              <input
                                type="number"
                                min="1"
                                value={item.quantity}
                                onChange={(e) => updateItem(index, 'quantity', parseFloat(e.target.value) || 0)}
                                onFocus={(e) => e.target.select()}
                                className="input px-1 py-0.5 text-xs text-center w-full bg-white/5 border border-white/10 rounded text-white focus:ring-1 focus:ring-primary-500 select-all font-bold"
                              />
                            </td>
                            <td className="px-1 py-1">
                              <input
                                type="number"
                                step="0.01"
                                value={item.rate}
                                onChange={(e) => updateItem(index, 'rate', parseFloat(e.target.value) || 0)}
                                onFocus={(e) => e.target.select()}
                                className="input px-1.5 py-0.5 text-xs text-right w-full bg-white/5 border border-white/10 rounded text-white focus:ring-1 focus:ring-primary-500 select-all"
                              />
                            </td>
                            <td className="px-1 py-1">
                              <input
                                type="number"
                                step="0.01"
                                value={item.margin_percent !== undefined ? Number(item.margin_percent).toFixed(2) : '0.00'}
                                onChange={(e) => updateItem(index, 'margin_percent', parseFloat(e.target.value) || 0)}
                                onFocus={(e) => e.target.select()}
                                className="input px-1 py-0.5 text-xs text-center w-full bg-white/5 border border-white/10 rounded text-white focus:ring-1 focus:ring-primary-500 select-all"
                                placeholder="%"
                              />
                            </td>
                            <td className="px-1 py-1">
                              <input
                                type="number"
                                step="0.01"
                                value={item.sale_rate}
                                onChange={(e) => updateItem(index, 'sale_rate', parseFloat(e.target.value) || 0)}
                                onFocus={(e) => e.target.select()}
                                className="input px-1.5 py-0.5 text-xs text-right w-full bg-white/5 border border-white/10 rounded text-white focus:ring-1 focus:ring-primary-500 select-all"
                                placeholder="MRP"
                              />
                            </td>
                            <td className="px-1 py-1">
                              <input
                                type="number"
                                min="0"
                                max="100"
                                step="0.01"
                                value={item.discount}
                                onChange={(e) => updateItem(index, 'discount', parseFloat(e.target.value) || 0)}
                                onFocus={(e) => e.target.select()}
                                className="input px-1 py-0.5 text-xs text-center w-full bg-white/5 border border-white/10 rounded text-white focus:ring-1 focus:ring-primary-500 select-all"
                              />
                            </td>
                            <td className="px-1 py-1">
                              <input
                                type="number"
                                min="0"
                                max="100"
                                step="0.01"
                                value={item.tax_rate}
                                onChange={(e) => updateItem(index, 'tax_rate', parseFloat(e.target.value) || 0)}
                                onFocus={(e) => e.target.select()}
                                className="input px-1 py-0.5 text-xs text-center w-full bg-white/5 border border-white/10 rounded text-white focus:ring-1 focus:ring-primary-500 select-all"
                              />
                            </td>
                            <td className="px-2.5 py-1 font-black text-white text-right select-all">₹{item.amount.toFixed(2)}</td>
                            <td className="px-1 py-1 text-center">
                              <button
                                onClick={() => removeItem(index)}
                                className="p-1 rounded hover:bg-white/5 text-red-400 hover:text-red-300 transition-colors"
                                title="Remove Item"
                              >
                                <Trash2 size={13} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </motion.div>
        </div>

        {/* Right Side: Purchase Details Card */}
        <div className="lg:col-span-4 flex flex-col space-y-4 max-h-[62vh] overflow-y-auto custom-scrollbar pr-1">
          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card p-3 space-y-3">
            <h3 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider">Purchase Details</h3>
            
            {/* Invoice Number */}
            <div>
              <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Invoice No *</label>
              <input
                type="text"
                value={formData.invoice_no}
                readOnly
                disabled
                className="input py-1.5 px-3 text-xs w-full bg-dark-800/80 cursor-not-allowed font-mono font-bold text-white border-white/10 select-all"
                placeholder="INV-001"
              />
            </div>

            {/* Purchase Date */}
            <div>
              <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Purchase Date *</label>
              <input
                type="date"
                value={formData.purchase_date}
                onChange={(e) => setFormData({ ...formData, purchase_date: e.target.value })}
                required
                className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white focus:border-primary-500"
              />
            </div>

            {/* Selected Supplier Details Card / Empty State */}
            {selectedSupplier ? (
              <div className="p-3 rounded-lg bg-white/5 border border-white/10 space-y-1.5">
                <div className="text-[10px] font-bold text-dark-400 uppercase tracking-wider flex items-center gap-1.5">
                  <User size={12} className="text-primary-400" />
                  Supplier Details
                </div>
                <div className="text-xs font-bold text-white">{selectedSupplier.name}</div>
                {selectedSupplier.phone && (
                  <div className="text-[10px] text-dark-300">
                    <span className="text-dark-400">Phone:</span> {selectedSupplier.phone}
                  </div>
                )}
                {selectedSupplier.address && (
                  <div className="text-[10px] text-dark-300 line-clamp-2" title={selectedSupplier.address}>
                    <span className="text-dark-400">Address:</span> {selectedSupplier.address}
                  </div>
                )}
                {(selectedSupplier.gst_no || selectedSupplier.gstin) && (
                  <div className="text-[10px] text-dark-300 font-mono">
                    <span className="text-dark-400 font-sans">GSTIN:</span> {selectedSupplier.gst_no || selectedSupplier.gstin}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-white/[0.02] border border-dashed border-white/10 text-center">
                <p className="text-[11px] text-dark-400 italic">Select a supplier</p>
              </div>
            )}
          </motion.div>
        </div>
      </div>

      {/* Bottom Financials Summary Bar */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card p-3 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-white/10 mt-auto bg-dark-800/95 backdrop-blur-sm shadow-2xl sticky bottom-0 z-20">
        {/* Left Sub-totals & Discounts */}
        <div className="flex flex-wrap items-center gap-4 sm:gap-6 w-full sm:w-auto justify-between sm:justify-start">
          {/* Subtotal */}
          <div className="space-y-0.5">
            <span className="block text-[9px] font-bold text-dark-400 uppercase tracking-wider">Subtotal</span>
            <span className="text-xs font-black text-white">₹{totals.subtotal.toFixed(2)}</span>
          </div>

          <div className="w-px h-6 bg-white/10 hidden md:block"></div>

          {/* Discount */}
          <div className="space-y-0.5">
            <span className="block text-[9px] font-bold text-dark-400 uppercase tracking-wider">Discount</span>
            <span className="text-xs font-black text-red-400">-₹{totals.totalDiscount.toFixed(2)}</span>
          </div>

          <div className="w-px h-6 bg-white/10 hidden md:block"></div>

          {/* GST / Tax */}
          <div className="space-y-0.5">
            <span className="block text-[9px] font-bold text-dark-400 uppercase tracking-wider">GST / Tax</span>
            <div className="flex items-baseline gap-2">
              <span className="text-xs font-black text-primary-400">+₹{totals.totalTax.toFixed(2)}</span>
              <span className="text-[9px] text-dark-400 font-medium">
                (CGST: ₹{(totals.totalTax / 2).toFixed(2)} | SGST: ₹{(totals.totalTax / 2).toFixed(2)})
              </span>
            </div>
          </div>
        </div>

        {/* Right Grand Total */}
        <div className="flex items-center gap-3 border-t sm:border-t-0 border-white/5 pt-2 sm:pt-0 w-full sm:w-auto justify-between sm:justify-end">
          <div className="text-right sm:text-left">
            <span className="block text-[10px] font-bold text-dark-300 uppercase tracking-wider">Net Amount</span>
            <div className="bg-blue-600/10 border border-blue-500/30 rounded-md px-4 py-1.5 mt-0.5">
              <span className="text-xl sm:text-2xl font-black text-blue-400">₹{totals.netAmount.toFixed(2)}</span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Inline Supplier Form Modal */}
      <InlinePartyForm
        isOpen={showSupplierForm}
        onClose={() => setShowSupplierForm(false)}
        type="supplier"
        onSuccess={(newSupplier) => {
          loadSuppliers();
          setFormData({ ...formData, supplier_id: newSupplier.id });
        }}
      />

      {/* Batch Selector Modal */}
      {showBatchSelector && selectedProduct && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-dark-800 rounded-lg shadow-2xl max-w-3xl w-full max-h-[80vh] overflow-hidden border border-slate-200 dark:border-white/10"
          >
            <div className="p-6 border-b border-slate-100 dark:border-white/10">
              <h3 className="text-xl font-black text-slate-900 dark:text-white mb-1">Select Batch</h3>
              <p className="text-slate-500 dark:text-dark-400 font-medium">
                {selectedProduct.name} <span className="text-slate-400 dark:text-dark-500 font-mono text-xs">({selectedProduct.code})</span>
              </p>
            </div>
            
            <div className="p-6 overflow-y-auto max-h-[calc(80vh-200px)] custom-scrollbar">
              {productBatches.length > 0 ? (
                <div className="space-y-3">
                  <p className="text-xs font-bold text-slate-400 dark:text-dark-400 mb-4 uppercase tracking-widest">Select an existing batch or create a new one:</p>
                  {productBatches.map((batch, index) => (
                    <button
                      key={index}
                      onClick={() => addItemWithBatch(selectedProduct, batch)}
                      className="w-full p-4 bg-slate-50 dark:bg-dark-700 hover:bg-white dark:hover:bg-dark-600 rounded-md border border-slate-200 dark:border-white/5 hover:border-blue-500/50 transition-colors text-left group"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <span className="text-slate-900 dark:text-white font-bold">Batch: {batch.batch_no}</span>
                            <span className="px-2.5 py-1 bg-primary-500/10 dark:bg-primary-500/20 text-primary-600 dark:text-primary-400 text-[10px] font-black uppercase rounded-full">
                              In Stock: {batch.quantity}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 dark:text-dark-400 font-medium">
                            Expiry: {new Date(batch.expiry_date).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })}
                          </div>
                        </div>
                        <div className="text-primary-400 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Plus size={20} />
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-dark-400 mb-2">No existing batches found for this product</p>
                  <p className="text-sm text-dark-500">Click "Create New Batch" to add a new batch</p>
                </div>
              )}
            </div>

            <div className="p-6 border-t border-slate-100 dark:border-white/10 flex gap-4 bg-slate-50/50 dark:bg-transparent">
              <button
                onClick={() => addItemWithBatch(selectedProduct, null)}
                className="btn-primary flex-1 flex items-center justify-center gap-2"
              >
                <Plus size={18} />
                Create New Batch
              </button>
              <button
                onClick={() => {
                  setShowBatchSelector(false);
                  setSelectedProduct(null);
                  setProductBatches([]);
                }}
                className="btn-secondary"
              >
                Cancel
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
