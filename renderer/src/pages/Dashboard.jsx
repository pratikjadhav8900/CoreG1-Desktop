import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  TrendingUp, 
  Package, 
  AlertTriangle, 
  Calendar,
  DollarSign,
  ShoppingCart,
  Users,
  ArrowUp,
  ArrowDown
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';

export default function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    todaySales: 0,
    todayCredit: 0,
    monthSales: 0,
    lowStockCount: 0,
    expiringCount: 0
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      if (window.electronAPI) {
        const data = await window.electronAPI.dashboard.getStats();
        setStats(data);
      }
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const statCards = [
    {
      title: 'Today\'s Sales',
      value: `₹${stats.todaySales.toLocaleString()}`,
      icon: DollarSign,
      color: 'from-emerald-600 to-emerald-700',
      change: '+12.5%',
      trend: 'up'
    },
    {
      title: 'Today\'s Credit',
      value: `₹${stats.todayCredit.toLocaleString()}`,
      icon: DollarSign,
      color: 'from-amber-600 to-amber-700',
      change: stats.todayCredit > 0 ? 'Pending' : 'All Clear',
      trend: stats.todayCredit > 0 ? 'down' : 'up',
      onClick: () => navigate('/credit-sales')
    },
    {
      title: 'Month Sales',
      value: `₹${stats.monthSales.toLocaleString()}`,
      icon: TrendingUp,
      color: 'from-blue-600 to-blue-700',
      change: '+8.2%',
      trend: 'up'
    },
    {
      title: 'Low Stock Items',
      value: stats.lowStockCount,
      icon: Package,
      color: 'from-amber-600 to-amber-700',
      change: stats.lowStockCount > 0 ? 'Action Required' : 'All Good',
      trend: stats.lowStockCount > 0 ? 'down' : 'up'
    },
    {
      title: 'Expiring Soon',
      value: stats.expiringCount,
      icon: AlertTriangle,
      color: 'from-red-600 to-red-700',
      change: stats.expiringCount > 0 ? 'Check Inventory' : 'All Good',
      trend: stats.expiringCount > 0 ? 'down' : 'up'
    }
  ];

  // Sample chart data
  const salesData = [
    { name: 'Mon', sales: 4000 },
    { name: 'Tue', sales: 3000 },
    { name: 'Wed', sales: 5000 },
    { name: 'Thu', sales: 4500 },
    { name: 'Fri', sales: 6000 },
    { name: 'Sat', sales: 7000 },
    { name: 'Sun', sales: 5500 },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-12 h-12 border-4 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gradient mb-2">Dashboard</h1>
        <p className="text-dark-400">Welcome back! Here's what's happening today.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={stat.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className={`card-hover ${stat.onClick ? 'cursor-pointer' : ''}`}
              onClick={stat.onClick}
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-dark-400 text-sm mb-1">{stat.title}</p>
                  <h3 className="text-2xl font-bold text-white mb-2">{stat.value}</h3>
                  <div className="flex items-center gap-1 text-sm">
                    {stat.trend === 'up' ? (
                      <ArrowUp size={16} className="text-emerald-500" />
                    ) : (
                      <ArrowDown size={16} className="text-red-500" />
                    )}
                    <span className={stat.trend === 'up' ? 'text-emerald-500' : 'text-red-500'}>
                      {stat.change}
                    </span>
                  </div>
                </div>
                <div className={`p-3 rounded-lg bg-gradient-to-r ${stat.color}`}>
                  <Icon size={24} className="text-white" />
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Sales Chart */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="card"
        >
          <h3 className="text-lg font-semibold text-white mb-4">Weekly Sales</h3>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={salesData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="name" stroke="#94a3b8" />
              <YAxis stroke="#94a3b8" />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: '#1e293b', 
                  border: '1px solid #334155',
                  borderRadius: '8px'
                }}
              />
              <Bar dataKey="sales" fill="url(#colorGradient)" radius={[8, 8, 0, 0]} />
              <defs>
                <linearGradient id="colorGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8b5cf6" stopOpacity={1} />
                  <stop offset="100%" stopColor="#6d28d9" stopOpacity={1} />
                </linearGradient>
              </defs>
            </BarChart>
          </ResponsiveContainer>
        </motion.div>

        {/* Trend Chart */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="card"
        >
          <h3 className="text-lg font-semibold text-white mb-4">Sales Trend</h3>
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={salesData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="name" stroke="#94a3b8" />
              <YAxis stroke="#94a3b8" />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: '#1e293b', 
                  border: '1px solid #334155',
                  borderRadius: '8px'
                }}
              />
              <Line 
                type="monotone" 
                dataKey="sales" 
                stroke="#8b5cf6" 
                strokeWidth={3}
                dot={{ fill: '#8b5cf6', r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </motion.div>
      </div>

      {/* Quick Actions */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
        className="card"
      >
        <h3 className="text-lg font-semibold text-white mb-4">Quick Actions</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <button 
            onClick={() => navigate('/sales/new')}
            className="btn-primary flex items-center justify-center gap-2"
          >
            <ShoppingCart size={20} />
            New Sale
          </button>
          <button 
            onClick={() => navigate('/products/new')}
            className="btn-secondary flex items-center justify-center gap-2"
          >
            <Package size={20} />
            Add Product
          </button>
          <button 
            onClick={() => navigate('/customers/new')}
            className="btn-secondary flex items-center justify-center gap-2"
          >
            <Users size={20} />
            Add Customer
          </button>
          <button 
            onClick={() => navigate('/reports')}
            className="btn-secondary flex items-center justify-center gap-2"
          >
            <Calendar size={20} />
            View Reports
          </button>
        </div>
      </motion.div>
    </div>
  );
}
