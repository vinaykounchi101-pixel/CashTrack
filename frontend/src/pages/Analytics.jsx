import React, { useState, useMemo } from 'react';
import { useExpenses } from '../hooks/useExpenses';
import { useCategories } from '../hooks/useCategories';
import { Card, CardHeader, CardBody } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { Select } from '../components/common/Select';
import { Skeleton } from '../components/common/Skeleton';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { 
  TrendingUp, 
  ArrowUpRight, 
  ArrowDownRight, 
  BarChart3, 
  Calendar, 
  DollarSign, 
  FilterX 
} from 'lucide-react';
import { format, parseISO, subDays, differenceInDays } from 'date-fns';
import './Analytics.css';

export const Analytics = () => {
  const { expenses, loading, error, refetch } = useExpenses();
  const { categories } = useCategories();

  // Range States
  const [dateFrom, setDateFrom] = useState(() => {
    // Default to last 30 days
    const d = subDays(new Date(), 30);
    return format(d, 'yyyy-MM-dd');
  });
  const [dateTo, setDateTo] = useState(() => {
    return format(new Date(), 'yyyy-MM-dd');
  });
  const [selectedCategory, setSelectedCategory] = useState('');

  const [hoveredTrendPoint, setHoveredTrendPoint] = useState(null);
  const [hoveredCatBar, setHoveredCatBar] = useState(null);


  const hasActiveFilters = selectedCategory || dateFrom || dateTo;

  const handleClearFilters = () => {
    setSelectedCategory('');
    setDateFrom('');
    setDateTo('');
  };

  // Filtered Data based on user inputs
  const filteredExpenses = useMemo(() => {
    return expenses.filter((exp) => {
      if (selectedCategory && exp.categoryId.toString() !== selectedCategory) {
        return false;
      }
      if (dateFrom && exp.expenseDate < dateFrom) {
        return false;
      }
      if (dateTo && exp.expenseDate > dateTo) {
        return false;
      }
      return true;
    });
  }, [expenses, selectedCategory, dateFrom, dateTo]);

  // --- Aggregate Computations ---
  const stats = useMemo(() => {
    if (filteredExpenses.length === 0) {
      return { total: 0, average: 0, highest: 0, lowest: 0 };
    }

    const total = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);
    const amounts = filteredExpenses.map(e => e.amount);
    const highest = Math.max(...amounts);
    const lowest = Math.min(...amounts);

    // Compute range days
    let days = 1;
    if (dateFrom && dateTo) {
      days = Math.max(differenceInDays(parseISO(dateTo), parseISO(dateFrom)) + 1, 1);
    } else {
      // Find range from data
      const dates = filteredExpenses.map(e => new Date(e.expenseDate).getTime());
      const minD = new Date(Math.min(...dates));
      const maxD = new Date(Math.max(...dates));
      days = Math.max(differenceInDays(maxD, minD) + 1, 1);
    }
    const average = total / days;

    return { total, average, highest, lowest };
  }, [filteredExpenses, dateFrom, dateTo]);

  // --- Chart 1: Daily Trend Line Chart ---
  const trendData = useMemo(() => {
    if (filteredExpenses.length === 0) return [];
    
    // Group by date
    const groups = filteredExpenses.reduce((acc, exp) => {
      acc[exp.expenseDate] = (acc[exp.expenseDate] || 0) + exp.amount;
      return acc;
    }, {});

    // Sort dates
    return Object.entries(groups)
      .map(([date, amount]) => ({
        date,
        label: format(parseISO(date), 'MMM dd'),
        amount
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [filteredExpenses]);

  // --- Chart 2: Category Breakdown Vertical Bar Chart ---
  const categoryData = useMemo(() => {
    if (filteredExpenses.length === 0) return [];

    const groups = filteredExpenses.reduce((acc, exp) => {
      acc[exp.categoryName] = (acc[exp.categoryName] || 0) + exp.amount;
      return acc;
    }, {});

    return Object.entries(groups)
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount);
  }, [filteredExpenses]);

  // --- Chart 3: Monthly Spend Bar Chart ---
  const monthlyData = useMemo(() => {
    if (filteredExpenses.length === 0) return [];

    const groups = filteredExpenses.reduce((acc, exp) => {
      const monthLabel = format(parseISO(exp.expenseDate), 'MMM yyyy');
      const sortKey = format(parseISO(exp.expenseDate), 'yyyy-MM');
      if (!acc[sortKey]) {
        acc[sortKey] = { label: monthLabel, amount: 0 };
      }
      acc[sortKey].amount += exp.amount;
      return acc;
    }, {});

    return Object.entries(groups)
      .map(([key, data]) => ({ key, ...data }))
      .sort((a, b) => a.key.localeCompare(b.key));
  }, [filteredExpenses]);

  // Options for categories selector
  const categoryOptions = categories.map((cat) => ({
    value: cat.id.toString(),
    label: cat.name
  }));

  // SVG dimensions helper
  const renderLineChart = () => {
    if (trendData.length === 0) {
      return (
        <EmptyState 
          icon={TrendingUp}
          title="Insufficient data"
          description="Log more transactions across different days to view trends."
        />
      );
    }

    const width = 800;
    const height = 240;
    const paddingX = 60;
    const paddingY = 30;
    const usableW = width - 2 * paddingX;
    const usableH = height - 2 * paddingY;

    const maxVal = Math.max(...trendData.map(d => d.amount), 500);

    const points = trendData.map((d, index) => {
      const x = paddingX + (index * usableW) / Math.max(trendData.length - 1, 1);
      const y = height - paddingY - (d.amount / maxVal) * usableH;
      return { ...d, x, y };
    });

    const lineD = points.reduce((acc, p, i) => {
      return i === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`;
    }, '');

    const areaD = lineD 
      ? `${lineD} L ${points[points.length - 1].x} ${height - paddingY} L ${points[0].x} ${height - paddingY} Z`
      : '';

    return (
      <div className="svg-container">
        <svg viewBox={`0 0 ${width} ${height}`} className="analytics-svg">
          <defs>
            <linearGradient id="trendGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.25"/>
              <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.00"/>
            </linearGradient>
          </defs>

          {/* Gridlines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = paddingY + ratio * usableH;
            const gridVal = Math.round(maxVal * (1 - ratio));
            return (
              <g key={ratio} className="chart-grid-group">
                <line x1={paddingX} y1={y} x2={width - paddingX} y2={y} className="chart-grid-line" />
                <text x={paddingX - 12} y={y + 4} textAnchor="end" className="chart-axis-text">
                  ₹{gridVal}
                </text>
              </g>
            );
          })}

          {/* Area Fill */}
          {areaD && <path d={areaD} fill="url(#trendGradient)" />}

          {/* Curve */}
          {lineD && <path d={lineD} className="chart-line" />}

          {/* Points */}
          {points.map((p, i) => (
            <g key={i}>
              <circle 
                cx={p.x} 
                cy={p.y} 
                r={hoveredTrendPoint?.date === p.date ? 6 : 4} 
                className="chart-dot" 
              />
              <circle 
                cx={p.x} 
                cy={p.y} 
                r={16} 
                fill="transparent" 
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setHoveredTrendPoint(p)}
                onMouseLeave={() => setHoveredTrendPoint(null)}
              />
              {/* Show date axis labels selectively to prevent crowding */}
              {(trendData.length < 12 || i % Math.ceil(trendData.length / 8) === 0 || i === trendData.length - 1) && (
                <text x={p.x} y={height - 8} textAnchor="middle" className="chart-axis-text">
                  {p.label}
                </text>
              )}
            </g>
          ))}

          {/* Tooltip */}
          {hoveredTrendPoint && (
            <g transform={`translate(${Math.min(hoveredTrendPoint.x - 60, width - 145)}, ${Math.max(hoveredTrendPoint.y - 65, 10)})`}>
              <rect width="120" height="50" className="chart-tooltip-bg" />
              <text x="12" y="20" className="chart-tooltip-title">{hoveredTrendPoint.label}</text>
              <text x="12" y="38" className="chart-tooltip-value">₹{hoveredTrendPoint.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</text>
            </g>
          )}
        </svg>
      </div>
    );
  };

  const renderCategoryChart = () => {
    if (categoryData.length === 0) {
      return (
        <EmptyState 
          icon={BarChart3}
          title="No category distribution"
          description="Categories will appear here once transactions are logged."
        />
      );
    }

    const radius = 60;
    const strokeWidth = 22;
    const circumference = 2 * Math.PI * radius; // ~376.99
    
    const totalCategorySpend = categoryData.reduce((sum, d) => sum + d.amount, 0);

    // Apply segment gaps only when there are multiple categories
    const gapSize = categoryData.length > 1 ? 4 : 0;
    let cumulativePercent = 0;
    
    const slices = categoryData.map((d, index) => {
      const percent = d.amount / totalCategorySpend;
      const segmentLength = percent * circumference;
      const visualLength = Math.max(segmentLength - gapSize, 1);
      const strokeDasharray = `${visualLength.toFixed(2)} ${circumference.toFixed(2)}`;
      const strokeDashoffset = `${(-cumulativePercent * circumference).toFixed(2)}`;
      cumulativePercent += percent;
      
      const colorsList = [
        'var(--chart-1)',
        'var(--chart-2)',
        'var(--chart-3)',
        'var(--chart-4)',
        'var(--chart-5)',
        'var(--success)',
        'var(--info)'
      ];

      return {
        ...d,
        percent,
        strokeDasharray,
        strokeDashoffset,
        color: colorsList[index % colorsList.length]
      };
    });

    return (
      <div className="donut-chart-container">
        <div className="donut-chart-visual">
          <svg viewBox="0 0 200 200" className="donut-svg">
            <g transform="translate(100, 100)">
              <text textAnchor="middle" y="-6" className="donut-center-label">
                Total
              </text>
              <text textAnchor="middle" y="14" className="donut-center-value">
                ₹{totalCategorySpend.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </text>
            </g>

            <g transform="translate(100, 100) rotate(-90)">
              {slices.map((slice) => (
                <circle
                  key={slice.name}
                  cx="0"
                  cy="0"
                  r={radius}
                  fill="transparent"
                  stroke={slice.color}
                  strokeWidth={hoveredCatBar?.name === slice.name ? strokeWidth + 4 : strokeWidth}
                  strokeDasharray={slice.strokeDasharray}
                  strokeDashoffset={slice.strokeDashoffset}
                  className="donut-slice"
                  style={{
                    transformOrigin: '0px 0px',
                    transform: hoveredCatBar?.name === slice.name ? 'scale(1.04)' : 'scale(1)',
                    transition: 'stroke-width var(--dur-fast) var(--ease-out), transform var(--dur-fast) var(--ease-out)'
                  }}
                  onMouseEnter={() => setHoveredCatBar(slice)}
                  onMouseLeave={() => setHoveredCatBar(null)}
                />
              ))}
            </g>
          </svg>
        </div>


        <div className="donut-chart-legend">
          {slices.map((slice) => (
            <div 
              key={slice.name} 
              className={`legend-item ${hoveredCatBar?.name === slice.name ? 'active' : ''}`}
              onMouseEnter={() => setHoveredCatBar(slice)}
              onMouseLeave={() => setHoveredCatBar(null)}
            >
              <div className="legend-indicator-wrapper">
                <span className="legend-dot" style={{ backgroundColor: slice.color }} />
                <span className="legend-name">{slice.name}</span>
              </div>
              <div className="legend-value-wrapper">
                <span className="legend-percent">{(slice.percent * 100).toFixed(1)}%</span>
                <span className="legend-amount">₹{slice.amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };



  return (
    <div className="page-container">
      <header className="page-header">
        <div className="page-header-text">
          <h1>Analytics</h1>
          <p className="page-subtitle">Deep visual insights into your transaction logs and spendings</p>
        </div>
      </header>

      {/* Filter toolbar */}
      <div className="filter-toolbar" role="search" aria-label="Filter analytics">
        <div className="filter-item">
          <Select 
            placeholder="All Categories"
            options={categoryOptions}
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
          />
        </div>

        <div className="filter-item">
          <Input 
            type="date"
            placeholder="From Date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
        </div>

        <div className="filter-item">
          <Input 
            type="date"
            placeholder="To Date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
          />
        </div>

        {hasActiveFilters && (
          <div className="filter-actions">
            <Button onClick={handleClearFilters} variant="ghost" size="sm">
              <FilterX size={14} />
              <span>Clear</span>
            </Button>
          </div>
        )}
      </div>

      {error ? (
        <ErrorState 
          title="Connection to server failed"
          description="Could not load analytics metrics. Please ensure database and backend services are active."
          error={error}
          onRetry={refetch}
        />
      ) : loading ? (
        <div className="stack-gap-6">
          <div className="metric-grid">
            <Skeleton height="100px" />
            <Skeleton height="100px" />
            <Skeleton height="100px" />
          </div>
          <Skeleton height="280px" />
        </div>
      ) : filteredExpenses.length === 0 ? (
        <EmptyState 
          icon={BarChart3}
          title="No expense data found"
          description={hasActiveFilters ? "Try clearing your date and category filters to analyze your data." : "Add some transactions to see your financial analytics."}
          actionLabel={hasActiveFilters ? "Reset Filters" : "Go to Expenses"}
          onAction={hasActiveFilters ? handleClearFilters : undefined}
        />
      ) : (
        <div className="analytics-layout">
          {/* Summary Cards */}
          <section className="metric-grid" aria-label="Summary Statistics">
            <Card variant="metric" className="analytics-metric-card">
              <div className="card-metric-header">
                <span className="overline">Total Spent</span>
                <div className="card-metric-icon bg-success-light">
                  <TrendingUp size={18} className="text-success" />
                </div>
              </div>
              <div className="card-metric-body">
                <span className="metric-value">
                  ₹{stats.total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
                <div className="card-metric-footer">
                  <span className="label-caption">For the selected period</span>
                </div>
              </div>
            </Card>

            <Card variant="metric" className="analytics-metric-card">
              <div className="card-metric-header">
                <span className="overline">Average Daily Spend</span>
                <div className="card-metric-icon">
                  <DollarSign size={18} />
                </div>
              </div>
              <div className="card-metric-body">
                <span className="metric-value">
                  ₹{stats.average.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
                <div className="card-metric-footer">
                  <span className="label-caption">Weighted by calendar range</span>
                </div>
              </div>
            </Card>

            <Card variant="metric" className="analytics-metric-card">
              <div className="card-metric-header">
                <span className="overline">Highest Transaction</span>
                <div className="card-metric-icon bg-destructive-light">
                  <ArrowUpRight size={18} className="text-destructive" />
                </div>
              </div>
              <div className="card-metric-body">
                <span className="metric-value">
                  ₹{stats.highest.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
                <div className="card-metric-footer">
                  <span className="label-caption">Max single expense amount</span>
                </div>
              </div>
            </Card>
          </section>

          {/* Daily Trend Line Chart */}
          <Card className="chart-card">
            <CardHeader 
              title="Daily Spending Curve" 
              description="Line visualization of spending trends grouped by date"
            />
            <CardBody>
              {renderLineChart()}
            </CardBody>
          </Card>

          {/* Charts grid */}
          <div className="analytics-charts-grid">
            <Card>
              <CardHeader 
                title="Category Share" 
                description="Cumulative expense totals by category"
              />
              <CardBody>
                {renderCategoryChart()}
              </CardBody>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
};
