import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Save, X, Plus, Trash2, Search, User } from 'lucide-react';
import InlinePartyForm from '../components/InlinePartyForm';

export default function PurchaseForm() {
  const navigate = useNavigate();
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

  useEffect(() => {
    loadProducts();
    loadSuppliers();
    generateInvoiceNumber();
  }, []);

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

  const addItem = (product) => {
    setItems([...items, {
      product_id: product.id,
      product_name: product.name,
      batch_no: '',
      expiry_date: '',
      quantity: 1,
      rate: product.purchase_rate || 0,
      discount: 0,
      tax_rate: product.gst_rate || 0,
      amount: product.purchase_rate || 0
    }]);
    setSearchTerm('');
    setSearchResults([]);
  };

  const updateItem = (index, field, value) => {
    const newItems = [...items];
    newItems[index][field] = value;
    
    const item = newItems[index];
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

      await window.electronAPI.purchases.create(purchaseData);
      alert('Purchase saved successfully!');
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
          <h1 className="text-3xl font-bold text-gradient mb-2">New Purchase Order</h1>
          <p className="text-dark-400">Create new purchase order</p>
        </div>
        <div className="flex gap-3">
          <button onClick={() => navigate('/purchases')} className="btn-secondary flex items-center gap-2">
            <X size={20} />
            Cancel
          </button>
          <button onClick={handleSubmit} disabled={loading || items.length === 0} className="btn-primary flex items-center gap-2">
            <Save size={20} />
            {loading ? 'Saving...' : 'Save Purchase'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Product Search */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card relative z-20">
            <h3 className="text-lg font-semibold text-white mb-4">Add Products</h3>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-dark-400" size={20} />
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
                <div className="absolute z-50 w-full mt-2 bg-white dark:bg-dark-800 border border-gray-200 dark:border-white/10 rounded-lg shadow-2xl max-h-60 overflow-y-auto custom-scrollbar">
                  {searchResults.map((product) => (
                    <button
                      key={product.id}
                      onClick={() => addItem(product)}
                      className="w-full px-4 py-3 text-left hover:bg-white/5 transition-colors border-b border-white/5 last:border-0"
                    >
                      <div className="font-medium text-white">{product.name}</div>
                      <div className="text-sm text-dark-400">Code: {product.code}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>

          {/* Items */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card">
            <h3 className="text-lg font-semibold text-white mb-4">Purchase Items</h3>
            {items.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-dark-400">No items added. Search and add products above.</p>
              </div>
            ) : (
              <div className="overflow-x-auto custom-scrollbar">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Batch</th>
                      <th>Expiry</th>
                      <th>Qty</th>
                      <th>Rate</th>
                      <th>Amount</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, index) => (
                      <tr key={index}>
                        <td>{item.product_name}</td>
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
                        <td className="font-semibold">₹{item.amount.toFixed(2)}</td>
                        <td>
                          <button
                            onClick={() => removeItem(index)}
                            className="p-2 rounded-lg hover:bg-white/5 text-red-400 hover:text-red-300 transition-colors"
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
            <h3 className="text-lg font-semibold text-white mb-4">Purchase Details</h3>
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
                <label className="block text-sm font-medium text-dark-200 mb-2">Invoice No *</label>
                <input
                  type="text"
                  value={formData.invoice_no}
                  readOnly
                  disabled
                  className="input w-full bg-dark-700 cursor-not-allowed"
                  placeholder="INV-001"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-dark-200 mb-2">Purchase Date *</label>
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
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card">
            <h3 className="text-lg font-semibold text-white mb-4">Summary</h3>
            <div className="space-y-3">
              <div className="flex justify-between text-dark-300">
                <span>Subtotal:</span>
                <span>₹{totals.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-dark-300">
                <span>Discount:</span>
                <span>-₹{totals.totalDiscount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-dark-300">
                <span>Tax (GST):</span>
                <span>₹{totals.totalTax.toFixed(2)}</span>
              </div>
              <div className="border-t border-white/10 pt-3 flex justify-between text-xl font-bold text-white">
                <span>Net Amount:</span>
                <span className="text-primary-400">₹{totals.netAmount.toFixed(2)}</span>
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
    </div>
  );
}
