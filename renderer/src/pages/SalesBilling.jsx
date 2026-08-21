import { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ShoppingCart, Plus, Trash2, Search, Save, X, Printer, CreditCard, Banknote, History, RotateCcw, ChevronDown, ChevronUp, Clock, FileText, Keyboard } from 'lucide-react';
import InlinePartyForm from '../components/InlinePartyForm';

export default function SalesBilling() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [customers, setCustomers] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [cart, setCart] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [paymentMode, setPaymentMode] = useState('CASH');
  const [paymentType, setPaymentType] = useState('CASH'); // Default to CASH sale for speed
  const [discount, setDiscount] = useState(0);
  const [referredBy, setReferredBy] = useState('');
  const [referralShare, setReferralShare] = useState(0);
  const [loading, setLoading] = useState(false);
  const [showCustomerForm, setShowCustomerForm] = useState(false);
  const [purchaseHistory, setPurchaseHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(true);
  const [expandedInvoiceId, setExpandedInvoiceId] = useState(null);
  const [originalSaleDate, setOriginalSaleDate] = useState(new Date().toISOString().split('T')[0]);
  const [invoicePrefix, setInvoicePrefix] = useState('INV');
  
  // Workstation UI State
  const [activeIndex, setActiveIndex] = useState(-1);
  const [activeTab, setActiveTab] = useState('actions'); // 'actions' or 'history'
  const [currentTime, setCurrentTime] = useState(new Date());

  const searchTimeoutRef = useRef(null);
  const searchInputRef = useRef(null);
  const discountInputRef = useRef(null);
  const qtyInputRef = useRef(null);
  const rateInputRef = useRef(null);

  // Focus search input on mount
  useEffect(() => {
    setTimeout(() => {
      searchInputRef.current?.focus();
    }, 100);
  }, []);

  // Real-time clock for POS status bar
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const customerOptions = useMemo(() => {
    return customers.map((customer) => (
      <option key={customer.id} value={customer.id}>
        {customer.name} - {customer.phone}
      </option>
    ));
  }, [customers]);

  useEffect(() => {
    loadCustomers();
  }, []);

  // Keyboard Shortcuts Handler
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (loading || showCustomerForm) return;

      // F1 or F3: Focus Search Input
      if (e.key === 'F1' || e.key === 'F3') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
      // F2: Focus Quantity Input of Active Item
      else if (e.key === 'F2') {
        e.preventDefault();
        qtyInputRef.current?.focus();
        qtyInputRef.current?.select();
      }
      // F4: Delete Selected Item from Cart
      else if (e.key === 'F4') {
        e.preventDefault();
        handleRemoveActiveItem();
      }
      // F9: Focus Additional Discount % Input
      else if (e.key === 'F9') {
        e.preventDefault();
        discountInputRef.current?.focus();
        discountInputRef.current?.select();
      }
      // F10: Save & Print
      else if (e.key === 'F10') {
        e.preventDefault();
        handleSave(true);
      }
      // Ctrl+S: Save Only
      else if (e.ctrlKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave(false);
      }
      // Ctrl+D: Void Bill
      else if (e.ctrlKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        if (confirm('Are you sure you want to clear the entire bill?')) {
          handleClearBill();
        }
      }
      // Escape: first press clears search/dropdown, second press exits billing
      else if (e.key === 'Escape') {
        e.preventDefault();
        if (searchTerm.length > 0 || searchResults.length > 0) {
          // First ESC: clear search input and close dropdown
          setSearchTerm('');
          setSearchResults([]);
          searchInputRef.current?.focus();
        } else {
          // Second ESC (search already empty): go back
          navigate('/sales');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [loading, showCustomerForm, cart, selectedCustomer, discount, paymentMode, paymentType, referredBy, referralShare, activeIndex, searchTerm, searchResults]);

  const loadCustomers = async () => {
    try {
      const data = await window.electronAPI.customers.getAll();
      setCustomers(data || []);
      
      // Auto-select "Walk-in" or generic cash customer on load for cashier speed (only if not in edit mode)
      if (!id && data && data.length > 0 && !selectedCustomer) {
        const defaultCust = data.find(c => 
          c.name.toLowerCase().includes('walk-in') || 
          c.name.toLowerCase().includes('generic') || 
          c.name.toLowerCase().includes('cash')
        ) || data[0];
        
        if (defaultCust) {
          setSelectedCustomer(defaultCust);
          loadCustomerHistory(defaultCust.id);
        }
      }
    } catch (error) {
      console.error('Failed to load customers:', error);
    }
  };

  // Load settings (invoice prefix)
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const prefix = await window.electronAPI.settings.get('invoice_prefix');
        if (prefix) setInvoicePrefix(prefix);
      } catch (e) {
        console.error('Failed to load settings:', e);
      }
    };
    fetchSettings();
  }, []);

  // Load sale data for editing
  useEffect(() => {
    if (id && customers.length > 0) {
      loadSaleForEditing();
    }
  }, [id, customers]);

  const loadSaleForEditing = async () => {
    setLoading(true);
    try {
      const sale = await window.electronAPI.sales.getById(parseInt(id));
      if (sale) {
        // Set basic details
        setPaymentMode(sale.payment_mode || 'CASH');
        setPaymentType(sale.payment_type || 'CASH');
        setDiscount(sale.discount || 0);
        setReferredBy(sale.referred_by || '');
        setReferralShare(sale.referral_share || 0);
        setOriginalSaleDate(sale.sale_date || new Date().toISOString().split('T')[0]);

        // Find customer
        if (sale.customer_id) {
          const customer = customers.find(c => c.id === sale.customer_id);
          if (customer) {
            setSelectedCustomer(customer);
            loadCustomerHistory(customer.id);
          } else {
            const tempCustomer = {
              id: sale.customer_id,
              name: sale.customer_name || 'Walk-in Customer',
              phone: sale.customer_phone || '',
              gstin: sale.customer_gstin || '',
              current_balance: sale.customer_balance || 0
            };
            setSelectedCustomer(tempCustomer);
          }
        } else {
          setSelectedCustomer(null);
        }

        // Map items to cart structure
        const mappedItems = [];
        for (const item of sale.items) {
          // Fetch the full product with inventory to get the available_quantity for the batches
          const results = await window.electronAPI.products.getWithInventory({ search: item.product_name });
          const product = results.find(p => p.id === item.product_id);
          
          let availableQty = 0;
          if (product && product.batches) {
            const batch = product.batches.find(b => b.batch_no === item.batch_no);
            if (batch) {
              availableQty = batch.quantity;
            }
          }

          const selectedUnit = item.unit || (product && product.unit) || 'PCS';
          const isAltUnit = product && selectedUnit === product.alternative_unit;
          const factor = isAltUnit ? (product.conversion_factor || 1) : 1;

          const purchaseRate = (product && product.purchase_rate) || 0;
          const saleRate = isAltUnit
            ? ((product && product.sale_rate) || 0) * factor
            : ((product && product.sale_rate) || item.rate);
          const marginPercent = purchaseRate > 0 ? ((saleRate - purchaseRate * factor) / (purchaseRate * factor)) * 100 : 0;

          mappedItems.push({
            product_id: item.product_id,
            product_name: item.product_name,
            product_code: item.product_code || (product && product.code) || '',
            barcode: (product && product.barcode) || '-',
            batch_no: item.batch_no,
            expiry_date: item.expiry_date || '-',
            available_quantity: availableQty + (item.quantity * factor), // Add currently purchased qty back to available stock for editing
            quantity: item.quantity,
            base_purchase_rate: purchaseRate,
            purchase_rate: purchaseRate * factor,
            base_rate: (product && product.sale_rate) || item.rate / factor,
            rate: item.rate,
            margin_percent: marginPercent,
            discount: item.discount || 0,
            tax_rate: item.tax_rate || 0,
            amount: item.amount,
            base_unit: (product && product.unit) || 'PCS',
            alternative_unit: (product && product.alternative_unit) || '',
            conversion_factor: (product && product.conversion_factor) || 1,
            selected_unit: selectedUnit
          });
        }
        setCart(mappedItems);
        if (mappedItems.length > 0) {
          setActiveIndex(0);
        }
      }
    } catch (err) {
      console.error('Failed to load sale for editing:', err);
      alert('Failed to load invoice details for editing.');
    } finally {
      setLoading(false);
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

      const product = liveProducts.find(p => p.id === histItem.product_id);
      if (!product) {
        warnings.push(`⚠️ "${histItem.product_name}" no longer exists in the system.`);
        continue;
      }

      const selectedUnit = histItem.unit || product.unit || 'PCS';
      const isAltUnit = selectedUnit === product.alternative_unit && product.alternative_unit;
      const factor = isAltUnit ? (product.conversion_factor || 1) : 1;
      const baseQtyNeeded = histItem.quantity * factor;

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
        barcode: product.barcode || '-',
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

    setCart(newItems);
    setActiveIndex(newItems.length - 1);
    
    // Regain focus on search input
    setTimeout(() => {
      searchInputRef.current?.focus();
    }, 50);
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
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    searchTimeoutRef.current = setTimeout(() => {
      searchProducts(value);
    }, 300);
  };

  const handleProductCodeOrBarcodeSubmit = async (query) => {
    if (!query) return;

    try {
      // 1. Search by exact barcode match first
      let product = await window.electronAPI.products.searchByBarcode(query);
      
      // 2. If not found by barcode, search by exact product code
      if (!product) {
        const results = await window.electronAPI.products.getWithInventory({ search: query });
        const exactCodeMatch = results.find(p => p.code.toLowerCase() === query.toLowerCase());
        if (exactCodeMatch) {
          product = exactCodeMatch;
        }
      }

      // 3. If product resolved (via barcode or product code)
      if (product) {
        const inventoryResults = await window.electronAPI.products.getWithInventory({ search: product.code });
        const fullProduct = inventoryResults.find(p => p.id === product.id);
        
        if (fullProduct && fullProduct.batches && fullProduct.batches.length > 0) {
          const batch = fullProduct.batches.find(b => b.quantity > 0) || fullProduct.batches[0];
          if (batch) {
            addToCart(fullProduct, batch);
            setSearchTerm('');
            setSearchResults([]);
            return;
          }
        }
        
        alert(`Product "${product.name}" has no stock/batches available.`);
        setSearchTerm('');
        setSearchResults([]);
        return;
      }

      // 4. Fallback: general query name search
      const generalResults = await window.electronAPI.products.getWithInventory({ search: query });
      if (generalResults.length === 1) {
        const singleProduct = generalResults[0];
        const batch = singleProduct.batches.find(b => b.quantity > 0) || singleProduct.batches[0];
        if (batch) {
          addToCart(singleProduct, batch);
          setSearchTerm('');
          setSearchResults([]);
          return;
        }
      } else if (generalResults.length > 1) {
        // Show results overlay
        setSearchResults(generalResults.slice(0, 10));
        return;
      }

      // 5. Product not found state
      alert(`Product not found for scan/search: "${query}"`);
      setSearchTerm('');
      setSearchResults([]);
    } catch (err) {
      console.error('Submit query failed:', err);
      alert('Error searching for product.');
    }
  };

  const addToCart = (product, selectedBatch = null) => {
    if (!product.batches || product.batches.length === 0) {
      alert('This product has no inventory available!');
      return;
    }

    let batch = selectedBatch;
    if (!batch) {
      batch = product.batches.find(b => b.quantity > 0);
      if (!batch) {
        alert('No stock available for this product!');
        return;
      }
    }

    const existingIndex = cart.findIndex(item => 
      item.product_id === product.id && item.batch_no === batch.batch_no
    );
    
    if (existingIndex >= 0) {
      const existing = cart[existingIndex];
      const factor = existing.selected_unit === existing.alternative_unit ? existing.conversion_factor : 1;
      const newConvertedQty = ((parseFloat(existing.quantity) || 0) + 1) * factor;
      if (newConvertedQty > batch.quantity) {
        alert(`Cannot add more! Only ${batch.quantity} base units available in batch ${batch.batch_no}`);
        return;
      }
      
      setCart(cart.map((item, idx) => {
        if (idx === existingIndex) {
          const newQty = (parseFloat(item.quantity) || 0) + 1;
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
      setActiveIndex(existingIndex);
    } else {
      const purchaseRate = product.purchase_rate || 0;
      const saleRate = product.sale_rate || 0;
      const marginPercent = purchaseRate > 0 ? ((saleRate - purchaseRate) / purchaseRate) * 100 : 0;
      
      const newItem = {
        product_id: product.id,
        product_name: product.name,
        product_code: product.code,
        barcode: product.barcode || '-',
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
      };
      
      setCart([...cart, newItem]);
      setActiveIndex(cart.length);
    }
    setSearchTerm('');
    setSearchResults([]);
    
    // Regain focus immediately for subsequent scanning
    setTimeout(() => {
      searchInputRef.current?.focus();
    }, 50);
  };

  const updateCartItem = (index, field, value) => {
    if (index < 0 || index >= cart.length) return;
    const newCart = [...cart];
    const item = newCart[index];
    
    if (field === 'selected_unit') {
      const oldUnit = item.selected_unit;
      const newUnit = value;
      item.selected_unit = newUnit;

      const oldFactor = oldUnit === item.alternative_unit ? item.conversion_factor : 1;
      const newFactor = newUnit === item.alternative_unit ? item.conversion_factor : 1;
      
      item.quantity = (item.quantity * oldFactor) / newFactor;
      item.rate = item.base_rate * newFactor;
      item.purchase_rate = item.base_purchase_rate * newFactor;
    } else {
      // Allow empty string temporarily so cashier can backspace the entire cell
      item[field] = value === '' ? '' : (parseFloat(value) || 0);
      
      if (field === 'quantity' && value !== '') {
        const qtyVal = parseFloat(value) || 0;
        const factor = item.selected_unit === item.alternative_unit ? item.conversion_factor : 1;
        const convertedQty = qtyVal * factor;
        if (convertedQty > item.available_quantity) {
          alert(`Cannot exceed available stock! Only ${item.available_quantity} base units available in batch ${item.batch_no}`);
          return;
        }
      }
    }
    
    if (field === 'margin_percent' && value !== '') {
      const marginVal = parseFloat(value) || 0;
      item.rate = item.purchase_rate * (1 + marginVal / 100);
    } else if (field === 'rate' && value !== '') {
      const rateVal = parseFloat(value) || 0;
      item.margin_percent = item.purchase_rate > 0 ? ((rateVal - item.purchase_rate) / item.purchase_rate) * 100 : 0;
    }
    
    // Calculations use parseFloat defaults
    const qty = parseFloat(item.quantity) || 0;
    const rate = parseFloat(item.rate) || 0;
    const disc = parseFloat(item.discount) || 0;
    const subtotal = qty * rate;
    const discountAmount = (subtotal * disc) / 100;
    const taxableAmount = subtotal - discountAmount;
    const taxAmount = (taxableAmount * item.tax_rate) / 100;
    item.amount = taxableAmount + taxAmount;
    
    setCart(newCart);
  };

  const removeFromCart = (index) => {
    setCart(cart.filter((_, i) => i !== index));
    if (activeIndex >= index) {
      setActiveIndex(prev => Math.max(-1, prev - 1));
    }
    setTimeout(() => searchInputRef.current?.focus(), 50);
  };

  const handleRemoveActiveItem = () => {
    if (activeIndex >= 0 && activeIndex < cart.length) {
      removeFromCart(activeIndex);
    }
  };

  const handleClearBill = () => {
    setCart([]);
    setSelectedCustomer(null);
    setDiscount(0);
    setPaymentType('CASH');
    setPaymentMode('CASH');
    setReferredBy('');
    setReferralShare(0);
    setActiveIndex(-1);
    setPurchaseHistory([]);
    setTimeout(() => searchInputRef.current?.focus(), 50);
  };

  const calculateTotals = () => {
    const subtotal = cart.reduce((sum, item) => sum + ((parseFloat(item.quantity) || 0) * (parseFloat(item.rate) || 0)), 0);
    const totalDiscount = cart.reduce((sum, item) => {
      const itemSubtotal = (parseFloat(item.quantity) || 0) * (parseFloat(item.rate) || 0);
      return sum + ((itemSubtotal * (parseFloat(item.discount) || 0)) / 100);
    }, 0) + ((subtotal * (parseFloat(discount) || 0)) / 100);
    
    const taxableAmount = subtotal - totalDiscount;
    const totalTax = cart.reduce((sum, item) => {
      const itemSubtotal = (parseFloat(item.quantity) || 0) * (parseFloat(item.rate) || 0);
      const itemDiscount = (itemSubtotal * (parseFloat(item.discount) || 0)) / 100;
      const itemTaxable = itemSubtotal - itemDiscount;
      return sum + ((itemTaxable * item.tax_rate) / 100);
    }, 0);
    
    const netAmount = taxableAmount + totalTax;
    
    return { subtotal, totalDiscount, totalTax, netAmount };
  };

  const handleSetPaymentType = (type) => {
    setPaymentType(type);
    if (type === 'CASH') {
      setPaymentMode('CASH');
    } else {
      setPaymentMode('CREDIT');
    }
  };

  const handleSave = async (shouldPrint = false) => {
    if (loading) return;

    if (cart.length === 0) {
      alert('Please add items to cart');
      return;
    }

    const invalidItems = cart.filter(item => !item.quantity || parseFloat(item.quantity) <= 0);
    if (invalidItems.length > 0) {
      alert('Please ensure all items have a quantity greater than 0');
      return;
    }

    if (!selectedCustomer) {
      alert('Please select a customer');
      return;
    }

    const overstockedItems = cart.filter(item => {
      const factor = item.selected_unit === item.alternative_unit ? item.conversion_factor : 1;
      return ((parseFloat(item.quantity) || 0) * factor) > item.available_quantity;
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
        sale_date: id ? originalSaleDate : new Date().toISOString().split('T')[0],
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
        items: cart.map(item => ({
          ...item,
          quantity: parseFloat(item.quantity) || 0,
          rate: parseFloat(item.rate) || 0,
          discount: parseFloat(item.discount) || 0
        }))
      };

      let result;
      if (id) {
        result = await window.electronAPI.sales.update(parseInt(id), saleData);
      } else {
        result = await window.electronAPI.sales.create(saleData);
      }
      
      if (shouldPrint && (result?.id || id)) {
          const printId = result?.id || parseInt(id);
          try {
              await window.electronAPI.sales.generateInvoice(printId);
          } catch (printError) {
              console.error('Printing failed:', printError);
              alert('Sale saved, but printing failed.');
          }
      } else {
        alert(id ? 'Sale updated successfully!' : 'Sale saved successfully!');
      }
      
      handleClearBill();
      navigate('/sales');
    } catch (error) {
      console.error('Failed to save sale:', error);
      alert('Failed to save sale');
    } finally {
      setLoading(false);
    }
  };

  const totals = calculateTotals();
  const totalItemsCount = cart.length;
  const totalQtyCount = cart.reduce((sum, item) => sum + (parseFloat(item.quantity) || 0), 0);

  // Active item details for the top panel
  const activeItem = activeIndex >= 0 && activeIndex < cart.length ? cart[activeIndex] : null;

  return (
    <div className="flex flex-col h-[calc(100vh-105px)] text-slate-200 bg-dark-900 overflow-hidden font-sans select-none">
      
      {/* 1. Header (POS Workstation Style) */}
      <div className="flex items-center justify-between px-3 py-1 bg-dark-800 border-b border-white/5 flex-shrink-0">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
            <h1 className="text-lg xl:text-xl font-black tracking-wider uppercase text-white">{id ? "EDIT INVOICE" : "POS BILLING TERMINAL"}</h1>
          </div>
          <span className="text-[10px] bg-dark-900 border border-white/5 px-2 py-0.5 rounded text-dark-400 uppercase tracking-widest font-mono">
            STATION 01
          </span>
        </div>
        
        <div className="flex items-center gap-2">
          <button 
            onClick={() => navigate('/sales')} 
            className="flex items-center gap-1 px-3 py-1 text-xs border border-white/10 rounded hover:bg-white/5 text-slate-300 font-semibold transition-colors"
          >
            <X size={12} />
            Cancel [Esc]
          </button>
        </div>
      </div>

      {/* 2. Top Billing Entry Panel — Row 1: Invoice | Customer | Search */}
      <div className="bg-dark-800 px-4 pt-3 pb-2 border-b border-white/5 flex-shrink-0 relative z-30">

        {/* ── ROW 1: Invoice No | Customer | Barcode Search ── */}
        <div className="flex items-end gap-3 mb-3">

          {/* Invoice No */}
          <div className="flex-shrink-0 w-36">
            <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Invoice No</label>
            <input
              type="text"
              readOnly
              value={id ? `${invoicePrefix}-${id.toString().padStart(6, '0')}` : "# AUTO"}
              className="w-full px-3 py-2 bg-dark-900 border border-white/10 rounded text-[14px] font-mono font-bold text-center text-slate-300 select-none cursor-default focus:outline-none"
            />
          </div>

          {/* Customer / Party */}
          <div className={`flex-1 min-w-0 p-1 rounded transition-all ${
            paymentType === 'CREDIT'
              ? 'border border-amber-500/40 bg-amber-500/5'
              : 'border border-transparent'
          }`}>
            <div className="flex justify-between items-center mb-1">
              <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Customer / Party *
              </label>
              {paymentType === 'CREDIT' && (
                <span className="text-[10px] font-bold text-amber-400 animate-pulse uppercase tracking-wider">⚠ CREDIT REQUIRED</span>
              )}
            </div>
            <div className="flex gap-1.5 items-center">
              <select
                value={selectedCustomer?.id || ''}
                onChange={(e) => {
                  const customer = customers.find(c => c.id === parseInt(e.target.value));
                  setSelectedCustomer(customer || null);
                  loadCustomerHistory(customer ? customer.id : null);
                }}
                className="flex-grow px-3 py-2 bg-dark-900 border border-white/10 rounded text-[14px] text-white font-bold focus:border-blue-500 focus:outline-none"
              >
                <option value="">— Select Customer —</option>
                {customerOptions}
              </select>
              <button
                type="button"
                onClick={() => setShowCustomerForm(true)}
                className="p-2 rounded bg-dark-900 border border-white/10 text-white hover:bg-white/5 flex-shrink-0 transition-colors"
                title="Create New Customer"
              >
                <Plus size={16} />
              </button>
            </div>
          </div>

          {/* Barcode / Product Search — dominant control */}
          <div className="flex-[1.6] min-w-0 relative flex flex-col">
            <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
              Product Entry / Barcode Scan &nbsp;<span className="text-blue-500 font-mono">[F1 / F3]</span>
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                ref={searchInputRef}
                tabIndex={1}
                type="text"
                placeholder="Scan barcode or type product name / code…"
                value={searchTerm}
                onChange={(e) => handleSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleProductCodeOrBarcodeSubmit(searchTerm.trim());
                  }
                }}
                className="w-full pl-9 pr-4 py-2 bg-dark-900 border border-blue-600/30 rounded text-[14px] text-white font-bold placeholder-slate-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 focus:outline-none"
                autoFocus
              />

              {/* Live Search Overlay */}
              {searchResults.length > 0 && (
                <div className="absolute z-50 w-full mt-1 bg-dark-800 border border-white/10 rounded-md shadow-2xl max-h-72 overflow-y-auto custom-scrollbar divide-y divide-white/5">
                  {searchResults.map((product) => (
                    <div key={product.id} className="p-3 transition-colors hover:bg-white/5">
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-bold text-[14px] text-white">{product.name}</div>
                          <div className="text-[12px] text-slate-400 mt-1">
                            Code: <span className="text-white font-mono">{product.code}</span> | Base Rate: <span className="text-white font-mono">₹{product.sale_rate}</span>
                          </div>
                        </div>
                        <span className={`text-[12px] font-bold px-2.5 py-0.5 rounded-full ${product.total_stock > 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                          Stock: {product.total_stock || 0} {product.unit}
                        </span>
                      </div>
                      {product.batches && product.batches.length > 0 ? (
                        <div className="grid grid-cols-1 gap-1.5 mt-2.5">
                          {product.batches.map((batch, bidx) => (
                            <button
                              key={bidx}
                              onClick={() => addToCart(product, batch)}
                              className="flex items-center justify-between px-3 py-1.5 text-[12.5px] bg-dark-700 hover:bg-blue-600/20 border border-white/5 rounded text-left transition-colors"
                            >
                              <span>Batch: <span className="font-mono font-bold text-white">{batch.batch_no}</span> (Exp: {batch.expiry_date || 'N/A'})</span>
                              <span className="font-bold text-emerald-400">{batch.quantity} units</span>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="text-[12px] text-red-400 italic mt-1 px-1">No stock available</div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── ROW 2: Active Item Quick-Edit ── */}
        <div className="flex items-center gap-3 border-t border-white/5 pt-2.5">
          
          {/* Label */}
          <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest select-none flex-shrink-0">Active Row Edit</span>
          <div className="w-px h-6 bg-white/10 flex-shrink-0"></div>

          {/* Selected Item Name */}
          <div className="flex-[2] min-w-0">
            <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Selected Item</label>
            <input
              type="text"
              readOnly
              value={activeItem ? activeItem.product_name : '— No Item Selected —'}
              title={activeItem ? activeItem.product_name : ''}
              className="w-full px-3 py-2 bg-dark-900 border border-white/5 rounded text-[14px] font-bold text-blue-400 truncate focus:outline-none cursor-default select-none"
            />
          </div>

          {/* Item Code */}
          <div className="w-28 flex-shrink-0">
            <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Item Code</label>
            <input
              type="text"
              readOnly
              value={activeItem ? activeItem.product_code : '—'}
              className="w-full px-2 py-2 bg-dark-900 border border-white/5 rounded text-[14px] text-center text-slate-300 font-mono focus:outline-none cursor-default select-none"
            />
          </div>

          {/* Stock */}
          <div className="w-28 flex-shrink-0">
            <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Stock</label>
            <input
              type="text"
              readOnly
              value={activeItem ? `${activeItem.available_quantity} ${activeItem.base_unit}` : '—'}
              className={`w-full px-2 py-2 bg-dark-900 border border-white/5 rounded text-[14px] text-center font-bold focus:outline-none cursor-default select-none ${
                activeItem && activeItem.available_quantity > 0 ? 'text-emerald-400' : 'text-slate-500'
              }`}
            />
          </div>

          <div className="w-px h-6 bg-white/10 flex-shrink-0"></div>

          {/* Qty [F2] */}
          <div className="w-24 flex-shrink-0">
            <label className="block text-[11px] font-bold text-blue-400 uppercase tracking-wider mb-1">Qty &nbsp;<span className="font-mono text-blue-600">[F2]</span></label>
            <input
              ref={qtyInputRef}
              tabIndex={2}
              type="number"
              disabled={!activeItem}
              value={activeItem ? activeItem.quantity : ''}
              onChange={(e) => updateCartItem(activeIndex, 'quantity', e.target.value)}
              onFocus={(e) => e.target.select()}
              className="w-full px-2 py-2 bg-dark-900 border border-white/10 rounded text-[15px] text-center text-white font-black focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 focus:outline-none disabled:opacity-30"
            />
          </div>

          {/* Rate */}
          <div className="w-28 flex-shrink-0">
            <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Rate (₹)</label>
            <input
              ref={rateInputRef}
              tabIndex={3}
              type="number"
              disabled={!activeItem}
              value={activeItem ? activeItem.rate : ''}
              onChange={(e) => updateCartItem(activeIndex, 'rate', e.target.value)}
              onFocus={(e) => e.target.select()}
              className="w-full px-2 py-2 bg-dark-900 border border-white/10 rounded text-[15px] text-right text-white font-black focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 focus:outline-none disabled:opacity-30"
            />
          </div>

          {/* Disc % */}
          <div className="w-24 flex-shrink-0">
            <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Disc %</label>
            <input
              tabIndex={4}
              type="number"
              disabled={!activeItem}
              value={activeItem ? activeItem.discount : ''}
              onChange={(e) => updateCartItem(activeIndex, 'discount', e.target.value)}
              onFocus={(e) => e.target.select()}
              className="w-full px-2 py-2 bg-dark-900 border border-white/10 rounded text-[15px] text-center text-white font-black focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 focus:outline-none disabled:opacity-30"
            />
          </div>

        </div>
      </div>

      {/* 3. Main Split Layout */}
      <div className="flex flex-1 overflow-hidden gap-3 p-3 min-h-0 bg-dark-950">
        
        {/* Left Side: Cart Items Table (occupies majority of screen) */}
        <div className="flex flex-col flex-grow bg-dark-800 border border-white/5 rounded min-w-0 h-full">
          
          <div className="flex items-center justify-between px-4 py-2 bg-dark-900/60 border-b border-white/5 flex-shrink-0">
            <span className="text-[13px] font-bold text-slate-200 uppercase tracking-wider">Cart Items ({totalItemsCount} rows)</span>
            {activeItem && (
              <span className="text-[13px] font-bold text-blue-400 bg-blue-500/10 px-3 py-1 rounded font-mono animate-pulse">
                Active Row: #{activeIndex + 1} ({activeItem.product_name})
              </span>
            )}
          </div>

          {/* ERP Dense Table */}
          <div className="flex-grow overflow-y-auto min-h-0 custom-scrollbar">
            <table className="w-full text-[14px] text-left border-collapse table-fixed">
              <thead className="sticky top-0 bg-dark-900 z-10 border-b border-white/10 text-slate-300 select-none">
                <tr>
                  <th className="px-3 py-2.5 w-[8%] font-bold uppercase tracking-wider text-[13px]">Item Code</th>
                  <th className="px-3 py-2.5 w-[11%] font-bold uppercase tracking-wider text-[13px]">Barcode</th>
                  <th className="px-3 py-2.5 w-[26%] font-bold uppercase tracking-wider text-[13px]">Product Name</th>
                  <th className="px-3 py-2.5 w-[7%] font-bold uppercase tracking-wider text-center text-[13px]">Unit</th>
                  <th className="px-3 py-2.5 w-[8%] font-bold uppercase tracking-wider text-center text-[13px]">Batch</th>
                  <th className="px-3 py-2.5 w-[7%] font-bold uppercase tracking-wider text-center text-[13px]">Qty</th>
                  <th className="px-3 py-2.5 w-[5%] font-bold uppercase tracking-wider text-center text-slate-500 text-[13px]">Free</th>
                  <th className="px-3 py-2.5 w-[9%] font-bold uppercase tracking-wider text-right text-[13px]">Rate</th>
                  <th className="px-3 py-2.5 w-[6%] font-bold uppercase tracking-wider text-center text-[13px]">Disc %</th>
                  <th className="px-3 py-2.5 w-[6%] font-bold uppercase tracking-wider text-center text-[13px]">GST %</th>
                  <th className="px-3 py-2.5 w-[12%] font-bold uppercase tracking-wider text-right text-[13px]">Amount</th>
                  <th className="px-3 py-2.5 w-[5%] text-center"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {cart.length === 0 ? (
                  <tr>
                    <td colSpan="12" className="text-center py-28 text-slate-400">
                      <ShoppingCart className="mx-auto text-slate-600 mb-3 opacity-40" size={42} />
                      <div className="font-bold text-sm text-slate-300 uppercase tracking-wide">Scan barcode or search product to start billing</div>
                      <div className="text-[12px] text-slate-500 mt-2">
                        Press <kbd className="px-2 py-1 bg-dark-900 border border-white/10 rounded font-mono font-bold text-blue-400 shadow">F1</kbd> to focus search input
                      </div>
                    </td>
                  </tr>
                ) : (
                  cart.map((item, index) => {
                    const isActive = index === activeIndex;
                    const hasExceeded = (item.selected_unit === item.alternative_unit 
                      ? item.quantity * item.conversion_factor 
                      : item.quantity) > item.available_quantity;

                    return (
                      <tr 
                        key={index} 
                        onClick={() => setActiveIndex(index)}
                        className={`cursor-pointer transition-colors duration-75 border-b border-white/5 hover:bg-white/[0.03] ${
                          isActive 
                            ? 'bg-blue-600/15 text-white font-bold border-l-4 border-l-blue-500' 
                            : 'text-slate-300'
                        }`}
                      >
                        {/* Item Code */}
                        <td className="px-3 py-2.5 font-mono text-slate-400 text-[13.5px]">{item.product_code}</td>
                        
                        {/* Barcode */}
                        <td className="px-3 py-2.5 font-mono text-slate-500 text-[13.5px] truncate" title={item.barcode}>{item.barcode || '-'}</td>
                        
                        {/* Product Name */}
                        <td className="px-3 py-2.5 truncate text-[14.5px] font-semibold text-white" title={item.product_name}>
                          {item.product_name}
                        </td>
                        
                        {/* Unit */}
                        <td className="px-2 py-1" onClick={(e) => e.stopPropagation()}>
                          {item.alternative_unit && item.alternative_unit !== item.base_unit ? (
                            <select
                              value={item.selected_unit}
                              onChange={(e) => updateCartItem(index, 'selected_unit', e.target.value)}
                              className="w-full px-1.5 py-1 bg-dark-900 border border-white/15 rounded text-[13px] text-center focus:outline-none focus:border-blue-500 font-bold"
                            >
                              <option value={item.base_unit}>{item.base_unit}</option>
                              <option value={item.alternative_unit}>{item.alternative_unit}</option>
                            </select>
                          ) : (
                            <div className="text-center text-[13.5px] font-semibold text-slate-400">{item.base_unit}</div>
                          )}
                        </td>
                        
                        {/* Batch */}
                        <td className="px-3 py-2.5 text-center truncate font-mono text-slate-400 text-[13.5px]" title={item.batch_no}>
                          {item.batch_no}
                        </td>
                        
                        {/* Qty */}
                        <td className="px-2 py-1" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="number"
                            min="0.01"
                            step="any"
                            value={item.quantity}
                            onChange={(e) => updateCartItem(index, 'quantity', e.target.value)}
                            onFocus={(e) => e.target.select()}
                            className={`w-full px-1.5 py-1 text-[14px] text-center bg-dark-900 border rounded font-bold focus:outline-none select-all ${
                              hasExceeded 
                                ? 'border-red-500 text-red-400 focus:border-red-500' 
                                : 'border-white/10 text-white focus:border-blue-500'
                            }`}
                          />
                        </td>
                        
                        {/* Free (Disabled) */}
                        <td className="px-3 py-2.5 text-[13.5px] text-center text-slate-500 font-bold select-none">0</td>
                        
                        {/* Rate */}
                        <td className="px-2 py-1" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="number"
                            step="0.01"
                            value={item.rate}
                            onChange={(e) => updateCartItem(index, 'rate', e.target.value)}
                            onFocus={(e) => e.target.select()}
                            className="w-full px-1.5 py-1 text-[14px] text-right bg-dark-900 border border-white/10 rounded font-mono text-white focus:outline-none focus:border-blue-500 select-all"
                          />
                        </td>
                        
                        {/* Discount */}
                        <td className="px-2 py-1" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={item.discount}
                            onChange={(e) => updateCartItem(index, 'discount', e.target.value)}
                            onFocus={(e) => e.target.select()}
                            className="w-full px-1.5 py-1 text-[14px] text-center bg-dark-900 border border-white/10 rounded text-white focus:outline-none focus:border-blue-500 select-all"
                          />
                        </td>
                        
                        {/* GST % */}
                        <td className="px-3 py-2.5 text-[13.5px] text-center text-slate-400 font-semibold select-none">{item.tax_rate}%</td>
                        
                        {/* Amount */}
                        <td className="px-3 py-2.5 text-[14.5px] text-right font-black text-white font-mono select-all">₹{item.amount.toFixed(2)}</td>
                        
                        {/* Delete Row */}
                        <td className="px-2 py-1 text-center" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => removeFromCart(index)}
                            className="p-1.5 rounded hover:bg-white/5 text-red-400 hover:text-red-300 transition-colors"
                            title="Remove Item [F4]"
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Side: Sidebar Actions & Settings */}
        <div className="w-[350px] flex flex-col gap-3 h-full shrink-0 min-h-0 overflow-hidden">
          
          {/* Payment & Referral Config Block */}
          <div className="bg-dark-800 border border-white/5 rounded p-3 space-y-3 flex-shrink-0">
            <div className="flex items-center gap-1.5 border-b border-white/5 pb-1.5">
              <span className="text-[12px] font-bold text-slate-300 uppercase tracking-wider flex-grow">Billing & Payment</span>
            </div>

            {/* Cash/Credit Buttons */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleSetPaymentType('CASH')}
                className={`py-2 px-3 rounded border transition-all text-center flex flex-col items-center justify-center font-bold text-[13px] ${
                  paymentType === 'CASH'
                    ? 'border-blue-600 bg-blue-600/10 text-blue-400'
                    : 'border-white/5 text-dark-300 hover:border-white/10'
                }`}
              >
                <Banknote size={16} className="mb-1" />
                CASH SALE
              </button>
              <button
                type="button"
                onClick={() => handleSetPaymentType('CREDIT')}
                className={`py-2 px-3 rounded border transition-all text-center flex flex-col items-center justify-center font-bold text-[13px] ${
                  paymentType === 'CREDIT'
                    ? 'border-blue-600 bg-blue-600/10 text-blue-400'
                    : 'border-white/5 text-dark-300 hover:border-white/10'
                }`}
              >
                <CreditCard size={16} className="mb-1" />
                CREDIT SALE
              </button>
            </div>

            {/* Payment Mode Selection */}
            <div className="grid grid-cols-12 gap-2">
              <div className="col-span-12">
                <label className="block text-[12px] font-bold text-slate-300 uppercase tracking-wider mb-1">Payment Mode</label>
                <select 
                  value={paymentMode} 
                  onChange={(e) => setPaymentMode(e.target.value)} 
                  className="w-full px-2.5 py-2 bg-dark-900 border border-white/10 rounded text-[14px] font-bold text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="CASH">Cash</option>
                  <option value="CARD">Card</option>
                  <option value="UPI">UPI</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="CREDIT">Credit Ledger</option>
                </select>
              </div>
            </div>

            {/* Referral Info */}
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/5">
              <div>
                <label className="block text-[12px] font-bold text-slate-300 uppercase tracking-wider mb-1">Referred By</label>
                <input
                  type="text"
                  placeholder="Dr. / Partner..."
                  value={referredBy}
                  onChange={(e) => setReferredBy(e.target.value)}
                  className="w-full px-2 py-2 bg-dark-900 border border-white/10 rounded text-[13px] text-white placeholder-slate-600 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-[12px] font-bold text-slate-300 uppercase tracking-wider mb-1">Share %</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  placeholder="0.00"
                  value={referralShare || ''}
                  onChange={(e) => setReferralShare(parseFloat(e.target.value) || 0)}
                  className="w-full px-2 py-2 bg-dark-900 border border-white/10 rounded text-[13px] text-center text-white focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Sidebar: F-Keys (compact always-visible) + Customer History */}
          <div className="flex flex-col flex-grow bg-dark-800 border border-white/5 rounded min-h-0 overflow-hidden">

            {/* F-Key Shortcuts — compact 2-column grid, always visible */}
            <div className="flex-shrink-0 border-b border-white/5 px-3 py-2 bg-dark-900/50">
              <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                <Keyboard size={10} /> Keyboard Shortcuts
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[12px]">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Search</span>
                  <kbd className="px-1.5 py-0.5 bg-dark-800 border border-white/10 rounded font-mono font-bold text-[10px] text-blue-400">F1</kbd>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Quantity</span>
                  <kbd className="px-1.5 py-0.5 bg-dark-800 border border-white/10 rounded font-mono font-bold text-[10px] text-blue-400">F2</kbd>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Del Item</span>
                  <button onClick={handleRemoveActiveItem} disabled={activeIndex < 0}
                    className="px-1.5 py-0.5 bg-dark-800 border border-white/10 rounded font-mono font-bold text-[10px] text-red-400 disabled:opacity-30 disabled:pointer-events-none">F4</button>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Add. Disc</span>
                  <kbd className="px-1.5 py-0.5 bg-dark-800 border border-white/10 rounded font-mono font-bold text-[10px] text-blue-400">F9</kbd>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 font-bold">Save & Print</span>
                  <button onClick={() => handleSave(true)}
                    className="px-1.5 py-0.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-bold text-[10px] transition-colors">F10</button>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 text-red-400">Void Bill</span>
                  <button onClick={() => { if (confirm('Clear all bill data?')) handleClearBill(); }}
                    className="px-1.5 py-0.5 bg-dark-800 border border-white/10 hover:bg-red-500/10 rounded font-mono font-bold text-[10px] text-red-400 transition-colors">Ctrl+D</button>
                </div>
              </div>
            </div>

            {/* Customer History — always visible, flex-grow scrollable */}
            <div className="flex flex-col flex-grow min-h-0">
              <div className="flex items-center justify-between px-3 py-2 border-b border-white/5 flex-shrink-0 bg-dark-900/30">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                  <History size={10} /> Customer History
                </span>
                {purchaseHistory.length > 0 && (
                  <span className="text-[10px] font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-full">
                    {purchaseHistory.length} invoices
                  </span>
                )}
              </div>

              <div className="flex-grow overflow-y-auto custom-scrollbar p-2 min-h-0">
                {!selectedCustomer ? (
                  <div className="flex flex-col items-center justify-center h-full text-center py-8 select-none">
                    <History size={24} className="text-slate-700 mb-2" />
                    <p className="text-[11px] text-slate-500 italic">Select a customer to view purchase history</p>
                  </div>
                ) : historyLoading ? (
                  <div className="flex justify-center items-center py-8">
                    <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : purchaseHistory.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-center py-8 select-none">
                    <FileText size={24} className="text-slate-700 mb-2" />
                    <p className="text-[11px] text-slate-500 italic">No previous orders found</p>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {purchaseHistory.map((inv) => {
                      const isExpanded = expandedInvoiceId === inv.id;
                      return (
                        <div
                          key={inv.id}
                          className={`border rounded p-2 transition-all cursor-pointer ${
                            isExpanded
                              ? 'bg-blue-600/5 border-blue-500/30'
                              : 'bg-dark-900/30 border-white/5 hover:border-white/10'
                          }`}
                          onClick={() => setExpandedInvoiceId(isExpanded ? null : inv.id)}
                        >
                          <div className="flex justify-between select-none text-[11px]">
                            <div className="space-y-0.5">
                              <div className="font-bold text-blue-400">Invoice #{inv.id}</div>
                              <div className="text-[10px] text-slate-500">
                                {new Date(inv.sale_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                              </div>
                            </div>
                            <div className="text-right space-y-0.5">
                              <div className="font-black text-white font-mono">₹{inv.net_amount?.toFixed(2)}</div>
                              <span className={`inline-block text-[9px] font-bold px-1.5 rounded-full ${
                                inv.payment_status === 'PAID'
                                  ? 'bg-emerald-500/10 text-emerald-400'
                                  : 'bg-amber-500/10 text-amber-400'
                              }`}>
                                {inv.payment_status}
                              </span>
                            </div>
                          </div>

                          {isExpanded && (
                            <div className="border-t border-white/5 pt-2 mt-2 space-y-2 cursor-default" onClick={(e) => e.stopPropagation()}>
                              <table className="w-full text-[10px] text-left border-collapse">
                                <thead>
                                  <tr className="border-b border-white/10 text-slate-400 font-bold">
                                    <th className="py-0.5">Item</th>
                                    <th className="py-0.5 text-center">Qty</th>
                                    <th className="py-0.5 text-right">Rate</th>
                                    <th className="py-0.5 text-right">Total</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5 text-slate-300">
                                  {inv.items.map((item, idx) => (
                                    <tr key={idx}>
                                      <td className="py-0.5 truncate max-w-[80px]" title={item.product_name}>{item.product_name}</td>
                                      <td className="py-0.5 text-center font-bold">{item.quantity} {item.unit || 'PCS'}</td>
                                      <td className="py-0.5 text-right">₹{item.rate}</td>
                                      <td className="py-0.5 text-right font-bold text-white">₹{((item.quantity || 0) * (item.rate || 0)).toFixed(2)}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                              <div className="flex justify-end pt-1">
                                <button
                                  type="button"
                                  onClick={() => handleRepeatOrder(inv)}
                                  className="flex items-center gap-1 text-[10px] font-bold text-blue-400 hover:text-blue-300 border border-blue-500/25 bg-blue-500/10 px-2 py-0.5 rounded transition-all"
                                >
                                  <RotateCcw size={10} />
                                  Repeat Order
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

          </div>

        </div>
      </div>

      {/* 4. Bottom Summary Bar */}
      <div className="bg-dark-800 border-t border-white/10 px-4 py-2.5 flex-shrink-0 flex items-center justify-between gap-4 relative z-20">
        
        {/* Left Side: Summary metrics */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="bg-dark-900 border border-white/5 rounded px-3 py-1.5 text-center min-w-[72px]">
            <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider select-none">Items</span>
            <span className="font-bold text-white text-[15px]">{totalItemsCount}</span>
          </div>

          <div className="bg-dark-900 border border-white/5 rounded px-3 py-1.5 text-center min-w-[72px]">
            <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider select-none">Total Qty</span>
            <span className="font-bold text-white text-[15px]">{totalQtyCount}</span>
          </div>

          {selectedCustomer && (
            <div className="bg-dark-900 border border-white/5 rounded px-3 py-1.5 max-w-[180px]">
              <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider select-none">Customer</span>
              <span className="font-bold text-blue-400 text-[14px] truncate block" title={selectedCustomer.name}>{selectedCustomer.name}</span>
            </div>
          )}
        </div>

        {/* Right Side: Totals + Grand Total + Buttons */}
        <div className="flex items-center gap-5">
          
          {/* Subtotal */}
          <div className="text-right">
            <span className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider select-none">Subtotal</span>
            <span className="font-semibold text-slate-200 font-mono text-[14px]">₹{totals.subtotal.toFixed(2)}</span>
          </div>

          <div className="w-px h-8 bg-white/10"></div>

          {/* Item Discount */}
          <div className="text-right">
            <span className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider select-none">Item Disc</span>
            <span className="font-semibold text-red-400 font-mono text-[14px]">
              -₹{cart.reduce((sum, item) => sum + (((parseFloat(item.quantity) || 0) * (parseFloat(item.rate) || 0) * (parseFloat(item.discount) || 0)) / 100), 0).toFixed(2)}
            </span>
          </div>

          <div className="w-px h-8 bg-white/10"></div>

          {/* Additional Discount */}
          <div>
            <span className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider text-right select-none mb-0.5">Add. Disc [F9]</span>
            <div className="flex items-center justify-end gap-1.5">
              <div className="flex items-center gap-1 bg-dark-900 border border-white/10 rounded px-2 py-1 w-20">
                <input
                  ref={discountInputRef}
                  tabIndex={5}
                  type="number"
                  min="0"
                  max="100"
                  value={discount || ''}
                  onChange={(e) => setDiscount(e.target.value === '' ? '' : Math.max(0, Math.min(100, parseFloat(e.target.value) || 0)))}
                  onFocus={(e) => e.target.select()}
                  className="bg-transparent border-0 outline-none text-right font-bold text-white w-full text-[13px] py-0 select-all focus:ring-0"
                />
                <span className="text-[11px] text-slate-400 font-bold">%</span>
              </div>
              <span className="text-[11px] text-slate-500 font-bold font-mono">
                (₹{(totals.subtotal * (parseFloat(discount) || 0) / 100).toFixed(2)})
              </span>
            </div>
          </div>

          <div className="w-px h-8 bg-white/10"></div>

          {/* GST Breakup */}
          <div className="text-right">
            <span className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider select-none">CGST / SGST</span>
            <span className="font-semibold text-blue-400 font-mono text-[14px]">
              ₹{(totals.totalTax / 2).toFixed(2)} / ₹{(totals.totalTax / 2).toFixed(2)}
            </span>
          </div>

          <div className="w-px h-8 bg-white/10"></div>

          {/* Grand Net Amount */}
          <div className="text-right">
            <span className="block text-[11px] font-black text-slate-300 uppercase tracking-wider select-none">Grand Net Amount</span>
            <div className="bg-blue-600/10 border border-blue-500/25 rounded px-5 py-1.5 mt-1">
              <span className="text-[28px] font-black text-blue-400 font-mono select-all leading-none">₹{totals.netAmount.toFixed(2)}</span>
            </div>
          </div>

          {/* Save Buttons */}
          <div className="flex items-center gap-2 ml-1">
            <button 
              onClick={() => handleSave(false)} 
              disabled={loading || cart.length === 0} 
              className="px-4 py-2.5 bg-dark-900 hover:bg-white/5 border border-white/10 text-slate-200 rounded font-bold text-[13px] shadow-inner disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              title="Save Bill [Ctrl+S]"
            >
              {loading ? 'Saving...' : 'Save Only'}
            </button>
            <button 
              onClick={() => handleSave(true)} 
              disabled={loading || cart.length === 0} 
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-black text-[13px] shadow-md disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              title="Save & Print Invoice [F10]"
            >
              {loading ? 'Saving...' : 'Save & Print'}
            </button>
          </div>

        </div>
      </div>

      {/* 5. Bottom Status Bar */}
      <div className="bg-dark-900 border-t border-white/5 px-4 py-1 flex items-center justify-between text-[11px] text-slate-500 flex-shrink-0 select-none font-mono">
        <div className="flex items-center gap-4">
          <span>OPERATOR: <span className="text-slate-300 font-bold">Administrator</span></span>
          <span className="text-white/10">|</span>
          <span>COUNTER: <span className="text-slate-300 font-bold">MAIN COUNTER</span></span>
          <span className="text-white/10">|</span>
          <span>BILL STATUS: <span className={`font-bold ${cart.length > 0 ? 'text-emerald-400' : 'text-slate-500'}`}>{cart.length > 0 ? 'ACTIVE CART' : 'NEW BILL'}</span></span>
        </div>
        
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5 text-slate-400 font-semibold">
            <Clock size={11} />
            {currentTime.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} {currentTime.toLocaleTimeString('en-IN', { hour12: false })}
          </span>
          <span className="text-white/10">|</span>
          <span>v1.0.0 (CoreG1 Enterprise)</span>
        </div>
      </div>

      {/* 6. Inline Customer Form Modal */}
      <InlinePartyForm
        isOpen={showCustomerForm}
        onClose={() => {
          setShowCustomerForm(false);
          setTimeout(() => searchInputRef.current?.focus(), 50);
        }}
        type="customer"
        onSuccess={(newCustomer) => {
          setCustomers(prev => [...prev, newCustomer]);
          setSelectedCustomer(newCustomer);
          loadCustomerHistory(newCustomer.id);
          loadCustomers();
          setShowCustomerForm(false);
          setTimeout(() => searchInputRef.current?.focus(), 50);
        }}
      />
    </div>
  );
}
