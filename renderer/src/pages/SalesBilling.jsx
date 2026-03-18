import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShoppingCart, Plus, Trash2, Search, Save, X, User, Printer, CreditCard, Banknote, Landmark } from 'lucide-react';
import InlinePartyForm from '../components/InlinePartyForm';

export default function SalesBilling() {
  const navigate = useNavigate();
  const [customers, setCustomers] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [cart, setCart] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [paymentMode, setPaymentMode] = useState('CASH');
  const [paymentType, setPaymentType] = useState('CREDIT');
  const [discount, setDiscount] = useState(0);
  const [referredBy, setReferredBy] = useState('');
  const [referralShare, setReferralShare] = useState(0);
  const [loading, setLoading] = useState(false);
  const [showCustomerForm, setShowCustomerForm] = useState(false);
  const searchTimeoutRef = useRef(null);

  useEffect(() => {
    loadCustomers();
  }, []);

  const loadCustomers = async () => {
    try {
      const data = await window.electronAPI.customers.getAll();
      setCustomers(data || []);
    } catch (error) {
      console.error('Failed to load customers:', error);
    }
  };

  const searchProducts = async (query) => {
    if (!query) {
      setSearchResults([]);
      return;
    }
    try {
        const results = await window.electronAPI.products.getWithInventory({ search: query });
        setSearchResults(results.slice(0, 10));
    } catch (error) {
        console.error('Search failed:', error);
    }
  };

  const handleSearchInput = (value) => {
    setSearchTerm(value);
    
    // Clear existing timeout
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    
    // Set new timeout for debounced search
    searchTimeoutRef.current = setTimeout(() => {
      searchProducts(value);
    }, 300);
  };

  const addToCart = (product, selectedBatch = null) => {
    // Check if product has inventory
    if (!product.batches || product.batches.length === 0) {
      alert('This product has no inventory available!');
      return;
    }

    // If no batch selected and multiple batches exist, use the first one with stock
    let batch = selectedBatch;
    if (!batch) {
      batch = product.batches.find(b => b.quantity > 0);
      if (!batch) {
        alert('No stock available for this product!');
        return;
      }
    }

    const existing = cart.find(item => 
      item.product_id === product.id && item.batch_no === batch.batch_no
    );
    
    if (existing) {
      // Check if we can add more
      if (existing.quantity >= batch.quantity) {
        alert(`Cannot add more! Only ${batch.quantity} units available in batch ${batch.batch_no}`);
        return;
      }
      setCart(cart.map(item =>
        item.product_id === product.id && item.batch_no === batch.batch_no
          ? { ...item, quantity: item.quantity + 1 }
          : item
      ));
    } else {
      const purchaseRate = product.purchase_rate || 0;
      const saleRate = product.sale_rate || 0;
      const marginPercent = purchaseRate > 0 ? ((saleRate - purchaseRate) / purchaseRate) * 100 : 0;
      
      setCart([...cart, {
        product_id: product.id,
        product_name: product.name,
        product_code: product.code,
        batch_no: batch.batch_no,
        expiry_date: batch.expiry_date,
        available_quantity: batch.quantity,
        quantity: 1,
        purchase_rate: purchaseRate,
        rate: saleRate,
        margin_percent: marginPercent,
        discount: 0,
        tax_rate: product.gst_rate || 0,
        amount: saleRate
      }]);
    }
    setSearchTerm('');
    setSearchResults([]);
  };

  const updateCartItem = (index, field, value) => {
    const newCart = [...cart];
    const item = newCart[index];
    
    // Validate quantity against available stock
    if (field === 'quantity') {
      const newQuantity = parseFloat(value) || 0;
      if (newQuantity > item.available_quantity) {
        alert(`Cannot exceed available stock! Only ${item.available_quantity} units available in batch ${item.batch_no}`);
        return;
      }
      item[field] = newQuantity;
    } else {
      item[field] = parseFloat(value) || 0;
    }
    
    // Handle margin % and rate calculations
    if (field === 'margin_percent') {
      // When margin changes, update sale rate
      item.rate = item.purchase_rate * (1 + value / 100);
    } else if (field === 'rate') {
      // When sale rate changes, update margin %
      item.margin_percent = item.purchase_rate > 0 ? ((value - item.purchase_rate) / item.purchase_rate) * 100 : 0;
    }
    
    // Recalculate amount
    const subtotal = item.quantity * item.rate;
    const discountAmount = (subtotal * item.discount) / 100;
    const taxableAmount = subtotal - discountAmount;
    const taxAmount = (taxableAmount * item.tax_rate) / 100;
    item.amount = taxableAmount + taxAmount;
    
    setCart(newCart);
  };

  const removeFromCart = (index) => {
    setCart(cart.filter((_, i) => i !== index));
  };

  const calculateTotals = () => {
    const subtotal = cart.reduce((sum, item) => sum + (item.quantity * item.rate), 0);
    const totalDiscount = cart.reduce((sum, item) => {
      const itemSubtotal = item.quantity * item.rate;
      return sum + ((itemSubtotal * item.discount) / 100);
    }, 0) + ((subtotal * discount) / 100);
    
    const taxableAmount = subtotal - totalDiscount;
    const totalTax = cart.reduce((sum, item) => {
      const itemSubtotal = item.quantity * item.rate;
      const itemDiscount = (itemSubtotal * item.discount) / 100;
      const itemTaxable = itemSubtotal - itemDiscount;
      return sum + ((itemTaxable * item.tax_rate) / 100);
    }, 0);
    
    const netAmount = taxableAmount + totalTax;
    
    return { subtotal, totalDiscount, totalTax, netAmount };
  };

  const handleSave = async (shouldPrint = false) => {
    if (cart.length === 0) {
      alert('Please add items to cart');
      return;
    }

    // Validate all quantities are at least 1
    const invalidItems = cart.filter(item => !item.quantity || item.quantity < 1);
    if (invalidItems.length > 0) {
      alert('Please ensure all items have a quantity of at least 1');
      return;
    }

    // Require customer selection for all sales
    if (!selectedCustomer) {
      alert('Please select a customer');
      setLoading(false);
      return;
    }

    try {
      const totals = calculateTotals();
      const saleData = {
        customer_id: selectedCustomer?.id || null,
        sale_date: new Date().toISOString().split('T')[0],
        total_amount: totals.subtotal,
        discount: totals.totalDiscount,
        tax_amount: totals.totalTax,
        net_amount: totals.netAmount,
        payment_mode: paymentMode,
        payment_status: paymentType === 'CASH' ? 'PAID' : 'PENDING',
        payment_type: paymentType,
        delivery_status: 'DELIVERED',
        referred_by: referredBy || null,
        referral_share: referralShare || 0,
        items: cart
      };

      const result = await window.electronAPI.sales.create(saleData);
      
      if (shouldPrint && result?.id) {
          try {
              await window.electronAPI.sales.generateInvoice(result.id);
          } catch (printError) {
              console.error('Printing failed:', printError);
              alert('Sale saved, but printing failed.');
          }
      } else {
        alert('Sale saved successfully!');
      }
      
      // Reset form
      setCart([]);
      setSelectedCustomer(null);
      setDiscount(0);
      setPaymentType('CASH');
      navigate('/sales');
    } catch (error) {
      console.error('Failed to save sale:', error);
      alert('Failed to save sale');
    } finally {
      setLoading(false);
    }
  };

  const totals = calculateTotals();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gradient mb-1 sm:mb-2">Sales Billing</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-dark-400">Create new sale invoice</p>
        </div>
        <div className="flex flex-wrap gap-2 sm:gap-3">
          <button onClick={() => navigate('/sales')} className="btn-secondary flex-1 sm:flex-none flex items-center justify-center gap-2 py-2 px-4 shadow-sm">
            <X size={18} />
            <span className="text-sm">Cancel</span>
          </button>
          <button onClick={() => handleSave(true)} disabled={loading || cart.length === 0} className="btn-secondary flex-1 sm:flex-none flex items-center justify-center gap-2 bg-purple-600/10 text-purple-400 hover:bg-purple-600/20 border-purple-500/20 py-2 px-4 shadow-sm">
            <Printer size={18} />
            <span className="text-sm">{loading ? '...' : 'Save & Print'}</span>
          </button>
          <button onClick={() => handleSave(false)} disabled={loading || cart.length === 0} className="btn-primary flex-1 sm:flex-none flex items-center justify-center gap-2 py-2 px-4">
            <Save size={18} />
            <span className="text-sm">{loading ? '...' : 'Save Only'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Product Search & Cart */}
        <div className="lg:col-span-2 space-y-6">
          {/* Product Search */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card relative z-20">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4">Add Products</h3>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 dark:text-dark-400" size={20} />
              <input
                type="text"
                placeholder="Search products by name or code..."
                value={searchTerm}
                onChange={(e) => handleSearchInput(e.target.value)}
                className="input pl-10 w-full"
              />
              {searchResults.length > 0 && (
                <div className="absolute z-50 w-full mt-2 bg-white dark:bg-dark-800 border border-gray-200 dark:border-white/10 rounded-lg shadow-2xl max-h-60 overflow-y-auto custom-scrollbar">
                  {searchResults.map((product) => (
                    <div
                      key={product.id}
                      className="w-full px-4 py-3 border-b border-slate-100 dark:border-white/5 last:border-0 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
                    >
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <div className="font-bold text-slate-800 dark:text-white">{product.name}</div>
                          <div className="text-sm text-slate-500 dark:text-dark-400">
                            Code: {product.code} | Rate: ₹{product.sale_rate}
                          </div>
                        </div>
                        <div className={`text-sm font-semibold ${product.total_stock > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                          Total Stock: {product.total_stock || 0}
                        </div>
                      </div>
                      
                      {product.batches && product.batches.length > 0 ? (
                        <div className="grid grid-cols-1 gap-1">
                          {product.batches.map((batch, bidx) => (
                            <button
                              key={bidx}
                              onClick={() => addToCart(product, batch)}
                              className="flex items-center justify-between px-3 py-2 text-xs bg-slate-50 dark:bg-dark-700/50 hover:bg-primary-50 dark:hover:bg-primary-600/30 border border-slate-200 dark:border-white/5 rounded-lg transition-all group"
                            >
                              <div className="flex gap-4">
                                <span className="text-slate-500 dark:text-dark-300 font-medium">Batch: <span className="text-slate-900 dark:text-white font-bold">{batch.batch_no}</span></span>
                                <span className="text-slate-500 dark:text-dark-300 font-medium">Exp: <span className="text-slate-900 dark:text-white font-bold">{batch.expiry_date || 'N/A'}</span></span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-emerald-400">{batch.quantity} units</span>
                                <div className="p-1 rounded bg-primary-500/10 text-primary-400 group-hover:bg-primary-500 group-hover:text-white transition-colors">
                                  <Plus size={12} />
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="text-xs text-red-400 italic px-3 py-1">No active stock available</div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>

          {/* Cart */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4">Cart Items</h3>
            {cart.length === 0 ? (
              <div className="text-center py-12">
                <ShoppingCart size={48} className="mx-auto text-slate-200 dark:text-dark-600 mb-4" />
                <p className="text-slate-400 dark:text-dark-400">No items in cart. Search and add products above.</p>
              </div>
            ) : (
              <div className="overflow-x-auto custom-scrollbar">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Batch</th>
                      <th>Qty</th>
                      <th>Rate</th>
                      <th>Margin %</th>
                      <th>Disc%</th>
                      <th>Tax%</th>
                      <th>Amount</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {cart.map((item, index) => (
                      <tr key={index}>
                        <td>
                          <div className="font-medium">{item.product_name}</div>
                          <div className="text-xs text-dark-400">{item.product_code}</div>
                        </td>
                        <td>
                          <div className="text-sm">{item.batch_no}</div>
                          <div className="text-xs text-dark-400">
                            Avail: {item.available_quantity}
                          </div>
                        </td>
                        <td>
                          <input
                            type="number"
                            min="1"
                            max={item.available_quantity}
                            value={item.quantity}
                            onChange={(e) => updateCartItem(index, 'quantity', e.target.value)}
                            className={`input w-20 ${item.quantity > item.available_quantity ? 'border-red-500' : ''}`}
                          />
                          {item.quantity > item.available_quantity && (
                            <div className="text-xs text-red-400 mt-1">Exceeds stock!</div>
                          )}
                        </td>
                        <td>
                          <input
                            type="number"
                            step="0.01"
                            value={item.rate}
                            onChange={(e) => updateCartItem(index, 'rate', e.target.value)}
                            className="input w-24"
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            step="0.01"
                            value={item.margin_percent?.toFixed(2) || '0.00'}
                            onChange={(e) => updateCartItem(index, 'margin_percent', e.target.value)}
                            className="input w-20"
                            placeholder="%"
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={item.discount}
                            onChange={(e) => updateCartItem(index, 'discount', e.target.value)}
                            className="input w-16"
                          />
                        </td>
                        <td>{item.tax_rate}%</td>
                        <td className="font-semibold">₹{item.amount.toFixed(2)}</td>
                        <td>
                          <button
                            onClick={() => removeFromCart(index)}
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

        {/* Right: Customer & Summary */}
        <div className="space-y-6">
          {/* Customer Selection */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="card">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4">Customer</h3>
            <select
              value={selectedCustomer?.id || ''}
              onChange={(e) => {
                const customer = customers.find(c => c.id === parseInt(e.target.value));
                setSelectedCustomer(customer);
              }}
              className="input w-full mb-3"
            >
              <option value="">Select a customer...</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name} - {customer.phone}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowCustomerForm(true)}
              className="btn-secondary w-full flex items-center justify-center gap-2"
            >
              <Plus size={18} />
              Create New Customer
            </button>
          </motion.div>

          {/* Payment Type Selection */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="card">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4">Payment Type</h3>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPaymentType('CASH')}
                className={`p-4 rounded-lg border-2 transition-all ${
                  paymentType === 'CASH'
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400'
                    : 'border-white/10 text-dark-300 hover:border-white/20'
                }`}
              >
                <Banknote className="mx-auto mb-2" size={24} />
                <span className="text-sm font-medium">Cash</span>
                <p className="text-xs opacity-70 mt-1">Immediate payment</p>
              </button>
              <button
                type="button"
                onClick={() => setPaymentType('CREDIT')}
                className={`p-4 rounded-lg border-2 transition-all ${
                  paymentType === 'CREDIT'
                    ? 'border-amber-500 bg-amber-500/10 text-amber-400'
                    : 'border-white/10 text-dark-300 hover:border-white/20'
                }`}
              >
                <CreditCard className="mx-auto mb-2" size={24} />
                <span className="text-sm font-medium">Credit</span>
                <p className="text-xs opacity-70 mt-1">Pay later</p>
              </button>
            </div>
          </motion.div>

          {/* Referral Details */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.28 }} className="card">
            <h3 className="text-lg font-semibold text-white mb-4">Referral Details (Internal Only)</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-dark-200 mb-2">Referred By</label>
                <input
                  type="text"
                  placeholder="Enter name..."
                  value={referredBy}
                  onChange={(e) => setReferredBy(e.target.value)}
                  className="input w-full"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-dark-200 mb-2">Referral Share (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  placeholder="0.00"
                  value={referralShare}
                  onChange={(e) => setReferralShare(parseFloat(e.target.value) || 0)}
                  className="input w-full"
                />
              </div>
              <p className="text-[10px] text-dark-500 italic">* These details will not appear on the customer's invoice.</p>
            </div>
          </motion.div>

          {/* Bill Summary */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="card shadow-2xl">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4">Bill Summary</h3>
            <div className="space-y-3">
              <div className="flex justify-between text-slate-500 dark:text-dark-300">
                <span>Subtotal:</span>
                <span className="font-semibold">₹{totals.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-500 dark:text-dark-300">
                <span>Item Discounts:</span>
                <span className="font-semibold">-₹{cart.reduce((sum, item) => {
                  const itemSubtotal = item.quantity * item.rate;
                  return sum + ((itemSubtotal * item.discount) / 100);
                }, 0).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-500 dark:text-dark-300">
                <span>Additional Discount:</span>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={discount}
                    onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
                    className="input w-16 text-right font-bold py-1"
                  />
                  <span>%</span>
                </div>
              </div>
              <div className="flex justify-between text-slate-500 dark:text-dark-300">
                <span>Total Discount:</span>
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

            <div className="mt-6">
              <label className="block text-sm font-bold text-slate-600 dark:text-dark-200 mb-2 uppercase tracking-wider text-[10px]">Payment Mode</label>
              <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)} className="input w-full">
                <option value="CASH">Cash</option>
                <option value="CARD">Card</option>
                <option value="UPI">UPI</option>
                <option value="CHEQUE">Cheque</option>
                <option value="CREDIT">Credit</option>
              </select>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Inline Customer Form Modal */}
      <InlinePartyForm
        isOpen={showCustomerForm}
        onClose={() => setShowCustomerForm(false)}
        type="customer"
        onSuccess={(newCustomer) => {
          loadCustomers();
          setSelectedCustomer(newCustomer);
        }}
      />
    </div>
  );
}
