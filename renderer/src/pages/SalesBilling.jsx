import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShoppingCart, Plus, Trash2, Search, Save, X, User, Printer, CreditCard, Banknote, Landmark } from 'lucide-react';
import InlinePartyForm from '../components/InlinePartyForm';

export default function SalesBilling() {
  const navigate = useNavigate();
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [cart, setCart] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [paymentMode, setPaymentMode] = useState('CASH');
  const [paymentType, setPaymentType] = useState('CREDIT');
  const [discount, setDiscount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [showCustomerForm, setShowCustomerForm] = useState(false);

  useEffect(() => {
    loadCustomers();
    loadProducts();
  }, []);

  const loadCustomers = async () => {
    try {
      const data = await window.electronAPI.customers.getAll();
      setCustomers(data || []);
    } catch (error) {
      console.error('Failed to load customers:', error);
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

  const searchProducts = async (query) => {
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

  const addToCart = (product) => {
    const existing = cart.find(item => item.product_id === product.id);
    if (existing) {
      setCart(cart.map(item =>
        item.product_id === product.id
          ? { ...item, quantity: item.quantity + 1 }
          : item
      ));
    } else {
      setCart([...cart, {
        product_id: product.id,
        product_name: product.name,
        product_code: product.code,
        batch_no: 'BATCH001',
        quantity: 1,
        rate: product.sale_rate || 0,
        discount: 0,
        tax_rate: product.gst_rate || 0,
        amount: product.sale_rate || 0
      }]);
    }
    setSearchTerm('');
    setSearchResults([]);
  };

  const updateCartItem = (index, field, value) => {
    const newCart = [...cart];
    newCart[index][field] = parseFloat(value) || 0;
    
    // Recalculate amount
    const item = newCart[index];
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

    if (paymentType === 'CREDIT' && !selectedCustomer) {
      alert('Please select a customer for Credit sale');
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gradient mb-2">Sales Billing</h1>
          <p className="text-dark-400">Create new sale invoice</p>
        </div>
        <div className="flex gap-3">
          <button onClick={() => navigate('/sales')} className="btn-secondary flex items-center gap-2">
            <X size={20} />
            Cancel
          </button>
          <button onClick={() => handleSave(true)} disabled={loading || cart.length === 0} className="btn-secondary flex items-center gap-2 bg-purple-600/10 text-purple-400 hover:bg-purple-600/20 border-purple-500/20">
            <Printer size={20} />
            {loading ? 'Processing...' : 'Save & Print'}
          </button>
          <button onClick={() => handleSave(false)} disabled={loading || cart.length === 0} className="btn-primary flex items-center gap-2">
            <Save size={20} />
            {loading ? 'Saving...' : 'Save Only'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Product Search & Cart */}
        <div className="lg:col-span-2 space-y-6">
          {/* Product Search */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card relative z-20">
            <h3 className="text-lg font-semibold text-white mb-4">Add Products</h3>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-dark-400" size={20} />
              <input
                type="text"
                placeholder="Search products by name or code..."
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
                      onClick={() => addToCart(product)}
                      className="w-full px-4 py-3 text-left hover:bg-white/5 transition-colors border-b border-white/5 last:border-0"
                    >
                      <div className="font-medium text-white">{product.name}</div>
                      <div className="text-sm text-dark-400">Code: {product.code} | Rate: ₹{product.sale_rate}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>

          {/* Cart */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card">
            <h3 className="text-lg font-semibold text-white mb-4">Cart Items</h3>
            {cart.length === 0 ? (
              <div className="text-center py-12">
                <ShoppingCart size={48} className="mx-auto text-dark-600 mb-4" />
                <p className="text-dark-400">No items in cart. Search and add products above.</p>
              </div>
            ) : (
              <div className="overflow-x-auto custom-scrollbar">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Qty</th>
                      <th>Rate</th>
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
                          <input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) => updateCartItem(index, 'quantity', e.target.value)}
                            className="input w-20"
                          />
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
            <h3 className="text-lg font-semibold text-white mb-4">Customer</h3>
            <select
              value={selectedCustomer?.id || ''}
              onChange={(e) => {
                const customer = customers.find(c => c.id === parseInt(e.target.value));
                setSelectedCustomer(customer);
              }}
              className="input w-full mb-3"
            >
              <option value="">Walk-in Customer</option>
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
            <h3 className="text-lg font-semibold text-white mb-4">Payment Type</h3>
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

          {/* Bill Summary */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="card">
            <h3 className="text-lg font-semibold text-white mb-4">Bill Summary</h3>
            <div className="space-y-3">
              <div className="flex justify-between text-dark-300">
                <span>Subtotal:</span>
                <span>₹{totals.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-dark-300">
                <span>Discount:</span>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={discount}
                    onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
                    className="input w-16 text-right"
                  />
                  <span>%</span>
                </div>
              </div>
              <div className="flex justify-between text-dark-300">
                <span>Total Discount:</span>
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

            <div className="mt-6">
              <label className="block text-sm font-medium text-dark-200 mb-2">Payment Mode</label>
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
