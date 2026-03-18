import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Save, X } from 'lucide-react';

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
      alert('Failed to save product');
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
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gradient mb-2">
          {id ? 'Edit Product' : 'Add New Product'}
        </h1>
        <p className="text-dark-400">Fill in the product details below</p>
      </div>

      {/* Form */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="card"
      >
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">
                Product Code *
              </label>
              <input
                type="text"
                name="code"
                value={formData.code}
                onChange={handleChange}
                required
                className="input w-full"
                placeholder="e.g., MED001"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">
                Product Name *
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                className="input w-full"
                placeholder="e.g., Paracetamol 500mg"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">
                Category
              </label>
              <input
                type="text"
                name="category"
                value={formData.category}
                onChange={handleChange}
                className="input w-full"
                placeholder="e.g., Tablets"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">
                Manufacturer
              </label>
              <input
                type="text"
                name="manufacturer"
                value={formData.manufacturer}
                onChange={handleChange}
                className="input w-full"
                placeholder="e.g., ABC Pharma"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">
                Unit
              </label>
              <select
                name="unit"
                value={formData.unit}
                onChange={handleChange}
                className="input w-full"
              >
                <option value="PCS">Pieces</option>
                <option value="BOX">Box</option>
                <option value="STRIP">Strip</option>
                <option value="BTL">Bottle</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">
                MRP *
              </label>
              <input
                type="number"
                step="0.01"
                name="mrp"
                value={formData.mrp}
                onChange={handleChange}
                required
                className="input w-full"
                placeholder="0.00"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">
                Purchase Rate *
              </label>
              <input
                type="number"
                step="0.01"
                name="purchase_rate"
                value={formData.purchase_rate}
                onChange={handleChange}
                required
                className="input w-full"
                placeholder="0.00"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">
                Sale Rate *
              </label>
              <input
                type="number"
                step="0.01"
                name="sale_rate"
                value={formData.sale_rate}
                onChange={handleChange}
                required
                className="input w-full"
                placeholder="0.00"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">
                GST Rate (%)
              </label>
              <select
                name="gst_rate"
                value={formData.gst_rate}
                onChange={handleChange}
                className="input w-full"
              >
                <option value="0">0%</option>
                <option value="5">5%</option>
                <option value="12">12%</option>
                <option value="18">18%</option>
                <option value="28">28%</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">
                Reorder Level
              </label>
              <input
                type="number"
                name="reorder_level"
                value={formData.reorder_level}
                onChange={handleChange}
                className="input w-full"
                placeholder="10"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">
                HSN Code
              </label>
              <input
                type="text"
                name="hsn_code"
                value={formData.hsn_code}
                onChange={handleChange}
                className="input w-full"
                placeholder="e.g., 300490"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-dark-200 mb-2">
                UQC (Unit Quantity Code)
              </label>
              <select
                name="uqc"
                value={formData.uqc}
                onChange={handleChange}
                className="input w-full"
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

          {/* Actions */}
          <div className="flex items-center gap-4 pt-4 border-t border-white/10">
            <button
              type="submit"
              disabled={loading}
              className="btn-primary flex items-center gap-2"
            >
              <Save size={20} />
              {loading ? 'Saving...' : 'Save Product'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/products')}
              className="btn-secondary flex items-center gap-2"
            >
              <X size={20} />
              Cancel
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
