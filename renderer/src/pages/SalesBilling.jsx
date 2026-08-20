import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShoppingCart, Plus, Trash2, Search, Save, X, User, Printer, CreditCard, Banknote, Landmark, History, RotateCcw, ChevronDown, ChevronUp } from 'lucide-react';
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
  const [purchaseHistory, setPurchaseHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(true);
  const [expandedInvoiceId, setExpandedInvoiceId] = useState(null);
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

  const loadCustomerHistory = async (customerId) => {
    setExpandedInvoiceId(null);
    if (!customerId) {
      setPurchaseHistory([]);
      return;
    }
    setHistoryLoading(true);
    try {
      const history = await window.electronAPI.sales.getCustomerHistory(customerId);
      setPurchaseHistory(history || []);
    } catch (err) {
      console.error('Failed to load customer history:', err);
      setPurchaseHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleRepeatOrder = async (historicSale) => {
    if (!historicSale.items || historicSale.items.length === 0) {
      alert('This invoice has no items.');
      return;
    }

    // Fetch current live inventory for all products in this invoice
    const warnings = [];
    const newItems = [];

    for (const histItem of historicSale.items) {
      let liveProducts;
      try {
        liveProducts = await window.electronAPI.products.getWithInventory({ search: histItem.product_name });
      } catch (e) {
        warnings.push(`⚠️ Could not fetch inventory for "${histItem.product_name}".`);
        continue;
      }

      // Find exact product by ID
      const product = liveProducts.find(p => p.id === histItem.product_id);
      if (!product) {
        warnings.push(`⚠️ "${histItem.product_name}" no longer exists in the system.`);
        continue;
      }

      // Use the SAME unit that was on the historical item (fallback to base)
      const selectedUnit = histItem.unit || product.unit || 'PCS';
      const isAltUnit = selectedUnit === product.alternative_unit && product.alternative_unit;
      const factor = isAltUnit ? (product.conversion_factor || 1) : 1;
      const baseQtyNeeded = histItem.quantity * factor;

      // Find a batch with sufficient stock
      const batch = (product.batches || []).find(b => b.quantity >= baseQtyNeeded)
                  || (product.batches || [])[0];

      if (!batch || batch.quantity <= 0) {
        warnings.push(`⚠️ "${histItem.product_name}" has no stock available.`);
        continue;
      }

      if (batch.quantity < baseQtyNeeded) {
        warnings.push(`⚠️ "${histItem.product_name}": only ${batch.quantity} base units available (need ${baseQtyNeeded}).`);
      }

      const purchaseRate = product.purchase_rate || 0;
      const saleRate = isAltUnit
        ? (product.sale_rate || 0) * factor
        : (product.sale_rate || 0);
      const marginPercent = purchaseRate > 0 ? ((saleRate - purchaseRate * factor) / (purchaseRate * factor)) * 100 : 0;

      newItems.push({
        product_id: product.id,
        product_name: product.name,
        product_code: product.code,
        batch_no: batch.batch_no,
        expiry_date: batch.expiry_date,
        available_quantity: batch.quantity,
        quantity: histItem.quantity,
        base_purchase_rate: purchaseRate,
        purchase_rate: purchaseRate * factor,
        base_rate: product.sale_rate || 0,
        rate: saleRate,
        margin_percent: marginPercent,
        discount: histItem.discount || 0,
        tax_rate: product.gst_rate || histItem.tax_rate || 0,
        amount: histItem.quantity * saleRate,
        base_unit: product.unit || 'PCS',
        alternative_unit: product.alternative_unit || '',
        conversion_factor: product.conversion_factor || 1,
        selected_unit: selectedUnit
      });
    }

    if (warnings.length > 0) {
      alert('Repeat Order warnings:\n\n' + warnings.join('\n'));
    }

    if (newItems.length === 0) {
      alert('No items could be loaded into the cart. Check stock availability.');
      return;
    }

    // Replace cart with repeated items — user can still edit before saving
    setCart(newItems);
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
      const factor = existing.selected_unit === existing.alternative_unit ? existing.conversion_factor : 1;
      const newConvertedQty = (existing.quantity + 1) * factor;
      if (newConvertedQty > batch.quantity) {
        alert(`Cannot add more! Only ${batch.quantity} base units available in batch ${batch.batch_no}`);
        return;
      }
      
      setCart(cart.map(item => {
        if (item.product_id === product.id && item.batch_no === batch.batch_no) {
          const newQty = item.quantity + 1;
          const subtotal = newQty * item.rate;
          const discountAmount = (subtotal * item.discount) / 100;
          const taxableAmount = subtotal - discountAmount;
          const taxAmount = (taxableAmount * item.tax_rate) / 100;
          return {
            ...item,
            quantity: newQty,
            amount: taxableAmount + taxAmount
          };
        }
        return item;
      }));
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
        base_purchase_rate: purchaseRate,
        purchase_rate: purchaseRate,
        base_rate: saleRate,
        rate: saleRate,
        margin_percent: marginPercent,
        discount: 0,
        tax_rate: product.gst_rate || 0,
        amount: saleRate,
        base_unit: product.unit || 'PCS',
        alternative_unit: product.alternative_unit || '',
        conversion_factor: product.conversion_factor || 1,
        selected_unit: product.unit || 'PCS'
      }]);
    }
    setSearchTerm('');
    setSearchResults([]);
  };

  const updateCartItem = (index, field, value) => {
    const newCart = [...cart];
    const item = newCart[index];
    
    if (field === 'quantity') {
      const newQuantity = parseFloat(value) || 0;
      const factor = item.selected_unit === item.alternative_unit ? item.conversion_factor : 1;
      const convertedQty = newQuantity * factor;
      if (convertedQty > item.available_quantity) {
        alert(`Cannot exceed available stock! Only ${item.available_quantity} base units available in batch ${item.batch_no}`);
        return;
      }
      item[field] = newQuantity;
    } else if (field === 'selected_unit') {
      const oldUnit = item.selected_unit;
      const newUnit = value;
      item.selected_unit = newUnit;

      const oldFactor = oldUnit === item.alternative_unit ? item.conversion_factor : 1;
      const newFactor = newUnit === item.alternative_unit ? item.conversion_factor : 1;
      
      // Update quantity and rates to match the new unit
      item.quantity = (item.quantity * oldFactor) / newFactor;
      item.rate = item.base_rate * newFactor;
      item.purchase_rate = item.base_purchase_rate * newFactor;
    } else {
      item[field] = parseFloat(value) || 0;
    }
    
    // Handle margin % and rate calculations
    if (field === 'margin_percent') {
      // When margin changes, update sale rate
      item.rate = item.purchase_rate * (1 + (parseFloat(value) || 0) / 100);
    } else if (field === 'rate') {
      // When sale rate changes, update margin %
      const r = parseFloat(value) || 0;
      item.margin_percent = item.purchase_rate > 0 ? ((r - item.purchase_rate) / item.purchase_rate) * 100 : 0;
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
    if (loading) return;

    if (cart.length === 0) {
      alert('Please add items to cart');
      return;
    }

    // Validate all quantities are greater than 0
    const invalidItems = cart.filter(item => !item.quantity || item.quantity <= 0);
    if (invalidItems.length > 0) {
      alert('Please ensure all items have a quantity greater than 0');
      return;
    }

    // Require customer selection for all sales
    if (!selectedCustomer) {
      alert('Please select a customer');
      return;
    }

    // Validate converted quantities against available stock
    const overstockedItems = cart.filter(item => {
      const factor = item.selected_unit === item.alternative_unit ? item.conversion_factor : 1;
      return (item.quantity * factor) > item.available_quantity;
    });
    if (overstockedItems.length > 0) {
      alert(`Some items exceed available stock: ${overstockedItems.map(i => i.product_name).join(', ')}`);
      return;
    }

    setLoading(true);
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
    <div className="flex flex-col space-y-4 min-h-[calc(100vh-80px)]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-2.5">
        <div>
          <h1 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-0.5">Sales Billing</h1>
          <p className="text-[10px] text-slate-500 dark:text-dark-400">Create new sale invoice</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => navigate('/sales')} className="btn-secondary py-1.5 px-3 shadow-sm flex items-center gap-1.5 text-xs text-slate-300 hover:bg-white/5 border border-white/10">
            <X size={14} />
            Cancel
          </button>
          <button onClick={() => handleSave(false)} disabled={loading || cart.length === 0} className="btn-secondary py-1.5 px-3 flex items-center gap-1.5 text-xs text-slate-300 hover:bg-white/5 border border-white/10">
            <Save size={14} />
            {loading ? '...' : 'Save Only'}
          </button>
          <button onClick={() => handleSave(true)} disabled={loading || cart.length === 0} className="btn-primary py-1.5 px-3.5 flex items-center gap-1.5 text-xs font-semibold">
            <Printer size={14} />
            {loading ? '...' : 'Save & Print'}
          </button>
        </div>
      </div>

      {/* Top Search & Customer Area */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 card p-3 relative z-20">
        {/* Left Side: Product Search */}
        <div className="md:col-span-8 relative">
          <label className="block text-xs font-semibold text-slate-300 mb-1 uppercase tracking-wider">Product Search</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 dark:text-dark-400" size={16} />
            <input
              type="text"
              placeholder="Search product by name / code / barcode..."
              value={searchTerm}
              onChange={(e) => handleSearchInput(e.target.value)}
              className="input pl-9 pr-4 py-1.5 text-sm w-full bg-dark-800 border-white/20 focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
              autoFocus
            />
            {searchResults.length > 0 && (
              <div className="absolute z-50 w-full mt-1 bg-white dark:bg-dark-800 border border-gray-200 dark:border-white/10 rounded-lg shadow-2xl max-h-64 overflow-y-auto custom-scrollbar divide-y divide-slate-100 dark:divide-white/5">
                {searchResults.map((product) => (
                  <div
                    key={product.id}
                    className="w-full p-2.5 transition-colors hover:bg-slate-50 dark:hover:bg-white/5"
                  >
                    {/* Header info */}
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="font-bold text-sm text-slate-800 dark:text-white truncate max-w-[280px]" title={product.name}>
                          {product.name}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-dark-400 mt-0.5">
                          Code: <span className="font-medium text-slate-700 dark:text-white">{product.code}</span> | Rate: <span className="font-medium text-slate-700 dark:text-white">₹{product.sale_rate}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${product.total_stock > 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                          Stock: {product.total_stock || 0} {product.unit || 'PCS'}
                        </span>
                      </div>
                    </div>
                    
                    {/* Batch selections */}
                    {product.batches && product.batches.length > 0 ? (
                      <div className="grid grid-cols-1 gap-1 mt-2">
                        {product.batches.map((batch, bidx) => (
                          <button
                            key={bidx}
                            onClick={() => addToCart(product, batch)}
                            className="flex items-center justify-between px-2 py-1 text-[10px] bg-slate-100 dark:bg-dark-700 hover:bg-primary-50 dark:hover:bg-primary-600/30 border border-slate-200 dark:border-white/5 rounded transition-all group text-left w-full"
                          >
                            <div className="flex gap-3">
                              <span className="text-slate-500 dark:text-dark-300 font-medium">Batch: <span className="text-slate-900 dark:text-white font-bold">{batch.batch_no}</span></span>
                              <span className="text-slate-500 dark:text-dark-300 font-medium">Exp: <span className="text-slate-900 dark:text-white font-bold">{batch.expiry_date || 'N/A'}</span></span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-emerald-400">{batch.quantity} units</span>
                              <div className="p-0.5 rounded bg-primary-500/10 text-primary-400 group-hover:bg-primary-500 group-hover:text-white transition-colors">
                                <Plus size={10} />
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="text-[10px] text-red-400 italic mt-1 px-1">No active stock available</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Customer Selector */}
        <div className="md:col-span-4 flex flex-col">
          <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Customer</label>
          <div className="flex gap-1.5 items-center">
            <select
              value={selectedCustomer?.id || ''}
              onChange={(e) => {
                const customer = customers.find(c => c.id === parseInt(e.target.value));
                setSelectedCustomer(customer || null);
                loadCustomerHistory(customer ? customer.id : null);
              }}
              className="input py-1.5 px-3 text-sm flex-grow font-bold text-white bg-dark-800 border-white/20 focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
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
              className="btn-secondary py-2 px-2.5 shadow-sm flex items-center justify-center shrink-0 border-white/20 hover:bg-white/5"
              title="Create New Customer"
            >
              <Plus size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Main Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-grow items-start">
        {/* Left Side: Cart Items */}
        <div className="lg:col-span-8 space-y-4">
          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="card p-3">
            <div className="flex justify-between items-center mb-2.5">
              <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-wider">Cart Items</h3>
              <span className="text-xs text-dark-400 bg-white/5 px-2 py-0.5 rounded">
                {cart.length} Items
              </span>
            </div>

            {cart.length === 0 ? (
              <div className="text-center py-16">
                <ShoppingCart size={40} className="mx-auto text-slate-200 dark:text-dark-600 mb-3" />
                <p className="text-slate-400 dark:text-dark-400 text-xs">No items in cart. Search and add products above.</p>
              </div>
            ) : (
              <div className="overflow-x-auto border border-white/5 rounded-lg shadow-inner">
                <div className="overflow-y-auto max-h-[50vh] min-h-[38vh] custom-scrollbar">
                  <table className="table-fixed w-full text-xs text-left border-collapse">
                    <thead className="sticky top-0 bg-dark-800 z-10 shadow border-b border-white/10 text-slate-400">
                      <tr>
                        <th className="px-2.5 py-2.5 w-[24%] font-semibold uppercase tracking-wider text-xs">Product</th>
                        <th className="px-2.5 py-2.5 w-[10%] font-semibold uppercase tracking-wider text-xs">Batch</th>
                        <th className="px-2.5 py-2.5 w-[8%] font-semibold uppercase tracking-wider text-xs text-center">Qty</th>
                        <th className="px-2.5 py-2.5 w-[8%] font-semibold uppercase tracking-wider text-xs text-center">UOM</th>
                        <th className="px-2.5 py-2.5 w-[10%] font-semibold uppercase tracking-wider text-xs text-right">Rate</th>
                        <th className="px-2.5 py-2.5 w-[8%] font-semibold uppercase tracking-wider text-xs text-center">Margin %</th>
                        <th className="px-2.5 py-2.5 w-[8%] font-semibold uppercase tracking-wider text-xs text-center">Disc %</th>
                        <th className="px-2.5 py-2.5 w-[8%] font-semibold uppercase tracking-wider text-xs text-center">Tax %</th>
                        <th className="px-2.5 py-2.5 w-[12%] font-semibold uppercase tracking-wider text-xs text-right">Amount</th>
                        <th className="px-2.5 py-2.5 w-[4%] text-center"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 bg-dark-900/35">
                      {cart.map((item, index) => {
                        const hasExceeded = (item.selected_unit === item.alternative_unit 
                          ? item.quantity * item.conversion_factor 
                          : item.quantity) > item.available_quantity;
                        return (
                          <tr key={index} className="hover:bg-white/5 focus-within:bg-primary-500/5 transition-colors">
                            <td className="px-2.5 py-1 text-slate-100 font-medium">
                              <div className="truncate text-xs font-bold text-white" title={item.product_name}>{item.product_name}</div>
                              <div className="text-[10px] text-dark-400 select-none">{item.product_code}</div>
                            </td>
                            <td className="px-2.5 py-1 text-slate-200">
                              <div className="truncate text-xs font-semibold" title={item.batch_no}>{item.batch_no}</div>
                              <div className="text-[10px] text-dark-400 select-none">
                                Avail: {item.available_quantity}
                              </div>
                            </td>
                            <td className="px-2 py-1">
                              <input
                                type="number"
                                min="0.01"
                                step="any"
                                value={item.quantity}
                                onChange={(e) => updateCartItem(index, 'quantity', e.target.value)}
                                className={`input px-1 py-0.5 text-xs text-center w-full bg-white/5 border rounded select-all ${
                                  hasExceeded 
                                    ? 'border-red-500 text-red-400 focus:ring-1 focus:ring-red-500' 
                                    : 'border-white/10 text-white focus:ring-1 focus:ring-primary-500'
                                }`}
                              />
                              {hasExceeded && (
                                <div className="text-[9px] text-red-400 mt-0.5 text-center leading-none">Exceeds stock!</div>
                              )}
                            </td>
                            <td className="px-2 py-1">
                              {item.alternative_unit && item.alternative_unit !== item.base_unit ? (
                                <select
                                  value={item.selected_unit}
                                  onChange={(e) => updateCartItem(index, 'selected_unit', e.target.value)}
                                  className="input py-0.5 px-1 text-xs w-full bg-white/5 border border-white/10 rounded text-white focus:ring-1 focus:ring-primary-500"
                                >
                                  <option value={item.base_unit}>{item.base_unit}</option>
                                  <option value={item.alternative_unit}>{item.alternative_unit}</option>
                                </select>
                              ) : (
                                <div className="text-xs font-semibold text-dark-300 text-center select-none py-0.5">{item.base_unit}</div>
                              )}
                            </td>
                            <td className="px-2 py-1">
                              <input
                                type="number"
                                step="0.01"
                                value={item.rate}
                                onChange={(e) => updateCartItem(index, 'rate', e.target.value)}
                                className="input px-1.5 py-0.5 text-xs text-right w-full bg-white/5 border border-white/10 rounded text-white focus:ring-1 focus:ring-primary-500 select-all"
                              />
                            </td>
                            <td className="px-2 py-1">
                              <input
                                type="number"
                                step="0.01"
                                value={item.margin_percent?.toFixed(2) || '0.00'}
                                onChange={(e) => updateCartItem(index, 'margin_percent', e.target.value)}
                                className="input px-1 py-0.5 text-xs text-center w-full bg-white/5 border border-white/10 rounded text-white focus:ring-1 focus:ring-primary-500 select-all"
                                placeholder="%"
                              />
                            </td>
                            <td className="px-2 py-1">
                              <input
                                type="number"
                                min="0"
                                max="100"
                                value={item.discount}
                                onChange={(e) => updateCartItem(index, 'discount', e.target.value)}
                                className="input px-1 py-0.5 text-xs text-center w-full bg-white/5 border border-white/10 rounded text-white focus:ring-1 focus:ring-primary-500 select-all"
                              />
                            </td>
                            <td className="px-2.5 py-1 text-center text-dark-300 font-semibold select-none">{item.tax_rate}%</td>
                            <td className="px-2.5 py-1 font-bold text-white text-right select-all">₹{item.amount.toFixed(2)}</td>
                            <td className="px-1 py-1 text-center">
                              <button
                                onClick={() => removeFromCart(index)}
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

        {/* Right Side: Billing Details / History */}
        <div className="lg:col-span-4 flex flex-col space-y-4 max-h-[62vh] overflow-y-auto custom-scrollbar pr-1">
          
          {/* Payment Details Card */}
          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card p-3 space-y-3">
            <h3 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider">Payment Details</h3>
            
            {/* Payment Type Selection */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaymentType('CASH')}
                className={`py-2 px-3 rounded-lg border transition-all text-center flex flex-col items-center justify-center ${
                  paymentType === 'CASH'
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400'
                    : 'border-white/10 text-dark-300 hover:border-white/20'
                }`}
              >
                <Banknote size={16} className="mb-0.5" />
                <span className="text-[11px] font-bold">Cash</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentType('CREDIT')}
                className={`py-2 px-3 rounded-lg border transition-all text-center flex flex-col items-center justify-center ${
                  paymentType === 'CREDIT'
                    ? 'border-amber-500 bg-amber-500/10 text-amber-400'
                    : 'border-white/10 text-dark-300 hover:border-white/20'
                }`}
              >
                <CreditCard size={16} className="mb-0.5" />
                <span className="text-[11px] font-bold">Credit</span>
              </button>
            </div>

            {/* Payment Mode Selection */}
            <div>
              <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">Payment Mode</label>
              <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)} className="input py-1.5 px-2.5 text-xs w-full">
                <option value="CASH">Cash</option>
                <option value="CARD">Card</option>
                <option value="UPI">UPI</option>
                <option value="CHEQUE">Cheque</option>
                <option value="CREDIT">Credit</option>
              </select>
            </div>
          </motion.div>

          {/* Referral Details Card */}
          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }} className="card p-3 space-y-2">
            <h3 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider">Referral Details (Internal)</h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[9px] font-bold text-dark-300 mb-0.5 uppercase tracking-wider">Referred By</label>
                <input
                  type="text"
                  placeholder="Name..."
                  value={referredBy}
                  onChange={(e) => setReferredBy(e.target.value)}
                  className="input px-2 py-1 text-xs w-full"
                />
              </div>
              <div>
                <label className="block text-[9px] font-bold text-dark-300 mb-0.5 uppercase tracking-wider">Share (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  placeholder="0.00"
                  value={referralShare}
                  onChange={(e) => setReferralShare(parseFloat(e.target.value) || 0)}
                  className="input px-2 py-1 text-xs w-full"
                />
              </div>
            </div>
          </motion.div>

          {/* Customer Purchase History Card */}
          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="card p-3">
            {!selectedCustomer ? (
              <p className="text-[10px] text-dark-400 text-center py-2 italic">Select a customer to view purchase history</p>
            ) : (
              <div>
                {/* Collapsible header */}
                <button
                  type="button"
                  onClick={() => setHistoryOpen(o => !o)}
                  className="w-full flex items-center justify-between text-left"
                >
                  <div className="flex items-center gap-1.5">
                    <History size={14} className="text-primary-400" />
                    <h3 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider">Purchase History</h3>
                    {purchaseHistory.length > 0 && (
                      <span className="text-[9px] bg-primary-500/20 text-primary-400 px-1.5 py-0.5 rounded-full font-bold">{purchaseHistory.length}</span>
                    )}
                  </div>
                  {historyOpen ? <ChevronUp size={14} className="text-dark-400" /> : <ChevronDown size={14} className="text-dark-400" />}
                </button>

                {historyOpen && (
                  <div className="mt-2.5 space-y-2 max-h-72 overflow-y-auto custom-scrollbar pr-0.5">
                    {historyLoading ? (
                      <div className="flex justify-center py-4">
                        <div className="w-5 h-5 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
                      </div>
                    ) : purchaseHistory.length === 0 ? (
                      <p className="text-[10px] text-dark-400 text-center py-3 italic">No previous orders.</p>
                    ) : (
                      purchaseHistory.map((inv) => {
                        const isExpanded = expandedInvoiceId === inv.id;
                        return (
                          <div
                            key={inv.id}
                            className={`border rounded-lg p-2 space-y-1.5 transition-all cursor-pointer ${
                              isExpanded
                                ? 'bg-primary-500/5 border-primary-500/30'
                                : 'bg-slate-50 dark:bg-dark-700/60 border-slate-100 dark:border-white/5 hover:border-white/10'
                            }`}
                            onClick={() => setExpandedInvoiceId(isExpanded ? null : inv.id)}
                          >
                            {/* Invoice Summary Header */}
                            <div className="flex items-start justify-between gap-1 select-none">
                              <div className="space-y-0.5">
                                <div className="text-xs font-black text-primary-500 dark:text-primary-400">
                                  Invoice #{inv.id}
                                </div>
                                <div className="text-[10px] text-dark-400">
                                  {new Date(inv.sale_date).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' })}
                                </div>
                                <div className="text-[9px] font-bold text-dark-500">
                                  {inv.items?.length || 0} {inv.items?.length === 1 ? 'Item' : 'Items'}
                                </div>
                              </div>
                              <div className="text-right space-y-1">
                                <div className="text-xs font-black text-white">
                                  ₹{inv.net_amount?.toFixed(2)}
                                </div>
                                <span className={`inline-block text-[9px] font-bold px-1.5 py-0.2 rounded-full ${
                                  inv.payment_status === 'PAID'
                                    ? 'bg-emerald-500/15 text-emerald-400'
                                    : 'bg-amber-500/15 text-amber-400'
                                }`}>
                                  {inv.payment_status}
                                </span>
                              </div>
                            </div>

                            {/* Expandable Line Items Table */}
                            {isExpanded && (
                              <div className="border-t border-white/5 pt-2 mt-1 space-y-2 cursor-default" onClick={(e) => e.stopPropagation()}>
                                <div className="overflow-x-auto">
                                  <table className="w-full text-[10px] text-left border-collapse">
                                    <thead>
                                      <tr className="border-b border-white/10 text-dark-400 select-none">
                                        <th className="py-1 pr-1 font-semibold">Product</th>
                                        <th className="py-1 px-1 font-semibold text-center">Qty</th>
                                        <th className="py-1 px-1 font-semibold text-center">UOM</th>
                                        <th className="py-1 px-1 font-semibold text-right">Rate</th>
                                        <th className="py-1 pl-1 font-semibold text-right">Amount</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/5 text-slate-300">
                                      {inv.items.map((item, idx) => (
                                        <tr key={idx}>
                                          <td className="py-1 pr-1 font-medium truncate max-w-[90px]" title={item.product_name}>
                                            {item.product_name}
                                          </td>
                                          <td className="py-1 px-1 text-center font-bold text-white">{item.quantity}</td>
                                          <td className="py-1 px-1 text-center text-dark-300">{item.unit || item.base_unit || 'PCS'}</td>
                                          <td className="py-1 px-1 text-right text-dark-300">₹{item.rate}</td>
                                          <td className="py-1 pl-1 text-right font-bold text-white">₹{((item.quantity || 0) * (item.rate || 0)).toFixed(2)}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>

                                {/* Repeat Order Button */}
                                <div className="flex justify-end pt-1">
                                  <button
                                    type="button"
                                    onClick={() => handleRepeatOrder(inv)}
                                    className="flex items-center gap-1 text-[10px] font-bold text-primary-400 hover:text-primary-300 border border-primary-500/25 bg-primary-500/10 hover:bg-primary-500/20 px-2 py-0.5 rounded transition-all"
                                  >
                                    <RotateCcw size={10} />
                                    Repeat Order
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </div>
      </div>

      {/* Bottom Summary Bar */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="sticky bottom-0 z-20 card p-3 bg-dark-800/95 backdrop-blur-sm border-t border-white/10 shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-4 mt-auto"
      >
        {/* Left/Center Totals */}
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-6 gap-y-2 text-center sm:text-left">
          {/* Subtotal */}
          <div className="space-y-0.5">
            <span className="block text-[9px] font-bold text-dark-400 uppercase tracking-wider">Subtotal</span>
            <span className="text-xs font-black text-white">₹{totals.subtotal.toFixed(2)}</span>
          </div>

          <div className="w-px h-6 bg-white/10 hidden md:block"></div>

          {/* Item Discount */}
          <div className="space-y-0.5">
            <span className="block text-[9px] font-bold text-dark-400 uppercase tracking-wider">Item Discount</span>
            <span className="text-xs font-black text-red-400">-₹{cart.reduce((sum, item) => {
              const itemSubtotal = item.quantity * item.rate;
              return sum + ((itemSubtotal * item.discount) / 100);
            }, 0).toFixed(2)}</span>
          </div>

          <div className="w-px h-6 bg-white/10 hidden md:block"></div>

          {/* Additional Discount */}
          <div className="space-y-0.5">
            <span className="block text-[9px] font-bold text-dark-400 uppercase tracking-wider">Additional Discount</span>
            <div className="flex items-center justify-center sm:justify-start gap-1.5">
              <div className="flex items-center gap-1 bg-white/5 border border-white/10 rounded px-1.5 py-0.5 w-16">
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={discount}
                  onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
                  className="bg-transparent border-0 outline-none text-right font-bold text-white w-full text-xs py-0 select-all"
                />
                <span className="text-[10px] text-dark-400 font-semibold">%</span>
              </div>
              <span className="text-[10px] text-dark-400 font-bold">
                (₹{(totals.subtotal * discount / 100).toFixed(2)})
              </span>
            </div>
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

      {/* Inline Customer Form Modal */}
      <InlinePartyForm
        isOpen={showCustomerForm}
        onClose={() => setShowCustomerForm(false)}
        type="customer"
        onSuccess={(newCustomer) => {
          setCustomers(prev => [...prev, newCustomer]);
          setSelectedCustomer(newCustomer);
          loadCustomerHistory(newCustomer.id);
          loadCustomers();
        }}
      />
    </div>
  );
}
