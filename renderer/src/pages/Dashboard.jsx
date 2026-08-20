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
  RefreshCw,
  Store
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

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
          const year = d.getFullYear();
          const month = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          return `${year}-${month}-${day}`;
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
      title: "Today's Sales",
      value: `₹${stats.todaySales.toLocaleString()}`,
      icon: ShoppingCart,
      color: 'text-blue-400',
      change: stats.todaySales > 0 ? 'Active' : 'No sales today'
    },
    {
      title: "Today's Profit",
      value: `₹${stats.todayProfit.toLocaleString()}`,
      icon: DollarSign,
      color: 'text-emerald-400',
      change: `Margin: ${stats.todaySales > 0 ? Math.round((stats.todayProfit / stats.todaySales) * 100) : 0}%`
    },
    {
      title: 'Monthly Target',
      value: `₹${Number(stats.monthlyTarget).toLocaleString()}`,
      icon: TrendingUp,
      color: 'text-blue-400',
      change: `Sales: ₹${stats.monthSales.toLocaleString()} (${Math.round((stats.monthSales / stats.monthlyTarget) * 100)}%)`
    },
    {
      title: 'Yearly Target',
      value: `₹${Number(stats.yearlyTarget).toLocaleString()}`,
      icon: Calendar,
      color: 'text-slate-400',
      change: `Sales: ₹${stats.yearSales.toLocaleString()} (${Math.round((stats.yearSales / stats.yearlyTarget) * 100)}%)`
    },
    {
      title: 'Stock Valuation',
      value: `₹${stats.totalStockWorth.toLocaleString()}`,
      icon: Package,
      color: 'text-amber-400',
      change: 'Total inventory investment'
    },
    {
      title: "Today's Credit",
      value: `₹${stats.todayCredit.toLocaleString()}`,
      icon: Users,
      color: stats.todayCredit > 0 ? 'text-amber-400' : 'text-slate-400',
      change: stats.todayCredit > 0 ? 'Receivable pending' : 'All clear',
      onClick: () => navigate('/credit-sales')
    },
    {
      title: 'Low Stock Items',
      value: stats.lowStockCount,
      icon: Package,
      color: stats.lowStockCount > 0 ? 'text-red-400' : 'text-slate-400',
      change: stats.lowStockCount > 0 ? 'Reorder needed' : 'Normal levels',
      onClick: () => navigate('/inventory')
    },
    {
      title: 'Expiring Batches',
      value: stats.expiringCount,
      icon: AlertTriangle,
      color: stats.expiringCount > 0 ? 'text-red-400' : 'text-slate-400',
      change: stats.expiringCount > 0 ? 'Action required' : 'No near-expiry',
      onClick: () => navigate('/inventory')
    }
  ];

  const activeBrandData = brandView === 'month' ? (brandData.monthBrand || []) : (brandData.yearBrand || []);
  const totalBrandSales = activeBrandData.reduce((sum, item) => sum + (item.total_sales || 0), 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="flex flex-col space-y-4 min-h-[calc(100vh-80px)]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-100">Control Center</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Enterprise inventory &amp; operations overview</p>
        </div>
        <button 
          onClick={loadDashboardData} 
          className="btn-secondary py-1.5 px-3 flex items-center gap-1.5 text-xs text-slate-300 hover:bg-white/5 border border-white/10 shrink-0"
        >
          <RefreshCw size={14} />
          <span>Refresh Data</span>
        </button>
      </div>

      {/* Grid of Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {statCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div
              key={idx}
              onClick={card.onClick}
              className={`card p-3.5 flex flex-col justify-between ${card.onClick ? 'cursor-pointer hover:border-slate-500/40 transition-colors' : ''}`}
            >
              <div className="flex justify-between items-start">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{card.title}</span>
                <Icon size={16} className={card.color} />
              </div>
              <div className="mt-3">
                <h3 className="text-2xl font-bold text-white font-mono">{card.value}</h3>
                <p className="text-xs text-slate-400 mt-0.5 truncate">{card.change}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Sales Trend Chart */}
        <div className="card p-4">
          <div className="flex justify-between items-center mb-3 pb-2 border-b border-white/[0.08]">
            <h3 className="text-sm font-semibold text-slate-200 uppercase tracking-wider">Weekly Revenue Trend</h3>
            <span className="text-xs text-slate-400">Last 7 days</span>
          </div>
          <div className="h-[220px]">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="name" stroke="#94a3b8" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis stroke="#94a3b8" tickLine={false} axisLine={false} tickFormatter={v => `₹${v}`} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#1e293b', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '6px', fontSize: 12, color: '#f1f5f9' }}
                    formatter={(v) => [`₹${Number(v).toLocaleString()}`, 'Sales']}
                  />
                  <Bar dataKey="sales" fill="#3b82f6" radius={[3, 3, 0, 0]} maxBarSize={38} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-slate-500 text-xs">No data available for trend</div>
            )}
          </div>
        </div>

        {/* Brand-wise Sales Chart */}
        <div className="card p-4">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/[0.08]">
            <h3 className="text-sm font-semibold text-slate-200 uppercase tracking-wider">Supplier Brand Distribution</h3>
            <div className="flex gap-1">
              <button
                onClick={() => setBrandView('month')}
                className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                  brandView === 'month' ? 'bg-blue-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'
                }`}
              >
                Month
              </button>
              <button
                onClick={() => setBrandView('year')}
                className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                  brandView === 'year' ? 'bg-blue-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'
                }`}
              >
                Year
              </button>
            </div>
          </div>

          {activeBrandData.length === 0 ? (
            <div className="text-center py-12 text-slate-500 text-xs">
              <Store size={28} className="mx-auto mb-2 opacity-30" />
              <p>No brand sales recorded for this period</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={activeBrandData.slice(0, 5)} layout="vertical" margin={{ top: 5, right: 15, left: 10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" horizontal={false} />
                    <XAxis type="number" stroke="#94a3b8" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                    <YAxis type="category" dataKey="brand" stroke="#94a3b8" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#cbd5e1' }} width={80} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#1e293b', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '6px', fontSize: 12, color: '#f1f5f9' }}
                      formatter={(v) => [`₹${Number(v).toLocaleString()}`, 'Total Sales']}
                    />
                    <Bar dataKey="total_sales" fill="#64748b" radius={[0, 3, 3, 0]} maxBarSize={20} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="overflow-y-auto max-h-[200px] space-y-1.5 custom-scrollbar pr-1">
                {activeBrandData.slice(0, 5).map((b) => {
                  const pct = totalBrandSales > 0 ? Math.round((b.total_sales / totalBrandSales) * 100) : 0;
                  return (
                    <div key={b.brand} className="flex items-center justify-between p-2 rounded bg-dark-900/40 border border-white/[0.04] text-xs">
                      <span className="font-medium text-slate-200 truncate max-w-[110px]">{b.brand}</span>
                      <span className="font-semibold text-slate-100 font-mono">₹{Number(b.total_sales).toLocaleString()} ({pct}%)</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Quick Access Actions */}
      <div className="card p-3.5">
        <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5">Quick Actions</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <button 
            onClick={() => navigate('/sales/new')}
            className="btn-primary py-2 px-3 flex items-center justify-center gap-2 text-xs font-semibold"
          >
            <ShoppingCart size={15} />
            <span>New Sale</span>
          </button>
          <button 
            onClick={() => navigate('/products/new')}
            className="btn-secondary py-2 px-3 flex items-center justify-center gap-2 text-xs text-slate-200 hover:bg-white/5 border border-white/10"
          >
            <Package size={15} />
            <span>Add Product</span>
          </button>
          <button 
            onClick={() => navigate('/customers/new')}
            className="btn-secondary py-2 px-3 flex items-center justify-center gap-2 text-xs text-slate-200 hover:bg-white/5 border border-white/10"
          >
            <Users size={15} />
            <span>Add Customer</span>
          </button>
          <button 
            onClick={() => navigate('/reports')}
            className="btn-secondary py-2 px-3 flex items-center justify-center gap-2 text-xs text-slate-200 hover:bg-white/5 border border-white/10"
          >
            <Calendar size={15} />
            <span>View Reports</span>
          </button>
        </div>
      </div>
    </div>
  );
}
