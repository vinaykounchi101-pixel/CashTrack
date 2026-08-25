import React, { useState } from 'react';
import { Card, CardHeader, CardBody } from '../components/common/Card';
import { useExpenses } from '../hooks/useExpenses';
import { useCategories } from '../hooks/useCategories';
import { MetricCardSkeleton, Skeleton } from '../components/common/Skeleton';
import { EmptyState } from '../components/common/EmptyState';
import { ArrowDownRight, Layers, CreditCard, PieChart, Receipt, TrendingUp } from 'lucide-react';
import { format, subDays, parseISO } from 'date-fns';
import { Link } from 'react-router-dom';
import './Dashboard.css';

export const Dashboard = () => {
  const { summary, expenses, loading: expensesLoading } = useExpenses();
  const { categories, loading: categoriesLoading } = useCategories();
  const [hoveredPoint, setHoveredPoint] = useState(null);

  const loading = expensesLoading || categoriesLoading;

  // Calculate top category and category breakdown
  const categoryTotals = expenses.reduce((acc, exp) => {
    acc[exp.categoryName] = (acc[exp.categoryName] || 0) + exp.amount;
    return acc;
  }, {});

  const sortedCategories = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);
  const topCategoryName = sortedCategories.length > 0 ? sortedCategories[0][0] : 'None';

  const totalAmount = summary.totalAmount || 0;
  const totalCount = summary.totalCount || 0;

  // Calculate trend data for the last 7 days (chronological)
  const last7DaysData = Array.from({ length: 7 }, (_, i) => {
    const date = subDays(new Date(), 6 - i);
    const dateString = format(date, 'yyyy-MM-dd');
    const dayLabel = format(date, 'EEE');
    
    // Find expenses matching this date
    const dayExpenses = expenses.filter(
      (e) => format(parseISO(e.expenseDate), 'yyyy-MM-dd') === dateString
    );
    const dayTotal = dayExpenses.reduce((sum, e) => sum + e.amount, 0);

    return {
      date: dateString,
      label: dayLabel,
      amount: dayTotal,
    };
  });

  // SVG Chart Calculations
  const chartHeight = 220;
  const chartWidth = 900;
  const paddingX = 50;
  const paddingY = 30;
  const usableWidth = chartWidth - 2 * paddingX;
  const usableHeight = chartHeight - 2 * paddingY;

  const maxSpend = Math.max(...last7DaysData.map((d) => d.amount), 500); // Min scale threshold of 500

  const chartPoints = last7DaysData.map((d, index) => {
    const x = paddingX + (index * usableWidth) / 6;
    const y = chartHeight - paddingY - (d.amount / maxSpend) * usableHeight;
    return { ...d, x, y };
  });

  // SVG Path strings
  const linePath = chartPoints.reduce((path, p, i) => {
    return i === 0 ? `M ${p.x} ${p.y}` : `${path} L ${p.x} ${p.y}`;
  }, '');

  const areaPath = linePath 
    ? `${linePath} L ${chartPoints[chartPoints.length - 1].x} ${chartHeight - paddingY} L ${chartPoints[0].x} ${chartHeight - paddingY} Z`
    : '';

  return (
    <div className="page-container">
      <header className="page-header">
        <div className="page-header-text">
          <h1>Financial Dashboard</h1>
          <p className="page-subtitle">Real-time overview of your cash flow and expense categories</p>
        </div>
      </header>

      {/* 4 Metric Cards */}
      <section className="metric-grid" aria-label="Financial Metrics">
        {loading ? (
          <>
            <MetricCardSkeleton />
            <MetricCardSkeleton />
            <MetricCardSkeleton />
            <MetricCardSkeleton />
          </>
        ) : (
          <>
            <Card variant="metric" className="dashboard-metric-card">
              <div className="card-metric-header">
                <span className="overline">Total Expenses</span>
                <div className="card-metric-icon">
                  <ArrowDownRight size={18} />
                </div>
              </div>
              <div className="card-metric-body">
                <span className="metric-value">
                  ₹{totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <div className="card-metric-footer">
                  <span className="delta-chip neutral">{totalCount} total entries</span>
                </div>
              </div>
            </Card>

            <Card variant="metric" className="dashboard-metric-card">
              <div className="card-metric-header">
                <span className="overline">Total Transactions</span>
                <div className="card-metric-icon">
                  <CreditCard size={18} />
                </div>
              </div>
              <div className="card-metric-body">
                <span className="metric-value">{totalCount}</span>
                <div className="card-metric-footer">
                  <span className="label-caption">Recorded to date</span>
                </div>
              </div>
            </Card>

            <Card variant="metric" className="dashboard-metric-card">
              <div className="card-metric-header">
                <span className="overline">Top Category</span>
                <div className="card-metric-icon">
                  <PieChart size={18} />
                </div>
              </div>
              <div className="card-metric-body">
                <span className="metric-value metric-value-sm">
                  {topCategoryName}
                </span>
                <div className="card-metric-footer">
                  <span className="label-caption">Highest cumulative spend</span>
                </div>
              </div>
            </Card>

            <Card variant="metric" className="dashboard-metric-card">
              <div className="card-metric-header">
                <span className="overline">Active Categories</span>
                <div className="card-metric-icon">
                  <Layers size={18} />
                </div>
              </div>
              <div className="card-metric-body">
                <span className="metric-value">{categories.length}</span>
                <div className="card-metric-footer">
                  <span className="label-caption">Customizable tags</span>
                </div>
              </div>
            </Card>
          </>
        )}
      </section>

      {/* Spending Trend full-width Chart */}
      <Card className="chart-card">
        <CardHeader 
          title="Weekly Spending Trend" 
          description="Cumulative daily expense volume over the past 7 days"
        />
        <CardBody>
          {loading ? (
            <div className="stack-gap-4">
              <Skeleton height="150px" />
            </div>
          ) : expenses.length === 0 ? (
            <EmptyState 
              icon={TrendingUp}
              title="No data to trend"
              description="Once you log expense entries, a weekly spending trend visualization will appear here."
            />
          ) : (
            <div className="chart-svg-container">
              <svg 
                viewBox={`0 0 ${chartWidth} ${chartHeight}`} 
                className="chart-svg"
                preserveAspectRatio="xMidYMid meet"
              >
                <defs>
                  <linearGradient id="chartAreaGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.25"/>
                    <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.00"/>
                  </linearGradient>
                </defs>

                {/* Gridlines */}
                {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                  const y = paddingY + ratio * usableHeight;
                  const value = Math.round(maxSpend * (1 - ratio));
                  return (
                    <g key={ratio} className="chart-grid-group">
                      <line 
                        x1={paddingX} 
                        y1={y} 
                        x2={chartWidth - paddingX} 
                        y2={y} 
                        className="chart-grid-line"
                      />
                      <text 
                        x={paddingX - 10} 
                        y={y + 4} 
                        textAnchor="end" 
                        className="chart-axis-text"
                      >
                        ₹{value}
                      </text>
                    </g>
                  );
                })}

                {/* Gradient Area Fill */}
                {areaPath && (
                  <path d={areaPath} fill="url(#chartAreaGradient)" />
                )}

                {/* Trend Line */}
                {linePath && (
                  <path d={linePath} className="chart-line" />
                )}

                {/* Dot Markers & Interactive Target Areas */}
                {chartPoints.map((p, i) => (
                  <g key={i}>
                    {/* Visual Circle */}
                    <circle 
                      cx={p.x} 
                      cy={p.y} 
                      r={hoveredPoint?.date === p.date ? 6 : 4} 
                      className="chart-dot"
                    />
                    
                    {/* Hover hotspot */}
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={16}
                      fill="transparent"
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={() => setHoveredPoint(p)}
                      onMouseLeave={() => setHoveredPoint(null)}
                    />

                    {/* Date label */}
                    <text 
                      x={p.x} 
                      y={chartHeight - 10} 
                      textAnchor="middle" 
                      className="chart-axis-text"
                    >
                      {p.label}
                    </text>
                  </g>
                ))}

                {/* Tooltip Overlay */}
                {hoveredPoint && (
                  <g transform={`translate(${Math.min(hoveredPoint.x - 60, chartWidth - 145)}, ${Math.max(hoveredPoint.y - 65, 10)})`}>
                    <rect 
                      width="120" 
                      height="50" 
                      className="chart-tooltip-bg" 
                    />
                    <text x="12" y="20" className="chart-tooltip-title">
                      {format(parseISO(hoveredPoint.date), 'MMM dd')}
                    </text>
                    <text x="12" y="38" className="chart-tooltip-value">
                      ₹{hoveredPoint.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </text>
                  </g>
                )}
              </svg>
            </div>
          )}
        </CardBody>
      </Card>

      {/* Grid Sections: Category Breakdown & Recent Expenses */}
      <div className="dashboard-sections-grid">
        {/* Category Breakdown */}
        <Card>
          <CardHeader 
            title="Category Breakdown" 
            description="Expense distribution across categories"
          />
          <CardBody>
            {loading ? (
              <div className="stack-gap-4">
                <Skeleton height="24px" />
                <Skeleton height="24px" />
                <Skeleton height="24px" />
              </div>
            ) : sortedCategories.length === 0 ? (
              <EmptyState 
                icon={PieChart}
                title="No expenses logged yet"
                description="Add your first expense to see your category spending breakdown."
              />
            ) : (
              <div className="breakdown-list">
                {sortedCategories.map(([catName, amount]) => {
                  const percentage = totalAmount > 0 ? (amount / totalAmount) * 100 : 0;
                  return (
                    <div key={catName} className="breakdown-item">
                      <div className="breakdown-item-header">
                        <span className="breakdown-category-name">{catName}</span>
                        <span className="breakdown-category-amount">
                          ₹{amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })} ({percentage.toFixed(1)}%)
                        </span>
                      </div>
                      <div className="breakdown-bar-bg">
                        <div 
                          className="breakdown-bar-fill" 
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardBody>
        </Card>

        {/* Recent Expenses List */}
        <Card>
          <CardHeader 
            title="Recent Expenses" 
            description="Latest transactions recorded"
            action={<Link to="/expenses" className="link-action">View all →</Link>}
          />
          <CardBody>
            {loading ? (
              <div className="stack-gap-4">
                <Skeleton height="20px" />
                <Skeleton height="20px" />
                <Skeleton height="20px" />
              </div>
            ) : expenses.length === 0 ? (
              <EmptyState 
                icon={Receipt}
                title="No recent expenses"
                description="Your recent activity will appear here once you log an expense."
              />
            ) : (
              <div>
                {expenses.slice(0, 5).map((exp) => (
                  <div key={exp.id} className="recent-expense-item">
                    <div className="recent-expense-info">
                      <span className="recent-expense-title">{exp.title}</span>
                      <span className="recent-expense-date">
                        {exp.categoryName} • {format(new Date(exp.expenseDate), 'MMM dd, yyyy')}
                      </span>
                    </div>
                    <span className="recent-expense-amount">
                      ₹{exp.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
};

