import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { 
  TrendingUp, 
  FileText, 
  Download, 
  Calendar, 
  DollarSign, 
  ShoppingCart, 
  ShoppingBag, 
  Package, 
  Save, 
  Store,
  RefreshCw 
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export default function Reports() {
  const [reportType, setReportType] = useState('sales');
  const [filters, setFilters] = useState({
    startDate: new Date(new Date().setDate(1)).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
    format: 'pdf'
  });
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({
    todaySales: 0,
    monthSales: 0,
    yearSales: 0
  });
  const [targets, setTargets] = useState({
    monthly: 100000,
    yearly: 1200000
  });
  const [savingTargets, setSavingTargets] = useState(false);

  // Brand-wise Reports State
  const [brandView, setBrandView] = useState('sales'); // 'sales' | 'stock'
  const [brandSalesData, setBrandSalesData] = useState([]);
  const [brandStockData, setBrandStockData] = useState([]);
  const [brandLoading, setBrandLoading] = useState(false);
  const [brandFilters, setBrandFilters] = useState({
    startDate: new Date(new Date().setDate(1)).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0]
  });

  useEffect(() => {
    loadStats();
    loadTargets();
    loadBrandReports();
  }, []);

  const loadStats = async () => {
    try {
      const data = await window.electronAPI.dashboard.getStats();
      setStats(data || { todaySales: 0, monthSales: 0, yearSales: 0 });
    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  };

  const loadTargets = async () => {
    try {
      const monthly = await window.electronAPI.settings.get('target_monthly');
      const yearly = await window.electronAPI.settings.get('target_yearly');
      setTargets({
        monthly: monthly ? parseFloat(monthly) : 100000,
        yearly: yearly ? parseFloat(yearly) : 1200000
      });
    } catch (error) {
      console.error('Failed to load targets:', error);
    }
  };

  const saveTargets = async () => {
    setSavingTargets(true);
    try {
      await window.electronAPI.settings.set('target_monthly', targets.monthly);
      await window.electronAPI.settings.set('target_yearly', targets.yearly);
      alert('Targets saved successfully!');
    } catch (error) {
      console.error('Failed to save targets:', error);
      alert('Failed to save targets.');
    } finally {
      setSavingTargets(false);
    }
  };

  const loadBrandReports = async () => {
    setBrandLoading(true);
    try {
      const [salesRes, stockRes] = await Promise.all([
        window.electronAPI.reports.brandSales(brandFilters),
        window.electronAPI.reports.brandStock()
      ]);
      setBrandSalesData(salesRes || []);
      setBrandStockData(stockRes || []);
    } catch (error) {
      console.error('Failed to load brand reports:', error);
    } finally {
      setBrandLoading(false);
    }
  };

  const reportTypes = [
    { id: 'sales', label: 'Sales Report', icon: ShoppingCart, description: 'Sales transactions & revenue list' },
    { id: 'purchases', label: 'Purchase Report', icon: ShoppingBag, description: 'Purchase orders and operational logs' },
    { id: 'inventory', label: 'Inventory Report', icon: Package, description: 'Stock levels, valuation & reorders' },
    { id: 'gst', label: 'GST Summary', icon: FileText, description: 'Basic CGST/SGST/IGST tax values' },
    { id: 'gstr1', label: 'GSTR-1 Return', icon: FileText, description: 'Outward supplies (B2B & B2C)' },
    { id: 'gstr3b', label: 'GSTR-3B Summary', icon: FileText, description: 'Monthly summary tax filings' },
    { id: 'hsnSummary', label: 'HSN Summary', icon: FileText, description: 'HSN-wise summary of supplies' },
    { id: 'detailedTax', label: 'Detailed Tax Report', icon: FileText, description: 'B2B/B2C CGST/SGST/IGST breakdown' },
    { id: 'profitLoss', label: 'Profit & Loss', icon: TrendingUp, description: 'Revenue vs COGS financial analysis' }
  ];

  const totalBrandSales = brandSalesData.reduce((s, b) => s + (b.total_sales || 0), 0);
  const totalBrandStock = brandStockData.reduce((s, b) => s + (b.stock_value || 0), 0);

  const generateReport = async () => {
    if (reportType !== 'inventory') {
      if (!filters.startDate || !filters.endDate) {
        alert('Please select a valid date range.');
        return;
      }
      if (filters.startDate > filters.endDate) {
        alert('Start date cannot be after end date.');
        return;
      }
    }

    setLoading(true);
    try {
      const reportData = await window.electronAPI.reports[reportType](filters);
      
      if (filters.format === 'pdf') {
        await window.electronAPI.reports.exportPDF(reportType, reportData);
        alert('PDF report generated successfully!');
      } else {
        await window.electronAPI.reports.exportExcel(reportType, reportData);
        alert('Excel report generated successfully!');
      }
    } catch (error) {
      console.error('Failed to generate report:', error);
      alert('Failed to generate report: ' + (error?.message || String(error)));
    } finally {
      setLoading(false);
    }
  };

  const monthlyProgress = stats.monthSales > 0 ? (stats.monthSales / parseFloat(targets.monthly || 1)) * 100 : 0;
  const yearlyProgress = stats.yearSales > 0 ? (stats.yearSales / parseFloat(targets.yearly || 1)) * 100 : 0;

  return (
    <div className="flex flex-col space-y-4 min-h-[calc(100vh-80px)]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-100">Report Center</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Generate GST filings, financial statements, and supplier brand analytics</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Sales Targets Card */}
        <div className="card p-4 lg:col-span-1 space-y-3.5">
          <div className="flex items-center gap-2 pb-2 border-b border-white/[0.08]">
            <TrendingUp size={16} className="text-blue-400" />
            <h3 className="text-xs font-semibold text-slate-200 uppercase tracking-wider">Revenue Targets</h3>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1 uppercase tracking-wider">Monthly Target (₹)</label>
              <input
                type="number"
                value={targets.monthly}
                onChange={(e) => setTargets({ ...targets, monthly: e.target.value })}
                className="input text-sm w-full bg-dark-900 font-mono"
              />
              <div className="mt-2">
                <div className="flex justify-between text-xs text-slate-400 mb-1 font-mono">
                  <span>Current: ₹{stats.monthSales.toLocaleString()}</span>
                  <span>Goal: {Math.round(monthlyProgress)}%</span>
                </div>
                <div className="w-full bg-dark-900 rounded-full h-2 overflow-hidden border border-white/[0.04]">
                  <div className="bg-blue-600 h-full transition-all" style={{ width: `${Math.min(monthlyProgress, 100)}%` }}></div>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1 uppercase tracking-wider">Yearly Target (₹)</label>
              <input
                type="number"
                value={targets.yearly}
                onChange={(e) => setTargets({ ...targets, yearly: e.target.value })}
                className="input text-sm w-full bg-dark-900 font-mono"
              />
              <div className="mt-2">
                <div className="flex justify-between text-xs text-slate-400 mb-1 font-mono">
                  <span>Current: ₹{stats.yearSales.toLocaleString()}</span>
                  <span>Goal: {Math.round(yearlyProgress)}%</span>
                </div>
                <div className="w-full bg-dark-900 rounded-full h-2 overflow-hidden border border-white/[0.04]">
                  <div className="bg-slate-500 h-full transition-all" style={{ width: `${Math.min(yearlyProgress, 100)}%` }}></div>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={saveTargets}
                disabled={savingTargets}
                className="btn-primary py-1.5 px-3 flex items-center gap-1.5 text-xs font-semibold"
              >
                <Save size={14} />
                <span>Save Targets</span>
              </button>
            </div>
          </div>
        </div>

        {/* Brand-wise report card */}
        <div className="card p-4 lg:col-span-2 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
            <div className="flex items-center gap-1.5">
              <Store size={16} className="text-blue-400" />
              <h3 className="text-xs font-semibold text-slate-200 uppercase tracking-wider">Supplier Brand Analysis</h3>
            </div>
            <div className="flex items-center gap-1.5">
              <button 
                onClick={() => setBrandView('sales')} 
                className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                  brandView === 'sales' ? 'bg-blue-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'
                }`}
              >
                Sales
              </button>
              <button 
                onClick={() => setBrandView('stock')} 
                className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                  brandView === 'stock' ? 'bg-blue-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'
                }`}
              >
                Stock
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {brandView === 'sales' && (
              <>
                <input 
                  type="date" 
                  value={brandFilters.startDate} 
                  onChange={e => setBrandFilters(p => ({...p, startDate: e.target.value}))} 
                  className="input py-1.5 px-2.5 text-xs bg-dark-900 font-mono w-auto" 
                />
                <span className="text-slate-400 text-xs">–</span>
                <input 
                  type="date" 
                  value={brandFilters.endDate} 
                  onChange={e => setBrandFilters(p => ({...p, endDate: e.target.value}))} 
                  className="input py-1.5 px-2.5 text-xs bg-dark-900 font-mono w-auto" 
                />
              </>
            )}
            <button 
              onClick={loadBrandReports} 
              disabled={brandLoading} 
              className="btn-secondary py-1.5 px-3 flex items-center gap-1.5 text-xs border-white/10"
            >
              <RefreshCw size={12} className={brandLoading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
          </div>

          {brandView === 'sales' ? (
            brandSalesData.length === 0 ? (
              <div className="text-center py-8 text-slate-500 text-xs">
                <Store size={26} className="mx-auto mb-2 opacity-30" />
                <p>No sales recorded for this period</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div className="h-[180px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={brandSalesData.slice(0, 5)} layout="vertical" margin={{ top: 5, right: 15, left: 10, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" horizontal={false} />
                      <XAxis type="number" stroke="#94a3b8" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                      <YAxis type="category" dataKey="brand" stroke="#94a3b8" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#cbd5e1' }} width={80} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#1e293b', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '6px', fontSize: 12, color: '#f1f5f9' }}
                        formatter={(v) => [`₹${Number(v).toLocaleString()}`, 'Total Sales']}
                      />
                      <Bar dataKey="total_sales" fill="#3b82f6" radius={[0, 3, 3, 0]} maxBarSize={20} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="overflow-y-auto max-h-[180px] space-y-1.5 custom-scrollbar">
                  {brandSalesData.slice(0, 5).map((b) => (
                    <div key={b.brand} className="flex justify-between items-center text-xs p-2 rounded bg-dark-900/40 border border-white/[0.04]">
                      <span className="text-slate-200 font-medium truncate max-w-[100px]">{b.brand}</span>
                      <span className="font-mono text-slate-100 font-semibold">₹{Number(b.total_sales).toLocaleString()} ({totalBrandSales>0?Math.round((b.total_sales/totalBrandSales)*100):0}%)</span>
                    </div>
                  ))}
                </div>
              </div>
            )
          ) : (
            brandStockData.length === 0 ? (
              <div className="text-center py-8 text-slate-500 text-xs">
                <Package size={26} className="mx-auto mb-2 opacity-30" />
                <p>No inventory valuation found</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div className="h-[180px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={brandStockData.slice(0, 5)} layout="vertical" margin={{ top: 5, right: 15, left: 10, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" horizontal={false} />
                      <XAxis type="number" stroke="#94a3b8" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                      <YAxis type="category" dataKey="brand" stroke="#94a3b8" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#cbd5e1' }} width={80} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#1e293b', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '6px', fontSize: 12, color: '#f1f5f9' }}
                        formatter={(v) => [`₹${Number(v).toLocaleString()}`, 'Stock Value']}
                      />
                      <Bar dataKey="stock_value" fill="#64748b" radius={[0, 3, 3, 0]} maxBarSize={20} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="overflow-y-auto max-h-[180px] space-y-1.5 custom-scrollbar">
                  {brandStockData.slice(0, 5).map((b) => (
                    <div key={b.brand} className="flex justify-between items-center text-xs p-2 rounded bg-dark-900/40 border border-white/[0.04]">
                      <span className="text-slate-200 font-medium truncate max-w-[100px]">{b.brand}</span>
                      <span className="font-mono text-slate-100 font-semibold">₹{Number(b.stock_value).toLocaleString()} ({totalBrandStock>0?Math.round((b.stock_value/totalBrandStock)*100):0}%)</span>
                    </div>
                  ))}
                </div>
              </div>
            )
          )}
        </div>
      </div>

      {/* Grid of Report Action Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {reportTypes.map((type) => {
          const Icon = type.icon;
          const isSelected = reportType === type.id;
          return (
            <button
              key={type.id}
              onClick={() => setReportType(type.id)}
              className={`p-3.5 text-left rounded-md transition-colors border flex flex-col justify-between ${
                isSelected 
                  ? 'bg-blue-600/10 border-blue-500 ring-1 ring-blue-500/40' 
                  : 'bg-dark-800 border-white/[0.08] hover:bg-dark-700/50'
              }`}
            >
              <div className="flex justify-between items-start w-full">
                <span className="text-xs font-semibold text-slate-100 uppercase tracking-wider">{type.label}</span>
                <Icon size={14} className={isSelected ? 'text-blue-400' : 'text-slate-400'} />
              </div>
              <p className="text-xs text-slate-400 mt-2 leading-snug">{type.description}</p>
            </button>
          );
        })}
      </div>

      {/* Report Configuration & Export */}
      <div className="card p-4">
        <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-3 pb-2 border-b border-white/[0.08]">
          Report Export Parameters
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1 uppercase tracking-wider">Start Date</label>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
              className="input text-sm w-full bg-dark-900 font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1 uppercase tracking-wider">End Date</label>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
              className="input text-sm w-full bg-dark-900 font-mono"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1 uppercase tracking-wider">Format</label>
              <select
                value={filters.format}
                onChange={(e) => setFilters({ ...filters, format: e.target.value })}
                className="input text-sm w-full bg-dark-900 font-semibold"
              >
                <option value="pdf">PDF Document</option>
                <option value="excel">Excel Sheet</option>
              </select>
            </div>
            <button
              onClick={generateReport}
              disabled={loading}
              className="btn-primary py-2 px-3 flex items-center justify-center gap-1.5 text-xs font-semibold"
            >
              <Download size={15} />
              <span>{loading ? 'Exporting...' : 'Export'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
