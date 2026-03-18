import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Search, Edit, Trash2, Users, Eye } from 'lucide-react';

export default function CustomerList() {
  const [customers, setCustomers] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadCustomers();
  }, []);

  const loadCustomers = async () => {
    try {
      const data = await window.electronAPI.customers.getAll({ search: searchTerm });
      setCustomers(data || []);
    } catch (error) {
      console.error('Failed to load customers:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (confirm('Are you sure you want to delete this customer?')) {
      try {
        await window.electronAPI.customers.delete(id);
        loadCustomers();
      } catch (error) {
        console.error('Failed to delete customer:', error);
        alert('Failed to delete customer');
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gradient mb-2">Customers</h1>
          <p className="text-slate-500 dark:text-dark-400">Manage customer database</p>
        </div>
        <Link to="/customers/new" className="btn-primary flex items-center gap-2">
          <Plus size={20} />
          Add Customer
        </Link>
      </div>

      {/* Search */}
      <div className="card shadow-lg">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 dark:text-dark-400" size={20} />
          <input
            type="text"
            placeholder="Search customers by name or phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyUp={(e) => e.key === 'Enter' && loadCustomers()}
            className="input pl-10 w-full"
          />
        </div>
      </div>

      {/* Customers Table */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-12 h-12 border-4 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : customers.length === 0 ? (
          <div className="text-center py-12">
            <Users size={48} className="mx-auto text-dark-600 mb-4" />
            <p className="text-dark-400">No customers found</p>
          </div>
        ) : (
          <div className="overflow-x-auto custom-scrollbar">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Email</th>
                  <th>City</th>
                  <th>Credit Limit</th>
                  <th>Balance</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((customer) => (
                  <tr key={customer.id}>
                    <td className="font-bold text-slate-800 dark:text-white">{customer.name}</td>
                    <td>{customer.phone || '-'}</td>
                    <td className="text-slate-500 dark:text-dark-300">{customer.email || '-'}</td>
                    <td>{customer.city || '-'}</td>
                    <td className="text-slate-500 dark:text-dark-300 font-medium">₹{customer.credit_limit?.toFixed(2) || '0.00'}</td>
                    <td className={customer.current_balance > 0 ? 'text-red-600 dark:text-red-400 font-black' : 'text-emerald-600 dark:text-emerald-400 font-bold'}>
                      ₹{customer.current_balance?.toFixed(2) || '0.00'}
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/customers/edit/${customer.id}`}
                          className="p-2 rounded-lg hover:bg-primary-500/10 dark:hover:bg-white/5 text-primary-600 dark:text-primary-400 transition-colors"
                        >
                          <Edit size={18} />
                        </Link>
                        <button
                          onClick={() => handleDelete(customer.id)}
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
