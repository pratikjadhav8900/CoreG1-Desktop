import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FileText, Download, Calendar, TrendingUp, Package, ShoppingCart, ShoppingBag, Target, Save, Store, RefreshCw } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

const BRAND_COLORS = ['#8b5cf6','#06b6d4','#10b981','#f59e0b','#ef4444','#6366f1','#ec4899','#14b8a6','#f97316','#84cc16'];

export default function Reports() {
  const [reportType, setReportType] = useState('sales');
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    format: 'pdf'
  });
  const [loading, setLoading] = useState(false);
  const [targets, setTargets] = useState({
    monthly: '100000',
    yearly: '1200000'
  });
  const [stats, setStats] = useState({
    monthSales: 0,
    yearSales: 0
  });
  const [savingTargets, setSavingTargets] = useState(false);

  // Brand report state
  const [brandFilters, setBrandFilters] = useState({
    startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0]
  });
  const [brandSalesData, setBrandSalesData] = useState([]);
  const [brandStockData, setBrandStockData] = useState([]);
  const [brandLoading, setBrandLoading] = useState(false);
  const [brandView, setBrandView] = useState('sales'); // 'sales' or 'stock'

  useEffect(() => {
    loadTargets();
    loadStats();
    loadBrandReports();
  }, []);

  const loadBrandReports = async () => {
    setBrandLoading(true);
    try {
      const [sales, stock] = await Promise.all([
        window.electronAPI.reports.brandSales(brandFilters),
        window.electronAPI.reports.brandStock()
      ]);
      setBrandSalesData(sales || []);
      setBrandStockData(stock || []);
    } catch (e) { console.error('Brand report error:', e); }
    finally { setBrandLoading(false); }
  };

  const loadTargets = async () => {
    try {
      const monthly = await window.electronAPI.settings.get('monthlySalesTarget') || '100000';
      const yearly = await window.electronAPI.settings.get('yearlySalesTarget') || '1200000';
      console.log('Loaded targets from storage:', { monthly, yearly });
      setTargets({ monthly, yearly });
    } catch (error) {
      console.error('Failed to load targets:', error);
    }
  };

  const loadStats = async () => {
    try {
      const data = await window.electronAPI.dashboard.getStats();
      setStats({
        monthSales: data.monthSales || 0,
        yearSales: data.yearSales || 0
      });
    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  };

  const saveTargets = async () => {
    setSavingTargets(true);
    try {
      console.log('Saving targets:', targets);
      
      // Ensure values are strings for storage
      const monthlyValue = String(targets.monthly);
      const yearlyValue = String(targets.yearly);
      
      console.log('Converted values:', { monthlyValue, yearlyValue });
      
      await window.electronAPI.settings.set('monthlySalesTarget', monthlyValue);
      await window.electronAPI.settings.set('yearlySalesTarget', yearlyValue);
      
      console.log('Targets saved successfully');
      
      // Reload targets locally after save to sync UI immediately
      await loadTargets();
      
      alert('Sales targets updated successfully!');
      loadStats(); // Refresh stats to show updated percentages
    } catch (error) {
      console.error('Failed to save targets:', error);
      alert('Failed to save targets');
    } finally {
      setSavingTargets(false);
    }
  };

  const reportTypes = [
    { id: 'sales', label: 'Sales Report', icon: ShoppingCart, color: 'from-emerald-600 to-emerald-700', description: 'View sales transactions and revenue' },
    { id: 'purchases', label: 'Purchase Report', icon: ShoppingBag, color: 'from-blue-600 to-blue-700', description: 'Track purchase orders and expenses' },
    { id: 'inventory', label: 'Inventory Report', icon: Package, color: 'from-amber-600 to-amber-700', description: 'Stock levels and movements' },
    { id: 'gst', label: 'GST Summary', icon: FileText, color: 'from-purple-600 to-purple-700', description: 'Basic GST tax summary' },
    { id: 'gstr1', label: 'GSTR-1 Report', icon: FileText, color: 'from-indigo-600 to-indigo-700', description: 'Outward supplies (B2B & B2C)' },
    { id: 'gstr3b', label: 'GSTR-3B Summary', icon: FileText, color: 'from-violet-600 to-violet-700', description: 'Monthly summary return' },
    { id: 'hsnSummary', label: 'HSN Summary', icon: FileText, color: 'from-fuchsia-600 to-fuchsia-700', description: 'HSN-wise summary of supplies' },
    { id: 'detailedTax', label: 'Detailed Tax Report', icon: FileText, color: 'from-pink-600 to-pink-700', description: 'CGST/SGST/IGST breakdown' },
    { id: 'profitLoss', label: 'Profit & Loss', icon: TrendingUp, color: 'from-cyan-600 to-cyan-700', description: 'Financial performance analysis' }
  ];

  const totalBrandSales = brandSalesData.reduce((s, b) => s + (b.total_sales || 0), 0);
  const totalBrandStock = brandStockData.reduce((s, b) => s + (b.stock_value || 0), 0);

  const generateReport = async () => {
    if (!filters.startDate || !filters.endDate) {
      alert('Please select date range');
      return;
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
      alert('Failed to generate report');
    } finally {
      setLoading(false);
    }
  };

  const monthlyProgress = (stats.monthSales / parseFloat(targets.monthly || 1)) * 100;
  const yearlyProgress = (stats.yearSales / parseFloat(targets.yearly || 1)) * 100;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gradient mb-2">Reports</h1>
        <p className="text-slate-500 dark:text-dark-400">Generate business reports and analytics</p>
      </div>

      {/* Business Targets Section */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="card"
      >
        <div className="flex items-center gap-4 mb-6">
          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-rose-500 to-rose-700 shadow-lg shadow-rose-500/25">
            <Target size={24} className="text-white" />
          </div>
          <div>
            <h3 className="text-xl font-black text-slate-800 dark:text-white uppercase tracking-tight">Business Targets</h3>
            <p className="text-xs font-bold text-slate-400 dark:text-dark-400 uppercase tracking-widest mt-0.5">Set and track your sales goals</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Monthly Target */}
          <div className="space-y-4">
            <div>
              <label className="block text-[10px] font-black text-slate-500 dark:text-dark-200 mb-2 uppercase tracking-widest">Monthly Sales Target (₹)</label>
              <input
                type="number"
                value={targets.monthly}
                onChange={(e) => setTargets({ ...targets, monthly: e.target.value })}
                className="input w-full text-xl font-black text-slate-800"
                placeholder="100000"
              />
            </div>
            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-dark-700/50 border border-slate-100 dark:border-white/5 shadow-inner">
              <div className="flex justify-between items-center mb-3">
                <span className="text-[10px] font-bold text-slate-400 dark:text-dark-300 uppercase tracking-widest">Month Progress</span>
                <span className="text-sm font-black text-primary-600 dark:text-white bg-white dark:bg-dark-800 px-2.5 py-1 rounded-lg border border-slate-100 dark:border-white/10 shadow-sm">{Math.round(monthlyProgress)}%</span>
              </div>
              <div className="w-full bg-slate-200/50 dark:bg-dark-600 rounded-full h-2.5 mb-3 overflow-hidden">
                <div 
                  className="bg-gradient-to-r from-emerald-400 to-emerald-600 h-full transition-all duration-1000 ease-out"
                  style={{ width: `${Math.min(monthlyProgress, 100)}%` }}
                ></div>
              </div>
              <div className="flex justify-between text-[10px] font-black uppercase tracking-wider text-slate-400">
                <span className="text-emerald-600">Current: ₹{stats.monthSales.toLocaleString()}</span>
                <span>Goal: ₹{parseFloat(targets.monthly || 0).toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* Yearly Target */}
          <div className="space-y-4">
            <div>
              <label className="block text-[10px] font-black text-slate-500 dark:text-dark-200 mb-2 uppercase tracking-widest">Yearly Sales Target (₹)</label>
              <input
                type="number"
                value={targets.yearly}
                onChange={(e) => setTargets({ ...targets, yearly: e.target.value })}
                className="input w-full text-xl font-black text-slate-800"
                placeholder="1200000"
              />
            </div>
            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-dark-700/50 border border-slate-100 dark:border-white/5 shadow-inner">
              <div className="flex justify-between items-center mb-3">
                <span className="text-[10px] font-bold text-slate-400 dark:text-dark-300 uppercase tracking-widest">Year Progress</span>
                <span className="text-sm font-black text-primary-600 dark:text-white bg-white dark:bg-dark-800 px-2.5 py-1 rounded-lg border border-slate-100 dark:border-white/10 shadow-sm">{Math.round(yearlyProgress)}%</span>
              </div>
              <div className="w-full bg-slate-200/50 dark:bg-dark-600 rounded-full h-2.5 mb-3 overflow-hidden">
                <div 
                  className="bg-gradient-to-r from-blue-400 to-blue-600 h-full transition-all duration-1000 ease-out"
                  style={{ width: `${Math.min(yearlyProgress, 100)}%` }}
                ></div>
              </div>
              <div className="flex justify-between text-[10px] font-black uppercase tracking-wider text-slate-400">
                <span className="text-blue-600">Current: ₹{stats.yearSales.toLocaleString()}</span>
                <span>Goal: ₹{parseFloat(targets.yearly || 0).toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            onClick={saveTargets}
            disabled={savingTargets}
            className="btn-primary flex items-center gap-2"
          >
            <Save size={20} />
            {savingTargets ? 'Saving...' : 'Save Targets'}
          </button>
        </div>
      </motion.div>

      {/* ===== BRAND REPORT SECTION ===== */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="card shadow-xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-purple-500/20 to-indigo-500/20">
              <Store size={22} className="text-purple-400" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-800 dark:text-white">Brand-wise Report</h3>
              <p className="text-xs text-slate-500 dark:text-dark-400">Sales & stock by supplier / party</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex gap-2">
              <button onClick={() => setBrandView('sales')} className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-all ${brandView==='sales'?'bg-primary-600 text-white':'bg-dark-700/50 text-dark-300 hover:bg-dark-700'}`}>Sales</button>
              <button onClick={() => setBrandView('stock')} className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-all ${brandView==='stock'?'bg-primary-600 text-white':'bg-dark-700/50 text-dark-300 hover:bg-dark-700'}`}>Stock</button>
            </div>
            {brandView === 'sales' && (
              <div className="flex items-center gap-2">
                <input type="date" value={brandFilters.startDate} onChange={e => setBrandFilters(p => ({...p, startDate: e.target.value}))} className="input py-1.5 text-sm" />
                <span className="text-dark-400 text-sm">–</span>
                <input type="date" value={brandFilters.endDate} onChange={e => setBrandFilters(p => ({...p, endDate: e.target.value}))} className="input py-1.5 text-sm" />
              </div>
            )}
            <button onClick={loadBrandReports} disabled={brandLoading} className="btn-primary py-1.5 px-3 flex items-center gap-1.5 text-sm">
              <RefreshCw size={14} className={brandLoading ? 'animate-spin' : ''} />
              {brandLoading ? 'Loading...' : 'Refresh'}
            </button>
          </div>
        </div>

        {/* Brand Sales View */}
        {brandView === 'sales' && (
          brandSalesData.length === 0 ? (
            <div className="text-center py-8 text-dark-500"><Store size={36} className="mx-auto mb-2 opacity-30" /><p>No brand sales data for this period</p></div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={brandSalesData} layout="vertical" margin={{left:10,right:20}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
                  <XAxis type="number" stroke="#94a3b8" axisLine={false} tickLine={false} tickFormatter={v=>`₹${(v/1000).toFixed(0)}k`} />
                  <YAxis type="category" dataKey="brand" stroke="#94a3b8" axisLine={false} tickLine={false} width={110} tick={{fontSize:11}} />
                  <Tooltip contentStyle={{backgroundColor:'#1e293b',border:'1px solid rgba(255,255,255,0.1)',borderRadius:'12px'}} formatter={v=>[`₹${Number(v).toLocaleString()}`,'Sales']} />
                  <Bar dataKey="total_sales" radius={[0,6,6,0]} barSize={18}>
                    {brandSalesData.map((_,i)=><Cell key={i} fill={BRAND_COLORS[i%BRAND_COLORS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              <div className="overflow-y-auto max-h-72">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-dark-400 text-xs uppercase tracking-wider border-b border-white/5">
                      <th className="text-left pb-2">Brand</th>
                      <th className="text-right pb-2">Units</th>
                      <th className="text-right pb-2">Sales</th>
                      <th className="text-right pb-2">Profit</th>
                      <th className="text-right pb-2">%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {brandSalesData.map((b,i)=>(
                      <tr key={b.brand} className="border-b border-white/5 hover:bg-dark-700/30">
                        <td className="py-2 pr-2">
                          <div className="flex items-center gap-2">
                            <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{background:BRAND_COLORS[i%BRAND_COLORS.length]}} />
                            <span className="font-medium text-white truncate max-w-[100px]">{b.brand}</span>
                          </div>
                        </td>
                        <td className="py-2 text-right text-dark-300">{b.total_qty}</td>
                        <td className="py-2 text-right font-semibold text-white">₹{Number(b.total_sales).toLocaleString()}</td>
                        <td className="py-2 text-right text-emerald-400">₹{Number(b.gross_profit||0).toLocaleString()}</td>
                        <td className="py-2 text-right text-dark-400 text-xs">{totalBrandSales>0?Math.round((b.total_sales/totalBrandSales)*100):0}%</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t border-white/10 font-bold text-white">
                    <tr>
                      <td className="pt-2">Total</td>
                      <td className="pt-2 text-right">{brandSalesData.reduce((s,b)=>s+(b.total_qty||0),0)}</td>
                      <td className="pt-2 text-right">₹{totalBrandSales.toLocaleString()}</td>
                      <td className="pt-2 text-right text-emerald-400">₹{brandSalesData.reduce((s,b)=>s+(b.gross_profit||0),0).toLocaleString()}</td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )
        )}

        {/* Brand Stock View */}
        {brandView === 'stock' && (
          brandStockData.length === 0 ? (
            <div className="text-center py-8 text-dark-500"><Package size={36} className="mx-auto mb-2 opacity-30" /><p>No stock data found</p></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-dark-400 text-xs uppercase tracking-wider border-b border-white/5">
                    <th className="text-left pb-2 pr-3">#</th>
                    <th className="text-left pb-2">Brand (Supplier)</th>
                    <th className="text-right pb-2">Products</th>
                    <th className="text-right pb-2">Total Qty</th>
                    <th className="text-right pb-2">Stock Value (Cost)</th>
                    <th className="text-right pb-2">MRP Value</th>
                    <th className="text-right pb-2">Share %</th>
                  </tr>
                </thead>
                <tbody>
                  {brandStockData.map((b,i)=>(
                    <tr key={b.brand} className="border-b border-white/5 hover:bg-dark-700/30">
                      <td className="py-2 pr-3">
                        <div className="w-2.5 h-2.5 rounded-full" style={{background:BRAND_COLORS[i%BRAND_COLORS.length]}} />
                      </td>
                      <td className="py-2 font-medium text-white">{b.brand}</td>
                      <td className="py-2 text-right text-dark-300">{b.product_count}</td>
                      <td className="py-2 text-right text-dark-300">{Number(b.total_quantity).toLocaleString()}</td>
                      <td className="py-2 text-right font-semibold text-white">₹{Number(b.stock_value).toLocaleString()}</td>
                      <td className="py-2 text-right text-emerald-400">₹{Number(b.mrp_value).toLocaleString()}</td>
                      <td className="py-2 text-right text-dark-400 text-xs">{totalBrandStock>0?Math.round((b.stock_value/totalBrandStock)*100):0}%</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-white/10 font-bold text-white">
                  <tr>
                    <td></td>
                    <td className="pt-2">Total</td>
                    <td className="pt-2 text-right">{brandStockData.reduce((s,b)=>s+(b.product_count||0),0)}</td>
                    <td className="pt-2 text-right">{brandStockData.reduce((s,b)=>s+(b.total_quantity||0),0).toLocaleString()}</td>
                    <td className="pt-2 text-right">₹{totalBrandStock.toLocaleString()}</td>
                    <td className="pt-2 text-right text-emerald-400">₹{brandStockData.reduce((s,b)=>s+(b.mrp_value||0),0).toLocaleString()}</td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )
        )}
      </motion.div>

      {/* Report Type Selection */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {reportTypes.map((type) => {
          const Icon = type.icon;
          return (
            <motion.button
              key={type.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              onClick={() => setReportType(type.id)}
              className={`card-hover text-left transition-all duration-300 ${
                reportType === type.id ? 'ring-2 ring-primary-500 shadow-2xl scale-[1.02]' : ''
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-2">{type.label}</h3>
                  <p className="text-xs font-medium text-slate-500 dark:text-dark-400 leading-relaxed">{type.description}</p>
                </div>
                <div className={`p-4 rounded-2xl bg-gradient-to-br ${type.color} shadow-lg`}>
                  <Icon size={24} className="text-white" />
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Report Filters */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="card"
      >
        <h3 className="text-xl font-black text-slate-800 dark:text-white mb-6 uppercase tracking-tight">Report Configuration</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <label className="block text-[10px] font-black text-slate-500 dark:text-dark-200 mb-2 uppercase tracking-widest">
              <Calendar size={16} className="inline mr-2 text-primary-500" />
              Start Date *
            </label>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
              className="input w-full"
            />
          </div>

          <div>
            <label className="block text-[10px] font-black text-slate-500 dark:text-dark-200 mb-2 uppercase tracking-widest">
              <Calendar size={16} className="inline mr-2 text-primary-500" />
              End Date *
            </label>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
              className="input w-full"
            />
          </div>

          <div>
            <label className="block text-[10px] font-black text-slate-500 dark:text-dark-200 mb-2 uppercase tracking-widest">
              <FileText size={16} className="inline mr-2 text-primary-500" />
              Export Format
            </label>
            <select
              value={filters.format}
              onChange={(e) => setFilters({ ...filters, format: e.target.value })}
              className="input w-full"
            >
              <option value="pdf">PDF</option>
              <option value="excel">Excel</option>
            </select>
          </div>
        </div>

        <div className="mt-6">
          <button
            onClick={generateReport}
            disabled={loading}
            className="btn-primary flex items-center gap-2"
          >
            <Download size={20} />
            {loading ? 'Generating...' : 'Generate Report'}
          </button>
        </div>
      </motion.div>

      {/* Quick Stats */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="card"
      >
        <h3 className="text-xl font-black text-slate-800 dark:text-white mb-6 uppercase tracking-tight">Report Features</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-2xl bg-emerald-500/10 text-emerald-600 shadow-sm border border-emerald-500/10">
              <FileText size={20} />
            </div>
            <div>
              <h4 className="font-bold text-slate-800 dark:text-white">Detailed Analysis</h4>
              <p className="text-xs font-medium text-slate-500 dark:text-dark-400 mt-1">Comprehensive data with charts and graphs</p>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-2xl bg-blue-500/10 text-blue-600 shadow-sm border border-blue-500/10">
              <Download size={20} />
            </div>
            <div>
              <h4 className="font-bold text-slate-800 dark:text-white">Multiple Formats</h4>
              <p className="text-xs font-medium text-slate-500 dark:text-dark-400 mt-1">Export as PDF or Excel spreadsheet</p>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-2xl bg-amber-500/10 text-amber-600 shadow-sm border border-amber-500/10">
              <Calendar size={20} />
            </div>
            <div>
              <h4 className="font-bold text-slate-800 dark:text-white">Custom Date Range</h4>
              <p className="text-xs font-medium text-slate-500 dark:text-dark-400 mt-1">Select any period for analysis</p>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-2xl bg-purple-500/10 text-purple-600 shadow-sm border border-purple-500/10">
              <TrendingUp size={20} />
            </div>
            <div>
              <h4 className="font-bold text-slate-800 dark:text-white">Business Insights</h4>
              <p className="text-xs font-medium text-slate-500 dark:text-dark-400 mt-1">Key metrics and trends</p>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
