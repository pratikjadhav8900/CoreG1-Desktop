import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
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
  ArrowDown,
  RefreshCw,
  Store
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell, Legend } from 'recharts';

const BRAND_COLORS = ['#8b5cf6','#06b6d4','#10b981','#f59e0b','#ef4444','#6366f1','#ec4899','#14b8a6','#f97316','#84cc16'];

export default function Dashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const [stats, setStats] = useState({
    todaySales: 0,
    todayCredit: 0,
    todayProfit: 0,
    monthSales: 0,
    yearSales: 0,
    totalStockWorth: 0,
    lowStockCount: 0,
    expiringCount: 0,
    monthlyTarget: 100000,
    yearlyTarget: 1200000
  });
  const [chartData, setChartData] = useState([]);
  const [brandView, setBrandView] = useState('month'); // 'month' or 'year'
  const [brandData, setBrandData] = useState({ monthBrand: [], yearBrand: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, [location]);

  const loadDashboardData = async () => {
    try {
      if (window.electronAPI) {
        const [statsData, salesData, brandSalesData] = await Promise.all([
          window.electronAPI.dashboard.getStats(),
          window.electronAPI.dashboard.getSalesChart('7days'),
          window.electronAPI.dashboard.getBrandSales()
        ]);
        
        setStats(statsData);
        setBrandData(brandSalesData);
        
        const last7Days = [...Array(7)].map((_, i) => {
          const d = new Date();
          d.setDate(d.getDate() - (6 - i));
          return d.toISOString().split('T')[0];
        });

        const formattedChartData = last7Days.map(dateStr => {
          const dayData = salesData.find(d => d.date === dateStr);
          return {
            name: new Date(dateStr).toLocaleDateString('en-IN', { weekday: 'short' }),
            sales: dayData ? dayData.amount : 0,
            date: dateStr
          };
        });
        setChartData(formattedChartData);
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
      icon: ShoppingCart,
      color: 'from-blue-500/20 to-blue-600/20 text-blue-600 dark:text-blue-400',
      change: stats.todaySales > 0 ? 'Active' : 'No Sales yet',
      trend: 'up'
    },
    {
      title: 'Today\'s Profit',
      value: `₹${stats.todayProfit.toLocaleString()}`,
      icon: DollarSign,
      color: 'from-emerald-500/20 to-emerald-600/20 text-emerald-600 dark:text-emerald-400',
      change: `Margin: ${stats.todaySales > 0 ? Math.round((stats.todayProfit / stats.todaySales) * 100) : 0}%`,
      trend: stats.todayProfit > 0 ? 'up' : 'down'
    },
    {
      title: 'Monthly Target',
      value: `₹${Number(stats.monthlyTarget).toLocaleString()}`,
      icon: TrendingUp,
      color: 'from-indigo-500/20 to-indigo-600/20 text-indigo-600 dark:text-indigo-400',
      change: `Sales: ₹${stats.monthSales.toLocaleString()} (${Math.round((stats.monthSales / stats.monthlyTarget) * 100)}%)`,
      trend: 'up'
    },
    {
      title: 'Yearly Target',
      value: `₹${Number(stats.yearlyTarget).toLocaleString()}`,
      icon: Calendar,
      color: 'from-violet-500/20 to-violet-600/20 text-violet-600 dark:text-violet-400',
      change: `Sales: ₹${stats.yearSales.toLocaleString()} (${Math.round((stats.yearSales / stats.yearlyTarget) * 100)}%)`,
      trend: 'up'
    },
    {
      title: 'Stock Worth',
      value: `₹${stats.totalStockWorth.toLocaleString()}`,
      icon: Package,
      color: 'from-amber-500/20 to-amber-600/20 text-amber-600 dark:text-amber-400',
      change: 'Total Investment',
      trend: 'up'
    },
    {
      title: 'Today\'s Credit',
      value: `₹${stats.todayCredit.toLocaleString()}`,
      icon: Users,
      color: 'from-orange-500/20 to-orange-600/20 text-orange-600 dark:text-orange-400',
      change: stats.todayCredit > 0 ? 'Pending' : 'All Clear',
      trend: stats.todayCredit > 0 ? 'down' : 'up',
      onClick: () => navigate('/credit-sales')
    },
    {
      title: 'Low Stock',
      value: stats.lowStockCount,
      icon: Package,
      color: 'from-red-500/20 to-red-600/20 text-red-600 dark:text-red-400',
      change: stats.lowStockCount > 0 ? 'Action Reqd' : 'All Good',
      trend: stats.lowStockCount > 0 ? 'down' : 'up',
      onClick: () => navigate('/inventory')
    },
    {
      title: 'Expiring Soon',
      value: stats.expiringCount,
      icon: AlertTriangle,
      color: 'from-rose-500/20 to-rose-600/20 text-rose-600 dark:text-rose-400',
      change: stats.expiringCount > 0 ? 'Expiring (30d)' : 'All Good',
      trend: stats.expiringCount > 0 ? 'down' : 'up',
      onClick: () => navigate('/inventory')
    }
  ];

  const activeBrandData = brandView === 'month' ? brandData.monthBrand : brandData.yearBrand;
  const totalBrandSales = activeBrandData.reduce((s, b) => s + b.total_sales, 0);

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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gradient mb-2">Dashboard</h1>
          <p className="text-slate-500 dark:text-dark-400">Welcome back! Here's what's happening today.</p>
        </div>
        <button
          onClick={loadDashboardData}
          disabled={loading}
          className="p-3 rounded-xl bg-white dark:bg-dark-700/50 hover:bg-slate-50 dark:hover:bg-dark-700 border border-slate-200 dark:border-white/10 hover:border-primary-500/50 transition-all duration-300 group shadow-sm"
          title="Refresh Dashboard"
        >
          <RefreshCw 
            size={20} 
            className={`text-slate-400 dark:text-dark-300 group-hover:text-primary-500 transition-colors ${loading ? 'animate-spin' : ''}`}
          />
        </button>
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
                  <p className="text-slate-500 dark:text-dark-400 text-sm font-medium mb-1">{stat.title}</p>
                  <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">{stat.value}</h3>
                  <div className="flex items-center gap-1 text-sm font-semibold">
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
                <div className={`p-3 rounded-2xl bg-gradient-to-br ${stat.color.split(' ')[0]} ${stat.color.split(' ')[1]}`}>
                  <Icon size={24} className={stat.color.split(' ').slice(2).join(' ')} />
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weekly Sales Chart */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="card shadow-xl"
        >
          <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-6">Weekly Sales</h3>
          <ResponsiveContainer width="100%" height={250}>
            {chartData.length > 0 ? (
              <BarChart data={chartData}>
                <defs>
                  <linearGradient id="colorGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8b5cf6" stopOpacity={1} />
                    <stop offset="100%" stopColor="#6d28d9" stopOpacity={1} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="name" stroke="#94a3b8" axisLine={false} tickLine={false} />
                <YAxis stroke="#94a3b8" axisLine={false} tickLine={false} />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: 'var(--tooltip-bg, #fff)', 
                    color: 'var(--tooltip-text, #1e293b)',
                    backdropFilter: 'blur(8px)',
                    border: '1px solid var(--tooltip-border, rgba(0,0,0,0.1))',
                    borderRadius: '12px',
                    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)'
                  }}
                  itemStyle={{ color: '#8b5cf6' }}
                  cursor={{ fill: 'rgba(139, 92, 246, 0.05)' }}
                  formatter={(value) => [`₹${value.toLocaleString()}`, 'Sales']}
                />
                <Bar dataKey="sales" fill="url(#colorGradient)" radius={[6, 6, 0, 0]} barSize={30} />
              </BarChart>
            ) : (
              <div className="flex items-center justify-center h-full text-slate-400">No data available for this week</div>
            )}
          </ResponsiveContainer>
        </motion.div>

        {/* Sales Trend */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="card shadow-xl"
        >
          <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-6">Sales Trend</h3>
          <ResponsiveContainer width="100%" height={250}>
            {chartData.length > 0 ? (
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="name" stroke="#94a3b8" axisLine={false} tickLine={false} />
                <YAxis stroke="#94a3b8" axisLine={false} tickLine={false} />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: 'var(--tooltip-bg, #fff)', 
                    color: 'var(--tooltip-text, #1e293b)',
                    backdropFilter: 'blur(8px)',
                    border: '1px solid var(--tooltip-border, rgba(0,0,0,0.1))',
                    borderRadius: '12px',
                    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)'
                  }}
                  itemStyle={{ color: '#8b5cf6' }}
                  formatter={(value) => [`₹${value.toLocaleString()}`, 'Sales']}
                />
                <Line 
                  type="monotone" 
                  dataKey="sales" 
                  stroke="#8b5cf6" 
                  strokeWidth={3}
                  dot={{ fill: '#8b5cf6', r: 4, strokeWidth: 2, stroke: '#fff' }}
                  activeDot={{ r: 6, strokeWidth: 0 }}
                />
              </LineChart>
            ) : (
              <div className="flex items-center justify-center h-full text-dark-500">No data available for trend</div>
            )}
          </ResponsiveContainer>
        </motion.div>
      </div>

      {/* Brand-wise Sales Section */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
        className="card shadow-xl"
      >
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-gradient-to-br from-purple-500/20 to-indigo-500/20">
              <Store size={20} className="text-purple-500" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-800 dark:text-white">Brand-wise Sales</h3>
              <p className="text-xs text-slate-500 dark:text-dark-400">Sales by supplier / party</p>
            </div>
          </div>
          {/* Toggle month/year */}
          <div className="flex gap-2">
            <button
              onClick={() => setBrandView('month')}
              className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all ${brandView === 'month' ? 'bg-primary-600 text-white' : 'bg-dark-700/50 text-dark-300 hover:bg-dark-700'}`}
            >
              This Month
            </button>
            <button
              onClick={() => setBrandView('year')}
              className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all ${brandView === 'year' ? 'bg-primary-600 text-white' : 'bg-dark-700/50 text-dark-300 hover:bg-dark-700'}`}
            >
              This Year
            </button>
          </div>
        </div>

        {activeBrandData.length === 0 ? (
          <div className="text-center py-12 text-slate-400 dark:text-dark-500">
            <Store size={40} className="mx-auto mb-3 opacity-30" />
            <p>No brand sales data yet. Start making sales linked to purchase orders!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Bar Chart */}
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={activeBrandData} layout="vertical" margin={{ left: 20, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
                <XAxis type="number" stroke="#94a3b8" axisLine={false} tickLine={false}
                  tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} />
                <YAxis type="category" dataKey="brand" stroke="#94a3b8" axisLine={false} tickLine={false} width={100}
                  tick={{ fontSize: 12 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                  formatter={(v) => [`₹${Number(v).toLocaleString()}`, 'Sales']}
                />
                <Bar dataKey="total_sales" radius={[0, 6, 6, 0]} barSize={20}>
                  {activeBrandData.map((_, i) => (
                    <Cell key={i} fill={BRAND_COLORS[i % BRAND_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>

            {/* Table */}
            <div className="overflow-y-auto max-h-72 space-y-2">
              {activeBrandData.map((b, i) => {
                const pct = totalBrandSales > 0 ? Math.round((b.total_sales / totalBrandSales) * 100) : 0;
                return (
                  <div key={b.brand} className="flex items-center gap-3 p-3 rounded-xl bg-dark-700/30 hover:bg-dark-700/50 transition-colors">
                    <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: BRAND_COLORS[i % BRAND_COLORS.length] }} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{b.brand}</p>
                      <p className="text-xs text-dark-400">{b.total_qty} units sold</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-sm font-bold text-white">₹{Number(b.total_sales).toLocaleString()}</p>
                      <div className="flex items-center gap-1">
                        <div className="w-16 h-1.5 rounded-full bg-dark-600 overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${pct}%`, background: BRAND_COLORS[i % BRAND_COLORS.length] }} />
                        </div>
                        <span className="text-xs text-dark-400">{pct}%</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </motion.div>

      {/* Quick Actions */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.7 }}
        className="card shadow-xl"
      >
        <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-6">Quick Actions</h3>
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
