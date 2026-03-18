import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Save, X, Plus, Trash2, Search, User } from 'lucide-react';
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
              batch_no: item.batch_no,
              expiry_date: item.expiry_date,
              quantity: item.quantity,
              rate: item.rate,
              margin_percent: item.margin_percent || 0,
              sale_rate: item.sale_rate || 0,
              discount: item.discount,
              tax_rate: item.tax_rate,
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
      // Get all purchases to find the latest invoice number
      const purchases = await window.electronAPI.purchases.getAll();
      
      if (purchases && purchases.length > 0) {
        // Find the highest invoice number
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
        // First purchase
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
      p.code.toLowerCase().includes(query.toLowerCase())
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
      // If error, proceed with empty batch
      addItemWithBatch(product, null);
    }
  };

  const addItemWithBatch = async (product, batch = null) => {
    let finalBatchNo = batch?.batch_no || '';
    let finalExpiry = batch?.expiry_date || '';

    // If creating a new batch, try to get the next sequential batch number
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
      product_code: product.code,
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

    // Recalculate Margin mapping
    if (field === 'margin_percent') {
        item.sale_rate = item.rate * (1 + value / 100);
    } else if (field === 'sale_rate') {
        item.margin_percent = item.rate > 0 ? ((value - item.rate) / item.rate) * 100 : 0;
    } else if (field === 'rate') {
        // If purchase rate changes, we usually keep the margin and update sale rate
        item.sale_rate = value * (1 + item.margin_percent / 100);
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Validate form data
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

    // Validate items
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

      if (id) {
        await window.electronAPI.purchases.update(id, purchaseData);
        alert('Purchase updated successfully!');
      } else {
        await window.electronAPI.purchases.create(purchaseData);
        alert('Purchase saved successfully!');
      }
      navigate('/purchases');
    } catch (error) {
      console.error('Failed to save purchase:', error);
      // Show the specific error message from main process
      const errorMessage = error.message ? 
          (error.message.includes('Error:') ? error.message.split('Error:')[1].trim() : error.message) 
          : 'Failed to save purchase';
      alert(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const totals = calculateTotals();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gradient mb-2">{id ? 'Edit Purchase Order' : 'New Purchase Order'}</h1>
          <p className="text-slate-500 dark:text-dark-400">{id ? 'Update purchase details' : 'Create new purchase order'}</p>
        </div>
        <div className="flex gap-3">
          <button onClick={() => navigate('/purchases')} className="btn-secondary flex items-center gap-2">
            <X size={20} />
            Cancel
          </button>
          <button onClick={handleSubmit} disabled={loading || items.length === 0} className="btn-primary flex items-center gap-2">
            <Save size={20} />
            {loading ? 'Saving...' : (id ? 'Update Purchase' : 'Save Purchase')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Product Search */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card relative z-20">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4">Add Products</h3>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 dark:text-dark-400" size={20} />
              <input
                type="text"
                placeholder="Search products..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  searchProducts(e.target.value);
                }}
                className="input pl-10 w-full"
              />
              {searchResults.length > 0 && (
                <div className="absolute z-50 w-full mt-2 bg-white dark:bg-dark-800 border border-slate-200 dark:border-white/10 rounded-xl shadow-2xl max-h-68 overflow-y-auto custom-scrollbar">
                  {searchResults.map((product) => (
                    <button
                      key={product.id}
                      onClick={() => handleProductClick(product)}
                      className="w-full px-5 py-4 text-left hover:bg-slate-50 dark:hover:bg-white/5 transition-all border-b border-slate-100 dark:border-white/5 last:border-0 group"
                    >
                      <div className="font-bold text-slate-800 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400">{product.name}</div>
                      <div className="text-xs text-slate-400 dark:text-dark-400 font-medium">Code: {product.code}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>

          {/* Items */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4">Purchase Items</h3>
            {items.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-dark-400">No items added. Search and add products above.</p>
              </div>
            ) : (
              <div className="overflow-x-auto custom-scrollbar">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Product</th>
                      <th>Batch</th>
                      <th>Expiry</th>
                      <th>Qty</th>
                      <th>Net Rate</th>
                      <th>Margin %</th>
                      <th>Sale Rate</th>
                      <th>Disc %</th>
                      <th>Tax %</th>
                      <th>Amount</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, index) => (
                      <tr key={index} className="hover:bg-slate-50/50 dark:hover:bg-white/5 transition-colors">
                        <td className="text-slate-400 dark:text-dark-400 text-xs font-mono">{item.product_code || 'N/A'}</td>
                        <td className="font-bold text-slate-800 dark:text-white">{item.product_name}</td>
                        <td>
                          <input
                            type="text"
                            value={item.batch_no}
                            onChange={(e) => updateItem(index, 'batch_no', e.target.value)}
                            className="input w-24"
                            placeholder="Batch"
                          />
                        </td>
                        <td>
                          <input
                            type="date"
                            value={item.expiry_date}
                            onChange={(e) => updateItem(index, 'expiry_date', e.target.value)}
                            className="input w-36"
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) => updateItem(index, 'quantity', parseFloat(e.target.value) || 0)}
                            className="input w-20"
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            step="0.01"
                            value={item.rate}
                            onChange={(e) => updateItem(index, 'rate', parseFloat(e.target.value) || 0)}
                            className="input w-24"
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            step="0.01"
                            value={item.margin_percent?.toFixed(2)}
                            onChange={(e) => updateItem(index, 'margin_percent', parseFloat(e.target.value) || 0)}
                            className="input w-20"
                            placeholder="%"
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            step="0.01"
                            value={item.sale_rate}
                            onChange={(e) => updateItem(index, 'sale_rate', parseFloat(e.target.value) || 0)}
                            className="input w-24"
                            placeholder="MRP"
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            value={item.discount}
                            onChange={(e) => updateItem(index, 'discount', parseFloat(e.target.value) || 0)}
                            className="input w-20"
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            value={item.tax_rate}
                            onChange={(e) => updateItem(index, 'tax_rate', parseFloat(e.target.value) || 0)}
                            className="input w-20"
                          />
                        </td>
                        <td className="font-black text-primary-600 dark:text-primary-400">₹{item.amount.toFixed(2)}</td>
                        <td>
                          <button
                            onClick={() => removeItem(index)}
                            className="p-2 rounded-lg hover:bg-red-500/10 dark:hover:bg-white/5 text-red-600 dark:text-red-400 transition-colors"
                          >
                            <Trash2 size={18} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </motion.div>
        </div>

        <div className="space-y-6">
          {/* Purchase Details */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4">Purchase Details</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-dark-200 mb-2">Supplier *</label>
                <select
                  value={formData.supplier_id || ''}
                  onChange={(e) => setFormData({ ...formData, supplier_id: parseInt(e.target.value) || null })}
                  className="input w-full mb-3"
                  required
                >
                  <option value="">Select Supplier</option>
                  {suppliers.map((supplier) => (
                    <option key={supplier.id} value={supplier.id}>
                      {supplier.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowSupplierForm(true)}
                  className="btn-secondary w-full flex items-center justify-center gap-2"
                >
                  <Plus size={18} />
                  Create New Supplier
                </button>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-600 dark:text-dark-200 mb-2 uppercase tracking-wide text-[10px]">Invoice No *</label>
                <input
                  type="text"
                  value={formData.invoice_no}
                  readOnly
                  disabled
                  className="input w-full bg-slate-50 dark:bg-dark-700 cursor-not-allowed font-bold"
                  placeholder="INV-001"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-600 dark:text-dark-200 mb-2 uppercase tracking-wide text-[10px]">Purchase Date *</label>
                <input
                  type="date"
                  value={formData.purchase_date}
                  onChange={(e) => setFormData({ ...formData, purchase_date: e.target.value })}
                  required
                  className="input w-full"
                />
              </div>
            </div>
          </motion.div>

          {/* Summary */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card shadow-2xl">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4">Summary</h3>
            <div className="space-y-3">
              <div className="flex justify-between text-slate-500 dark:text-dark-300">
                <span>Subtotal:</span>
                <span className="font-semibold">₹{totals.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-500 dark:text-dark-300">
                <span>Discount:</span>
                <span className="font-semibold">-₹{totals.totalDiscount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-500 dark:text-dark-300 border-b border-slate-100 dark:border-white/5 pb-3">
                <span>Tax (GST):</span>
                <span className="font-semibold text-primary-500">₹{totals.totalTax.toFixed(2)}</span>
              </div>
              <div className="pt-3 flex justify-between text-2xl font-black text-slate-900 dark:text-white">
                <span>Net Amount:</span>
                <span className="text-primary-600 dark:text-primary-400">₹{totals.netAmount.toFixed(2)}</span>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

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
            className="bg-white dark:bg-dark-800 rounded-2xl shadow-2xl max-w-3xl w-full max-h-[80vh] overflow-hidden border border-slate-200 dark:border-white/10"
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
                      className="w-full p-5 bg-slate-50 dark:bg-dark-700 hover:bg-white dark:hover:bg-dark-600 rounded-xl border border-slate-100 dark:border-white/5 hover:border-primary-500/50 hover:shadow-lg transition-all text-left group"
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
