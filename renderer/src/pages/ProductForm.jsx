import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Save, X, Package, DollarSign, Percent, FileText } from 'lucide-react';

export default function ProductForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    code: '',
    name: '',
    category: '',
    manufacturer: '',
    unit: 'PCS',
    alternative_unit: '',
    conversion_factor: 1,
    mrp: '',
    purchase_rate: '',
    sale_rate: '',
    gst_rate: '12',
    reorder_level: '10',
    hsn_code: '',
    uqc: 'NOS'
  });

  useEffect(() => {
    if (id) {
      loadProduct();
    } else {
      loadNextCode();
    }
  }, [id]);

  const loadNextCode = async () => {
    try {
      const nextCode = await window.electronAPI.products.getNextCode();
      setFormData(prev => ({ ...prev, code: nextCode }));
    } catch (error) {
      console.error('Failed to load next code:', error);
    }
  };

  const loadProduct = async () => {
    try {
      const product = await window.electronAPI.products.getById(parseInt(id));
      if (product) {
        setFormData(product);
      }
    } catch (error) {
      console.error('Failed to load product:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Comprehensive Textbox Validations
    if (!formData.code || !formData.code.trim()) {
      alert('Product Code is required');
      return;
    }
    if (!formData.name || !formData.name.trim()) {
      alert('Product Name is required');
      return;
    }
    if (!formData.hsn_code || !formData.hsn_code.trim()) {
      alert('HSN Code is required');
      return;
    }
    if (formData.mrp === '' || isNaN(formData.mrp) || parseFloat(formData.mrp) < 0) {
      alert('Please enter a valid non-negative MRP');
      return;
    }
    if (formData.purchase_rate === '' || isNaN(formData.purchase_rate) || parseFloat(formData.purchase_rate) < 0) {
      alert('Please enter a valid non-negative Purchase Rate');
      return;
    }
    if (formData.sale_rate === '' || isNaN(formData.sale_rate) || parseFloat(formData.sale_rate) < 0) {
      alert('Please enter a valid non-negative Sale Rate');
      return;
    }
    if (formData.reorder_level !== '' && (isNaN(formData.reorder_level) || parseInt(formData.reorder_level) < 0)) {
      alert('Reorder level must be a non-negative number');
      return;
    }
    if (formData.alternative_unit && (formData.conversion_factor === '' || isNaN(formData.conversion_factor) || parseFloat(formData.conversion_factor) <= 0)) {
      alert('Please enter a valid positive conversion factor');
      return;
    }

    setLoading(true);

    try {
      if (id) {
        await window.electronAPI.products.update(parseInt(id), formData);
      } else {
        await window.electronAPI.products.create(formData);
      }
      navigate('/products');
    } catch (error) {
      console.error('Failed to save product:', error);
      alert('Failed to save product: ' + (error.message || error));
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  return (
    <div className="flex flex-col space-y-4 min-h-[calc(100vh-80px)]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-2.5">
        <div>
          <h1 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-0.5">
            {id ? 'Edit Product' : 'Add New Product'}
          </h1>
          <p className="text-[10px] text-slate-500 dark:text-dark-400">
            {id ? 'Update product pricing, stock parameters, and UOM settings' : 'Define new SKU profile, barcode catalog, and pricing rates'}
          </p>
        </div>
        <div className="flex gap-2">
          <button 
            type="button" 
            onClick={() => navigate('/products')} 
            className="btn-secondary py-1.5 px-3 shadow-sm flex items-center gap-1.5 text-xs text-slate-300 hover:bg-white/5 border border-white/10"
          >
            <X size={14} />
            Cancel
          </button>
          <button 
            type="button" 
            onClick={handleSubmit} 
            disabled={loading} 
            className="btn-primary py-1.5 px-3.5 flex items-center gap-1.5 text-xs font-semibold"
          >
            <Save size={14} />
            {loading ? 'Saving...' : (id ? 'Update Product' : 'Save Product')}
          </button>
        </div>
      </div>

      {/* Form Card */}
      <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="card p-4">
        <form onSubmit={handleSubmit} className="space-y-4">
          
          {/* Section 1: Basic details */}
          <div>
            <h3 className="text-xs font-black text-white uppercase tracking-wider mb-3 pb-1 border-b border-white/5 flex items-center gap-1.5">
              <Package size={13} className="text-primary-400" />
              Product Profile
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                  Product Code *
                </label>
                <input
                  type="text"
                  name="code"
                  value={formData.code}
                  onChange={handleChange}
                  required
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white font-mono focus:border-primary-500"
                  placeholder="e.g., PRD001"
                  autoFocus
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                  Product Name *
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white focus:border-primary-500 font-bold"
                  placeholder="e.g., Paracetamol 650mg"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                  HSN Code *
                </label>
                <input
                  type="text"
                  name="hsn_code"
                  value={formData.hsn_code}
                  onChange={handleChange}
                  required
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white font-mono focus:border-primary-500"
                  placeholder="e.g., 3004"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                  Manufacturer / Brand
                </label>
                <input
                  type="text"
                  name="manufacturer"
                  value={formData.manufacturer}
                  onChange={handleChange}
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white focus:border-primary-500"
                  placeholder="e.g., Cipla Ltd"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                  Category
                </label>
                <input
                  type="text"
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white focus:border-primary-500"
                  placeholder="e.g., Tablets"
                />
              </div>
            </div>
          </div>

          {/* Section 2: UOM & Unit Settings */}
          <div className="pt-2">
            <h3 className="text-xs font-black text-white uppercase tracking-wider mb-3 pb-1 border-b border-white/5 flex items-center gap-1.5">
              <FileText size={13} className="text-primary-400" />
              Units of Measurement (UOM)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                  Base Unit
                </label>
                <select
                  name="unit"
                  value={formData.unit}
                  onChange={handleChange}
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white focus:border-primary-500"
                >
                  <option value="PCS">Piece / Pc</option>
                  <option value="BOX">Box</option>
                  <option value="PKT">Packet</option>
                  <option value="DZN">Dozen</option>
                  <option value="KGS">Kg</option>
                  <option value="GMS">Gram</option>
                  <option value="LTR">Litre</option>
                  <option value="BTL">Bottle</option>
                  <option value="STRIP">Strip</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                  Alternative Unit
                </label>
                <select
                  name="alternative_unit"
                  value={formData.alternative_unit || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFormData({
                      ...formData,
                      alternative_unit: val,
                      conversion_factor: val ? formData.conversion_factor || 12 : 1
                    });
                  }}
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white focus:border-primary-500"
                >
                  <option value="">None (Base unit only)</option>
                  <option value="PCS">Piece / Pc</option>
                  <option value="BOX">Box</option>
                  <option value="PKT">Packet</option>
                  <option value="DZN">Dozen</option>
                  <option value="KGS">Kg</option>
                  <option value="GMS">Gram</option>
                  <option value="LTR">Litre</option>
                  <option value="BTL">Bottle</option>
                  <option value="STRIP">Strip</option>
                </select>
              </div>

              {formData.alternative_unit && (
                <div>
                  <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                    Conversion Factor *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    name="conversion_factor"
                    value={formData.conversion_factor || ''}
                    onChange={(e) => setFormData({ ...formData, conversion_factor: parseFloat(e.target.value) || '' })}
                    required
                    className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white focus:border-primary-500"
                    placeholder="e.g., 10 (base units per alt unit)"
                  />
                </div>
              )}

              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                  GST UQC Mapping
                </label>
                <select
                  name="uqc"
                  value={formData.uqc}
                  onChange={handleChange}
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white focus:border-primary-500"
                >
                  <option value="NOS">Numbers (NOS)</option>
                  <option value="BOX">Box (BOX)</option>
                  <option value="BTL">Bottle (BTL)</option>
                  <option value="STR">Strip (STR)</option>
                  <option value="PCS">Pieces (PCS)</option>
                  <option value="KGS">Kilograms (KGS)</option>
                  <option value="MLT">Millilitre (MLT)</option>
                  <option value="LTR">Litre (LTR)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 3: Pricing & Taxes */}
          <div className="pt-2">
            <h3 className="text-xs font-black text-white uppercase tracking-wider mb-3 pb-1 border-b border-white/5 flex items-center gap-1.5">
              <DollarSign size={13} className="text-primary-400" />
              Financial &amp; GST Setup
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                  MRP (₹) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  name="mrp"
                  value={formData.mrp}
                  onChange={handleChange}
                  required
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white font-bold focus:border-primary-500"
                  placeholder="0.00"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                  Purchase Rate (₹) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  name="purchase_rate"
                  value={formData.purchase_rate}
                  onChange={handleChange}
                  required
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white font-bold focus:border-primary-500"
                  placeholder="0.00"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                  Sale Rate (₹) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  name="sale_rate"
                  value={formData.sale_rate}
                  onChange={handleChange}
                  required
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white font-bold focus:border-primary-500"
                  placeholder="0.00"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider flex items-center gap-1">
                  <Percent size={11} className="text-dark-400" />
                  GST Rate
                </label>
                <select
                  name="gst_rate"
                  value={formData.gst_rate}
                  onChange={handleChange}
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white focus:border-primary-500"
                >
                  <option value="0">0% (Nil Rated)</option>
                  <option value="5">5%</option>
                  <option value="12">12%</option>
                  <option value="18">18%</option>
                  <option value="28">28%</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 4: Safety Stock */}
          <div className="pt-2">
            <h3 className="text-xs font-black text-white uppercase tracking-wider mb-3 pb-1 border-b border-white/5 flex items-center gap-1.5">
              <Package size={13} className="text-primary-400" />
              Safety Stock Threshold
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-dark-300 mb-1 uppercase tracking-wider">
                  Reorder Level (Units)
                </label>
                <input
                  type="number"
                  min="0"
                  name="reorder_level"
                  value={formData.reorder_level}
                  onChange={handleChange}
                  className="input py-1.5 px-3 text-xs w-full bg-dark-800 border-white/10 text-white focus:border-primary-500"
                  placeholder="10"
                />
              </div>
            </div>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
