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
        const data = await window.electronAPI.products.getWithInventory({ search: searchTerm });
        setProducts(data || []);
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
    <div className="flex flex-col space-y-4 min-h-[calc(100vh-80px)]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-2.5">
        <div>
          <h1 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-0.5">Products</h1>
          <p className="text-[10px] text-slate-500 dark:text-dark-400">Manage products, pricing and stock levels</p>
        </div>
        <Link 
          to="/products/new" 
          className="btn-primary py-1.5 px-3.5 flex items-center gap-1.5 text-xs font-semibold shrink-0"
        >
          <Plus size={14} />
          <span>Add Product</span>
        </Link>
      </div>

      {/* Search & Filter */}
      <div className="card p-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-dark-400" size={14} />
          <input
            type="text"
            placeholder="Search products by name, code, brand, or category..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyUp={(e) => e.key === 'Enter' && loadProducts()}
            className="input pl-9 pr-4 py-1.5 text-xs w-full bg-dark-800 border-white/10 text-white focus:border-primary-500"
          />
        </div>
      </div>

      {/* Products Table */}
      <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="card p-3 flex-grow">
        <div className="flex justify-between items-center mb-2.5">
          <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-wider">Product Catalog</h3>
          <span className="text-xs text-dark-400 bg-white/5 px-2 py-0.5 rounded">
            {products.length} Items
          </span>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-16">
            <Package size={40} className="mx-auto text-slate-200 dark:text-dark-600 mb-3" />
            <p className="text-slate-400 dark:text-dark-400 text-xs">No products found</p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-white/5 rounded-lg shadow-inner">
            <div className="overflow-y-auto max-h-[60vh] custom-scrollbar">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="sticky top-0 bg-dark-800 z-10 shadow border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs">Code</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs">HSN</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs">Product Name</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs">Brand/Mfg</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs">Category</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs text-right">MRP</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs text-right">Sale Rate</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs text-center">Stock Status</th>
                    <th className="px-3 py-2.5 font-semibold uppercase tracking-wider text-xs text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 bg-dark-900/35">
                  {products.map((product) => {
                    const isLow = product.total_stock !== undefined && product.total_stock <= (product.reorder_level || 10);
                    return (
                      <tr key={product.id} className="hover:bg-white/5 transition-colors">
                        <td className="px-2.5 py-1.5 font-mono text-primary-400">{product.code}</td>
                        <td className="px-2.5 py-1.5 text-slate-400 font-mono">{product.hsn_code || '-'}</td>
                        <td className="px-2.5 py-1.5 font-bold text-white max-w-[200px] truncate" title={product.name}>
                          {product.name}
                        </td>
                        <td className="px-2.5 py-1.5 text-slate-300 max-w-[120px] truncate" title={product.manufacturer}>
                          {product.manufacturer || '-'}
                        </td>
                        <td className="px-2.5 py-1.5 text-dark-300">{product.category || '-'}</td>
                        <td className="px-2.5 py-1.5 text-slate-300 text-right">₹{product.mrp?.toFixed(2)}</td>
                        <td className="px-2.5 py-1.5 text-slate-300 text-right">₹{product.sale_rate?.toFixed(2)}</td>
                        <td className="px-2.5 py-1.5 text-center">
                          <Link
                            to={`/inventory?search=${encodeURIComponent(product.code || product.name)}`}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold border inline-flex items-center gap-1 transition-all hover:scale-105 ${
                              isLow
                                ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                                : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            }`}
                            title="Click to view batch-wise stock in Inventory"
                          >
                            <Package size={10} />
                            {product.total_stock !== undefined ? `${product.total_stock} ${product.unit || 'PCS'}` : 'View Stock'}
                          </Link>
                        </td>
                        <td className="px-2.5 py-1.5 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <Link
                              to={`/products/edit/${product.id}`}
                              className="p-1 rounded hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
                              title="Edit Product"
                            >
                              <Edit size={14} />
                            </Link>
                            <button
                              onClick={() => handleDelete(product.id)}
                              className="p-1 rounded hover:bg-white/10 text-red-400 hover:text-red-300 transition-colors"
                              title="Delete Product"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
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
  );
}
