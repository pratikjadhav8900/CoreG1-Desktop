import { useState } from 'react';
import { motion } from 'framer-motion';
import { FileText, Download, Calendar, TrendingUp, Package, ShoppingCart, ShoppingBag } from 'lucide-react';

export default function Reports() {
  const [reportType, setReportType] = useState('sales');
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    format: 'pdf'
  });
  const [loading, setLoading] = useState(false);

  const reportTypes = [
    { id: 'sales', label: 'Sales Report', icon: ShoppingCart, color: 'from-emerald-600 to-emerald-700' },
    { id: 'purchases', label: 'Purchase Report', icon: ShoppingBag, color: 'from-blue-600 to-blue-700' },
    { id: 'inventory', label: 'Inventory Report', icon: Package, color: 'from-amber-600 to-amber-700' },
    { id: 'gst', label: 'GST Report', icon: FileText, color: 'from-purple-600 to-purple-700' },
    { id: 'profitLoss', label: 'Profit & Loss', icon: TrendingUp, color: 'from-cyan-600 to-cyan-700' }
  ];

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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gradient mb-2">Reports</h1>
        <p className="text-dark-400">Generate business reports and analytics</p>
      </div>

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
              className={`card-hover text-left ${
                reportType === type.id ? 'ring-2 ring-primary-500' : ''
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-white mb-2">{type.label}</h3>
                  <p className="text-sm text-dark-400">
                    {type.id === 'sales' && 'View sales transactions and revenue'}
                    {type.id === 'purchases' && 'Track purchase orders and expenses'}
                    {type.id === 'inventory' && 'Stock levels and movements'}
                    {type.id === 'gst' && 'GST summary and compliance'}
                    {type.id === 'profitLoss' && 'Financial performance analysis'}
                  </p>
                </div>
                <div className={`p-3 rounded-lg bg-gradient-to-r ${type.color}`}>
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
        <h3 className="text-lg font-semibold text-white mb-4">Report Configuration</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <label className="block text-sm font-medium text-dark-200 mb-2">
              <Calendar size={16} className="inline mr-2" />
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
            <label className="block text-sm font-medium text-dark-200 mb-2">
              <Calendar size={16} className="inline mr-2" />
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
            <label className="block text-sm font-medium text-dark-200 mb-2">
              <FileText size={16} className="inline mr-2" />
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
        <h3 className="text-lg font-semibold text-white mb-4">Report Features</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400">
              <FileText size={20} />
            </div>
            <div>
              <h4 className="font-medium text-white">Detailed Analysis</h4>
              <p className="text-sm text-dark-400">Comprehensive data with charts and graphs</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-blue-500/20 text-blue-400">
              <Download size={20} />
            </div>
            <div>
              <h4 className="font-medium text-white">Multiple Formats</h4>
              <p className="text-sm text-dark-400">Export as PDF or Excel spreadsheet</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-amber-500/20 text-amber-400">
              <Calendar size={20} />
            </div>
            <div>
              <h4 className="font-medium text-white">Custom Date Range</h4>
              <p className="text-sm text-dark-400">Select any period for analysis</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-purple-500/20 text-purple-400">
              <TrendingUp size={20} />
            </div>
            <div>
              <h4 className="font-medium text-white">Business Insights</h4>
              <p className="text-sm text-dark-400">Key metrics and trends</p>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
