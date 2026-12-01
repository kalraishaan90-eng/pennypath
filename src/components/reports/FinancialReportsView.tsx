import React, { useState, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  AreaChart,
  Area,
} from 'recharts';
import {
  FileText,
  Download,
  Calendar,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  PieChart as PieIcon,
  BarChart3,
  Layers,
  Sparkles,
  ArrowUpRight,
  ArrowDownRight,
  Filter,
  Printer,
  ChevronDown,
  ShieldCheck,
  Building,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatINR } from '../../engine/currency';
import {
  computeMonthlyFinancialReport,
  computeHistoricalAnalytics,
  computeAutomatedFinancialInsights,
  generateReportForCustomDateRange,
  formatMonthDisplay,
} from '../../engine/reportsEngine';
import { PALETTE_TINTS, ACCESSIBILITY_PATTERNS } from '../../engine/insightsEngine';
import { Card, CardHeader, CardTitle, CardContent } from '../../ui/Card';
import { Badge } from '../../ui/Badge';
import { currentMonthKey, recentMonthKeys, todayISO } from '../../utils/clock';
import { ProgressBar } from '../../ui/ProgressBar';

export const FinancialReportsView: React.FC = () => {
  const { t } = useTranslation();
  const { transactions, envelopes, profile } = useApp();

  const monthlyIncome = profile?.monthlyIncome || 0;

  // Selected report month defaults to the current month.
  const [selectedMonth, setSelectedMonth] = useState<string>(() => currentMonthKey());

  // Date range presets or custom range for export
  const [reportDatePreset, setReportDatePreset] = useState<'this_month' | 'last_month' | 'last_3m' | 'last_6m' | 'fy26' | 'custom'>('this_month');
  const [customStartDate, setCustomStartDate] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [customEndDate, setCustomEndDate] = useState<string>(() => todayISO());

  const printReportRef = useRef<HTMLDivElement>(null);

  // Available months from actual transactions
  const availableMonths = useMemo(() => {
    const set = new Set<string>(recentMonthKeys(3, 2));
    transactions.forEach((tx) => {
      if (tx.date && tx.date.length >= 7) {
        set.add(tx.date.substring(0, 7));
      }
    });
    return Array.from(set).sort().reverse();
  }, [transactions]);

  // Compute monthly report from actual data
  const monthlyReport = useMemo(() => {
    return computeMonthlyFinancialReport(transactions, envelopes, monthlyIncome, selectedMonth);
  }, [transactions, envelopes, monthlyIncome, selectedMonth]);

  // Compute historical analytics
  const history = useMemo(() => {
    return computeHistoricalAnalytics(transactions, monthlyIncome, selectedMonth);
  }, [transactions, monthlyIncome, selectedMonth]);

  // Compute automated financial insights
  const insights = useMemo(() => {
    return computeAutomatedFinancialInsights(transactions, envelopes, monthlyIncome, selectedMonth);
  }, [transactions, envelopes, monthlyIncome, selectedMonth]);

  // Determine active date range for custom report export
  const activeDateRange = useMemo(() => {
    if (reportDatePreset === 'this_month') {
      return { start: `${selectedMonth}-01`, end: `${selectedMonth}-31` };
    }
    if (reportDatePreset === 'last_month') {
      const prevM = history.momComparison.previousMonth;
      return { start: `${prevM}-01`, end: `${prevM}-31` };
    }
    if (reportDatePreset === 'last_3m') {
      const mList = history.sixMonthHistory.slice(-3);
      return { start: `${mList[0]?.month || '2026-08'}-01`, end: `${selectedMonth}-31` };
    }
    if (reportDatePreset === 'last_6m') {
      const mList = history.sixMonthHistory;
      return { start: `${mList[0]?.month || '2026-05'}-01`, end: `${selectedMonth}-31` };
    }
    if (reportDatePreset === 'fy26') {
      return { start: '2026-04-01', end: '2027-03-31' };
    }
    return { start: customStartDate, end: customEndDate };
  }, [reportDatePreset, selectedMonth, history, customStartDate, customEndDate]);

  // Custom date range report
  const customReport = useMemo(() => {
    return generateReportForCustomDateRange(
      transactions,
      envelopes,
      activeDateRange.start,
      activeDateRange.end
    );
  }, [transactions, envelopes, activeDateRange]);

  // Trigger professional print/PDF download
  const handlePrintOrDownloadPDF = () => {
    window.print();
  };

  // Pie chart data
  const pieChartData = useMemo(() => {
    return monthlyReport.categorySpending
      .filter((c) => c.totalSpent > 0)
      .map((c, i) => ({
        name: c.categoryLabel,
        value: c.totalSpent,
        color: PALETTE_TINTS[i % PALETTE_TINTS.length],
        percentage: c.percentageOfTotal,
      }));
  }, [monthlyReport]);

  return (
    <div className="space-y-6">
      {/* Printable styles container */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-financial-report, #printable-financial-report * {
            visibility: visible;
          }
          #printable-financial-report {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            background: white !important;
            color: black !important;
            padding: 20px;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* Control Header: Month Selector & PDF Export CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-4 rounded-card bg-sand/15 border border-ink/15 no-print">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-ink text-paper flex items-center justify-center shadow-xs">
            <FileText className="w-5 h-5 text-sky" />
          </div>
          <div>
            <h2 className="font-fraunces text-lg sm:text-xl font-bold text-ink">
              Financial Reports & Historical Analytics
            </h2>
            <p className="text-xs text-ink/75">
              Comprehensive monthly auditing, multi-quarter comparisons & downloadable reports.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Month Selector */}
          <div className="flex items-center gap-1.5 bg-paper px-3 py-1.5 rounded-btn border border-ink/20">
            <Calendar className="w-4 h-4 text-ink/60" />
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="text-xs font-bold text-ink bg-transparent focus:outline-hidden cursor-pointer"
              aria-label="Select report month"
            >
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonthDisplay(m)}
                </option>
              ))}
            </select>
          </div>

          {/* Download PDF Button */}
          <button
            type="button"
            onClick={handlePrintOrDownloadPDF}
            className="touch-target px-3.5 py-2 rounded-btn bg-ink text-paper text-xs font-semibold hover:bg-ink-light flex items-center gap-2 shadow-xs transition-colors"
          >
            <Download className="w-4 h-4 text-sky" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Report Container (Used for UI & Printable View) */}
      <div id="printable-financial-report" ref={printReportRef} className="space-y-6">
        {/* Printable Executive Header (Visible on print & top of report) */}
        <div className="border-b border-ink/15 pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-fraunces text-2xl font-bold text-ink tracking-tight">
                  PennyPath
                </span>
                <span className="text-[10px] uppercase font-bold tracking-wider text-accent bg-accent/10 px-2 py-0.5 rounded">
                  Official Financial Report
                </span>
              </div>
              <p className="text-xs text-ink/70 mt-1 break-words">
                Statement Period: <strong className="text-ink">{formatMonthDisplay(selectedMonth)}</strong> • Account Holder: <strong className="text-ink">{profile?.name || 'Verified User'}</strong>
              </p>
            </div>
            <div className="sm:text-right text-[11px] text-ink/60 shrink-0">
              <p>Generated: {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
              <p>Currency: INR (₹)</p>
            </div>
          </div>
        </div>

        {/* 1. Monthly Financial Summary KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          <div className="p-3 sm:p-4 rounded-card bg-paper border border-ink/15 shadow-xs min-w-0">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-ink/60 block">
              Total Monthly Income
            </span>
            <div className="font-fraunces text-lg sm:text-2xl font-bold text-ink mt-1 break-words">
              {formatINR(monthlyReport.totalIncome)}
            </div>
            <span className="text-[10px] text-ink/60 mt-0.5 block">
              Salary & Inflows
            </span>
          </div>

          <div className="p-3 sm:p-4 rounded-card bg-paper border border-ink/15 shadow-xs min-w-0">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-ink/60 block">
              Total Expenditure
            </span>
            <div className="font-fraunces text-lg sm:text-2xl font-bold text-accent mt-1 break-words">
              {formatINR(monthlyReport.totalExpenditure)}
            </div>
            <div className="flex items-center gap-1 text-[10px] text-ink/70 mt-0.5">
              <span>{monthlyReport.incomeVsExpenditureRatio}% of income</span>
            </div>
          </div>

          <div className="p-3 sm:p-4 rounded-card bg-paper border border-ink/15 shadow-xs min-w-0">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-ink/60 block">
              Total Net Savings
            </span>
            <div className="font-fraunces text-lg sm:text-2xl font-bold text-ink mt-1 break-words">
              {formatINR(monthlyReport.totalSavings)}
            </div>
            <div className="flex items-center gap-1 text-[10px] text-emerald-700 font-semibold mt-0.5">
              <TrendingUp className="w-3 h-3 shrink-0" />
              <span>{monthlyReport.savingsPercentage}% savings rate</span>
            </div>
          </div>

          <div className="p-3 sm:p-4 rounded-card bg-paper border border-ink/15 shadow-xs min-w-0">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-ink/60 block">
              Budget Utilization
            </span>
            <div className="font-fraunces text-lg sm:text-2xl font-bold text-ink mt-1 break-words">
              {monthlyReport.overallBudgetUtilizationPct}%
            </div>
            <div className="text-[10px] text-ink/70 mt-0.5 break-words">
              ₹{monthlyReport.remainingBalance.toLocaleString('en-IN')} remaining balance
            </div>
          </div>
        </div>

        {/* 2. Visual Analytics Section: Income vs Expense Curve & Expense Distribution */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Income vs Expenditure Line / Area Chart */}
          <Card className="shadow-xs">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-accent" />
                  <span>Income vs. Expenditure (6-Month Trend)</span>
                </CardTitle>
                <Badge variant="sand">Actual Spends</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={history.sixMonthHistory}>
                    <defs>
                      <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0F414A" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#0F414A" stopOpacity={0.0} />
                      </linearGradient>
                      <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#7F0303" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#7F0303" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                    <XAxis dataKey="monthLabel" tick={{ fontSize: 11 }} />
                    <YAxis
                      tick={{ fontSize: 10 }}
                      tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
                      width={50}
                    />
                    <Tooltip
                      formatter={(v: any) => [`₹${Number(v).toLocaleString('en-IN')}`]}
                      labelFormatter={(l) => `Period: ${l}`}
                    />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                    <Area
                      type="monotone"
                      dataKey="income"
                      name="Income"
                      stroke="#0F414A"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#incomeGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="expenditure"
                      name="Expenditure"
                      stroke="#7F0303"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#expenseGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Expense Distribution Donut Chart */}
          <Card className="shadow-xs">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <PieIcon className="w-4 h-4 text-accent" />
                  <span>Category Expense Distribution</span>
                </CardTitle>
                <span className="text-xs text-ink/60">{formatMonthDisplay(selectedMonth)}</span>
              </div>
            </CardHeader>
            <CardContent>
              {pieChartData.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-sm text-ink/50">
                  No recorded expenses for this period.
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="w-full sm:w-1/2 h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieChartData}
                          innerRadius={55}
                          outerRadius={80}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {pieChartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(v: any) => [`₹${Number(v).toLocaleString('en-IN')}`, 'Spent']}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="w-full sm:w-1/2 space-y-1.5 max-h-56 overflow-y-auto pr-2 text-xs">
                    {pieChartData.map((item, idx) => (
                      <div key={item.name} className="flex items-center justify-between py-1 border-b border-ink/5">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="font-medium text-ink truncate max-w-[110px]">{item.name}</span>
                        </div>
                        <span className="font-semibold text-ink">
                          {formatINR(item.value)} ({item.percentage}%)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* 3. Savings Growth Chart & Category Budget Utilization */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Cumulative Savings Growth Chart */}
          <Card className="shadow-xs">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-700" />
                  <span>Cumulative Savings Trajectory</span>
                </CardTitle>
                <Badge variant="accent">Corpus Growth</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={history.sixMonthHistory}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                    <XAxis dataKey="monthLabel" tick={{ fontSize: 11 }} />
                    <YAxis
                      tick={{ fontSize: 10 }}
                      tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
                      width={50}
                    />
                    <Tooltip
                      formatter={(v: any) => [`₹${Number(v).toLocaleString('en-IN')}`, 'Net Savings']}
                    />
                    <Bar dataKey="savings" name="Monthly Savings" fill="#0F414A" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Category-wise Budget Utilization Indicators */}
          <Card className="shadow-xs">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <Layers className="w-4 h-4 text-accent" />
                  <span>Category-Wise Budget Utilization</span>
                </CardTitle>
                <span className="text-xs text-ink/60">Capped Envelopes</span>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3.5 max-h-64 overflow-y-auto pr-1">
                {monthlyReport.categorySpending.map((cat) => {
                  const isExceeded = cat.isOverBudget;
                  const utilPct = cat.budgetUtilizationPct;
                  return (
                    <div key={cat.categoryKey} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1.5 font-semibold text-ink">
                          <span>{cat.categoryLabel}</span>
                          {isExceeded && (
                            <span className="text-[10px] text-accent font-bold px-1.5 py-0.2 rounded bg-accent/10">
                              Over by ₹{cat.overAmount.toLocaleString('en-IN')}
                            </span>
                          )}
                        </div>
                        <span className="text-ink/80 font-mono">
                          {formatINR(cat.totalSpent)} / {cat.allocatedBudget > 0 ? formatINR(cat.allocatedBudget) : 'No Cap'}
                        </span>
                      </div>

                      <div className="w-full bg-ink/10 h-2 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isExceeded
                              ? 'bg-accent'
                              : utilPct > 85
                              ? 'bg-amber-600'
                              : 'bg-ink'
                          }`}
                          style={{ width: `${Math.min(100, utilPct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 4. Automated Financial Insights Card */}
        <Card className="border-accent/30 bg-accent/5 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2 text-ink">
              <Sparkles className="w-4 h-4 text-accent" />
              <span>Automated Financial Intelligence & Observations</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {insights.map((ins) => (
                <div
                  key={ins.id}
                  className="p-3 rounded-card bg-paper border border-ink/10 flex items-start gap-3 shadow-xs"
                >
                  <div
                    className={`w-7 h-7 rounded-lg shrink-0 flex items-center justify-center mt-0.5 ${
                      ins.severity === 'alert'
                        ? 'bg-accent/10 text-accent'
                        : ins.severity === 'warning'
                        ? 'bg-amber-100 text-amber-800'
                        : ins.severity === 'positive'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-sand/30 text-ink'
                    }`}
                  >
                    {ins.severity === 'alert' || ins.severity === 'warning' ? (
                      <AlertTriangle className="w-4 h-4" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-ink">{ins.title}</h4>
                    <p className="text-[11px] text-ink/75 mt-0.5 leading-relaxed">
                      {ins.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* 5. Historical Comparisons: Current Month vs Previous Month & Quarterly Trends */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* MoM Performance */}
          <Card className="lg:col-span-1 shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold uppercase tracking-wider text-ink/70">
                MoM Comparison ({formatMonthDisplay(selectedMonth)} vs {formatMonthDisplay(history.momComparison.previousMonth)})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-sand/15">
                <span className="font-medium text-ink">Expenditure Delta</span>
                <div className="flex items-center gap-1 font-bold">
                  {history.momComparison.expenseChangeAbsolute >= 0 ? (
                    <span className="text-accent flex items-center">
                      <ArrowUpRight className="w-3.5 h-3.5" />
                      +{history.momComparison.expenseChangePct}% (+{formatINR(history.momComparison.expenseChangeAbsolute)})
                    </span>
                  ) : (
                    <span className="text-emerald-700 flex items-center">
                      <ArrowDownRight className="w-3.5 h-3.5" />
                      {history.momComparison.expenseChangePct}% ({formatINR(history.momComparison.expenseChangeAbsolute)})
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-lg bg-sand/15">
                <span className="font-medium text-ink">Savings Delta</span>
                <div className="flex items-center gap-1 font-bold">
                  {history.momComparison.savingsChangePct >= 0 ? (
                    <span className="text-emerald-700 flex items-center">
                      <TrendingUp className="w-3.5 h-3.5" />
                      +{history.momComparison.savingsChangePct}%
                    </span>
                  ) : (
                    <span className="text-accent flex items-center">
                      <TrendingDown className="w-3.5 h-3.5" />
                      {history.momComparison.savingsChangePct}%
                    </span>
                  )}
                </div>
              </div>

              {/* Increased spending categories */}
              {history.momComparison.categoriesWithIncreasedSpending.length > 0 && (
                <div className="pt-2 border-t border-ink/10">
                  <span className="text-[11px] font-bold text-accent block mb-1.5">
                    Spending Increased In:
                  </span>
                  <div className="space-y-1">
                    {history.momComparison.categoriesWithIncreasedSpending.slice(0, 3).map((c) => (
                      <div key={c.categoryKey} className="flex items-center justify-between text-[11px]">
                        <span className="text-ink/80">{c.categoryKey.replace('budget.cat.', '').replace(/_/g, ' ')}</span>
                        <span className="font-bold text-accent">+{c.percentageIncrease}% (+{formatINR(c.difference)})</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Decreased spending categories */}
              {history.momComparison.categoriesWithDecreasedSpending.length > 0 && (
                <div className="pt-2 border-t border-ink/10">
                  <span className="text-[11px] font-bold text-emerald-700 block mb-1.5">
                    Spending Reduced In:
                  </span>
                  <div className="space-y-1">
                    {history.momComparison.categoriesWithDecreasedSpending.slice(0, 3).map((c) => (
                      <div key={c.categoryKey} className="flex items-center justify-between text-[11px]">
                        <span className="text-ink/80">{c.categoryKey.replace('budget.cat.', '').replace(/_/g, ' ')}</span>
                        <span className="font-bold text-emerald-700">-{c.percentageDecrease}% (-{formatINR(c.difference)})</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quarterly Financial Performance */}
          <Card className="lg:col-span-2 shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold uppercase tracking-wider text-ink/70">
                Quarterly Financial Performance
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div
                tabIndex={0}
                role="region"
                aria-label="Category budget vs actual table"
                className="overflow-x-auto"
              >
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-ink/15 text-ink/60">
                      <th className="py-2 font-bold">Quarter</th>
                      <th className="py-2 font-bold">Total Income</th>
                      <th className="py-2 font-bold">Total Expenditure</th>
                      <th className="py-2 font-bold">Total Savings</th>
                      <th className="py-2 font-bold">Savings Rate</th>
                      <th className="py-2 font-bold">QoQ Growth</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink/10">
                    {history.quarterlyPerformance.map((q) => (
                      <tr key={q.quarter} className="hover:bg-sand/10">
                        <td className="py-2.5 font-bold text-ink">{q.quarter}</td>
                        <td className="py-2.5">{formatINR(q.totalIncome)}</td>
                        <td className="py-2.5 text-accent">{formatINR(q.totalExpenditure)}</td>
                        <td className="py-2.5 font-semibold text-emerald-700">{formatINR(q.totalSavings)}</td>
                        <td className="py-2.5">{q.savingsRate}%</td>
                        <td className="py-2.5">
                          {q.qoqGrowthRate >= 0 ? (
                            <span className="text-emerald-700 font-bold">+{q.qoqGrowthRate}%</span>
                          ) : (
                            <span className="text-accent font-bold">{q.qoqGrowthRate}%</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 6. Custom Date Range Report Generator Form & Transaction Breakdown Table */}
        <Card className="shadow-xs">
          <CardHeader className="pb-2">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="w-4 h-4 text-accent" />
                <span>Custom Date Range Report & Transaction Breakdown</span>
              </CardTitle>
              <div className="flex items-center gap-1.5 text-xs no-print">
                <span className="text-ink/60 font-medium">Preset:</span>
                <select
                  aria-label="Report date preset"
                  value={reportDatePreset}
                  onChange={(e) => setReportDatePreset(e.target.value as any)}
                  className="min-h-[44px] p-1 px-2 rounded-btn border border-ink/20 font-semibold text-ink bg-paper"
                >
                  <option value="this_month">This Month</option>
                  <option value="last_month">Last Month</option>
                  <option value="last_3m">Last 3 Months</option>
                  <option value="last_6m">Last 6 Months</option>
                  <option value="fy26">Financial Year FY26</option>
                  <option value="custom">Custom Date Range</option>
                </select>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Custom Date Pickers if custom selected */}
            {reportDatePreset === 'custom' && (
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-lg bg-sand/20 text-xs no-print">
                <div className="min-w-0 flex-1">
                  <label className="font-bold text-ink/70 block mb-1">Start Date</label>
                  <input
                    type="date"
                    aria-label="Report start date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    className="w-full min-h-[44px] p-1.5 rounded-btn border border-ink/20 font-mono"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <label className="font-bold text-ink/70 block mb-1">End Date</label>
                  <input
                    type="date"
                    aria-label="Report end date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    className="w-full min-h-[44px] p-1.5 rounded-btn border border-ink/20 font-mono"
                  />
                </div>
              </div>
            )}

            {/* Custom Report Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-lg bg-sand/15 text-xs">
              <div>
                <span className="text-ink/60 block">Period Total Income</span>
                <span className="font-bold text-ink text-sm sm:text-base">
                  {formatINR(customReport.totalIncome)}
                </span>
              </div>
              <div>
                <span className="text-ink/60 block">Period Total Expense</span>
                <span className="font-bold text-accent text-sm sm:text-base">
                  {formatINR(customReport.totalExpenditure)}
                </span>
              </div>
              <div>
                <span className="text-ink/60 block">Net Savings</span>
                <span className="font-bold text-emerald-700 text-sm sm:text-base">
                  {formatINR(customReport.netSavings)} ({customReport.savingsPercentage}%)
                </span>
              </div>
              <div>
                <span className="text-ink/60 block">Daily Average Spend</span>
                <span className="font-bold text-ink text-sm sm:text-base">
                  {formatINR(customReport.dailyAverageExpense)} / day
                </span>
              </div>
            </div>

            {/* Transaction Breakdown Table */}
            <div
              tabIndex={0}
              role="region"
              aria-label="Custom date range transaction breakdown table"
              className="overflow-x-auto"
            >
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-ink/15 text-ink/60">
                    <th className="py-2 font-bold">Date</th>
                    <th className="py-2 font-bold">Description</th>
                    <th className="py-2 font-bold">Category</th>
                    <th className="py-2 font-bold">Payment Mode</th>
                    <th className="py-2 font-bold">Type</th>
                    <th className="py-2 font-bold text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/10">
                  {customReport.transactions.slice(0, 15).map((tx) => (
                    <tr key={tx.id} className="hover:bg-sand/10">
                      <td className="py-2 font-mono text-ink/70">{tx.date}</td>
                      <td className="py-2 font-medium text-ink">{tx.description}</td>
                      <td className="py-2 text-ink/75">
                        {tx.categoryKey.replace('budget.cat.', '').replace(/_/g, ' ')}
                      </td>
                      <td className="py-2 uppercase font-mono text-[10px] text-ink/60">
                        {tx.paymentMode || 'UPI'}
                      </td>
                      <td className="py-2">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            tx.type === 'income'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-accent/10 text-accent'
                          }`}
                        >
                          {tx.type}
                        </span>
                      </td>
                      <td className={`py-2 text-right font-bold font-mono ${
                        tx.type === 'income' ? 'text-emerald-700' : 'text-ink'
                      }`}>
                        {tx.type === 'income' ? '+' : '-'}{formatINR(tx.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {customReport.transactions.length > 15 && (
                <p className="text-[11px] text-ink/60 text-center pt-2">
                  Showing 15 of {customReport.transactions.length} transactions for period {customReport.startDate} to {customReport.endDate}.
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Audit & Compliance Disclaimer in Print Report */}
        <div className="pt-4 border-t border-ink/15 text-[11px] text-ink/60 space-y-1">
          <p>
            <strong>Compliance & Accuracy Note:</strong> All figures are calculated from user-verified transactions recorded in PennyPath. PennyPath is an independent personal budgeting tool and does not provide SEBI-registered investment advisory or banking services.
          </p>
          <p>
            PennyPath Bharat Edition • Zero Data Collection • End-to-End Client Enforced Encryption
          </p>
        </div>
      </div>
    </div>
  );
};
