import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Search, Edit, Trash2, Package } from 'lucide-react';

export default function ProductList() {
  const [products, setProducts] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadProducts();
  }, []);

  const loadProducts = async () => {
    try {
      if (window.electronAPI) {
        const data = await window.electronAPI.products.getAll({ search: searchTerm });
        setProducts(data);
      }
    } catch (error) {
      console.error('Failed to load products:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (confirm('Are you sure you want to delete this product?')) {
      try {
        await window.electronAPI.products.delete(id);
        loadProducts();
      } catch (error) {
        console.error('Failed to delete product:', error);
        alert('Failed to delete product');
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gradient mb-2">Products</h1>
          <p className="text-slate-500 dark:text-dark-400">Manage your product inventory</p>
        </div>
        <Link to="/products/new" className="btn-primary flex items-center gap-2">
          <Plus size={20} />
          Add Product
        </Link>
      </div>

      {/* Search */}
      <div className="card shadow-lg">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 dark:text-dark-400" size={20} />
          <input
            type="text"
            placeholder="Search products by name or code..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyUp={(e) => e.key === 'Enter' && loadProducts()}
            className="input pl-10 w-full"
          />
        </div>
      </div>

      {/* Products Table */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="card overflow-hidden"
      >
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-12 h-12 border-4 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-12">
            <Package size={48} className="mx-auto text-dark-600 mb-4" />
            <p className="text-dark-400">No products found</p>
          </div>
        ) : (
          <div className="overflow-x-auto custom-scrollbar">
            <table className="table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>HSN</th>
                  <th>Name</th>
                  <th>Category</th>
                  <th>MRP</th>
                  <th>Sale Rate</th>
                  <th>Stock</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id}>
                    <td className="font-mono">{product.code}</td>
                    <td className="text-sm text-dark-400">{product.hsn_code || '-'}</td>
                    <td className="font-medium">{product.name}</td>
                    <td>{product.category || '-'}</td>
                    <td>₹{product.mrp?.toFixed(2)}</td>
                    <td>₹{product.sale_rate?.toFixed(2)}</td>
                    <td>
                      <span className="badge badge-info">Check Inventory</span>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/products/edit/${product.id}`}
                          className="p-2 rounded-lg hover:bg-primary-500/10 dark:hover:bg-white/5 text-primary-600 dark:text-primary-400 transition-colors"
                        >
                          <Edit size={18} />
                        </Link>
                        <button
                          onClick={() => handleDelete(product.id)}
                          className="p-2 rounded-lg hover:bg-red-500/10 dark:hover:bg-white/5 text-red-600 dark:text-red-400 transition-colors"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </motion.div>
    </div>
  );
}
