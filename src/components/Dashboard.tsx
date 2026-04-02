import React, { useState, useEffect } from 'react';
import Papa from 'papaparse';
import {
  PieChart,
  Pie,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  AreaChart,
  Area,
  CartesianGrid,
  Legend,
  Sector
} from 'recharts';
import { 
  ArrowUpRight,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Store,
  ShoppingBag,
  Loader2,
  Clock,
  Users,
  ChevronRight,
  User,
  Search,
  Filter,
  ExternalLink,
  Scale,
  Weight,
  UserCheck,
  Settings,
  LayoutDashboard,
  FileText,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { apiFetch, formatWeight } from '../lib/utils';
import SectionChart from './SectionChart';
import SettingsModal from './SettingsModal';


const parseDate = (dateStr: string) => {
  if (!dateStr) return new Date(NaN);
  
  // Try manual DD/MM/YYYY first to avoid MM/DD/YYYY ambiguity in new Date()
  const parts = dateStr.split('/');
  if (parts.length === 3) {
    const day = parseInt(parts[0]);
    const month = parseInt(parts[1]) - 1;
    const year = parseInt(parts[2]);
    const fullYear = year < 100 ? 2000 + year : year;
    const date = new Date(fullYear, month, day);
    if (!isNaN(date.getTime())) return date;
  }

  let date = new Date(dateStr);
  if (!isNaN(date.getTime())) return date;
  
  return new Date(NaN);
};

const translateReason = (reason: string) => {
  const mapping: Record<string, string> = {
  };
  return mapping[reason] || reason;
};

// Helper to get value from row with flexible key matching
const getVal = (row: any, key: string) => {
  if (!row) return undefined;
  if (row[key] !== undefined) return row[key];
  const normalizedKey = key.toLowerCase().trim();
  const actualKey = Object.keys(row).find(k => k.toLowerCase().trim() === normalizedKey);
  return actualKey ? row[actualKey] : undefined;
};

interface DataRow {
  Timestamp: string;
  Date: string;
  'Order Date'?: string;
  'Branch'?: string;
  'Density'?: string;
  'Cus Name'?: string;
  'Order Type'?: string;
  'Item Group'?: string;
  'Total Qty'?: string;
  'Total Weight'?: string;
  'G-Smith Date'?: string;
  'Due Date'?: string;
  'Goldsmith name'?: string;
  'Batt Section'?: string;
  'Setting Section '?: string;
  'Sapphat Section '?: string;
  'polishing Section '?: string;
  'Coasting Section '?: string;
  'Working Date'?: string;
  'Finished Date'?: string;
  'Type'?: string;
}

const CustomPieLegend = (props: any) => {
  const { payload } = props;
  if (!payload) return null;
  return (
    <div className="grid grid-cols-2 gap-x-12 gap-y-3 mt-8 px-4">
      {payload.map((entry: any, index: number) => (
        <div key={`item-${index}`} className="flex items-center justify-between group cursor-default">
          <div className="flex items-center space-x-3 overflow-hidden">
            <div 
              className="w-3.5 h-3.5 rounded-full shrink-0 shadow-sm" 
              style={{ backgroundColor: entry.color }}
            />
            <span className="text-[14px] font-bold text-gray-600 truncate group-hover:text-black transition-colors">
              {entry.value}
            </span>
          </div>
          <span className="text-[14px] font-bold text-gray-400 ml-4 tabular-nums">
            {entry.payload.value}
          </span>
        </div>
      ))}
    </div>
  );
};

const renderActiveShape = (props: any) => {
  const RADIAN = Math.PI / 180;
  const { cx, cy, midAngle, innerRadius, outerRadius, startAngle, endAngle, fill, payload, percent, value } = props;
  const sin = Math.sin(-RADIAN * midAngle);
  const cos = Math.cos(-RADIAN * midAngle);
  const sx = cx + (outerRadius + 10) * cos;
  const sy = cy + (outerRadius + 10) * sin;
  const mx = cx + (outerRadius + 30) * cos;
  const my = cy + (outerRadius + 30) * sin;
  const ex = mx + (cos >= 0 ? 1 : -1) * 22;
  const ey = my;
  const textAnchor = cos >= 0 ? 'start' : 'end';

  return (
    <g>
      <text x={cx} y={cy} dy={8} textAnchor="middle" fill={fill} className="text-[14px] font-bold">
        {payload.name}
      </text>
      <Sector
        cx={cx}
        cy={cy}
        innerRadius={innerRadius}
        outerRadius={outerRadius}
        startAngle={startAngle}
        endAngle={endAngle}
        fill={fill}
      />
      <Sector
        cx={cx}
        cy={cy}
        startAngle={startAngle}
        endAngle={endAngle}
        innerRadius={outerRadius + 6}
        outerRadius={outerRadius + 10}
        fill={fill}
      />
      <path d={`M${sx},${sy}L${mx},${my}L${ex},${ey}`} stroke={fill} fill="none" />
      <circle cx={ex} cy={ey} r={2} fill={fill} stroke="none" />
      <text x={ex + (cos >= 0 ? 1 : -1) * 12} y={ey} textAnchor={textAnchor} fill="#333" className="text-[12px] font-bold">{`${value} Qty`}</text>
      <text x={ex + (cos >= 0 ? 1 : -1) * 12} y={ey} dy={18} textAnchor={textAnchor} fill="#999" className="text-[11px]">
        {`(${(percent * 100).toFixed(1)}%)`}
      </text>
    </g>
  );
};

export default function Dashboard() {
  const [data, setData] = useState<DataRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedBranch, setSelectedBranch] = useState<string>('All');
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [selectedWeek, setSelectedWeek] = useState<string | null>(null);
  const [showAllMostUsed, setShowAllMostUsed] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'detail' | 'staff'>('overview');
  const [selectedDetail, setSelectedDetail] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string>('All');
  const [selectedType, setSelectedType] = useState<string>('All');
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [refreshing, setRefreshing] = useState(false);
  const [hiddenBars, setHiddenBars] = useState<string[]>([]);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [weightUnit, setWeightUnit] = useState<'gram' | 'kpy'>('gram');

  const toggleBarVisibility = (e: any) => {
    const { dataKey } = e;
    setHiddenBars(prev => 
      prev.includes(dataKey) 
        ? prev.filter(item => item !== dataKey) 
        : [...prev, dataKey]
    );
  };

  const [activeTopIndex, setActiveTopIndex] = useState<number>(-1);
  const [activeBottomIndex, setActiveBottomIndex] = useState<number>(-1);

  const onTopPieEnter = (_: any, index: number) => {
    setActiveTopIndex(index);
  };

  const onBottomPieEnter = (_: any, index: number) => {
    setActiveBottomIndex(index);
  };

  useEffect(() => {
    // Sync selectedDetail with selectedBranch if it's a branch
    if (activeTab === 'detail' && selectedDetail) {
      const allBranches = Array.from(new Set(data.map(row => getVal(row, 'Branch') || row['Branch အမည်']).filter(Boolean)));
      if (allBranches.includes(selectedDetail)) {
        if (selectedBranch !== 'All' && selectedBranch !== selectedDetail) {
          setSelectedDetail(selectedBranch);
        }
      }
    }
  }, [selectedBranch, activeTab, selectedDetail, data]);

  const fetchData = async (isInitial = false) => {
    if (isInitial) setLoading(true);
    else setRefreshing(true);
    
    try {
      const response = await apiFetch("/api/sales");
      if (!response.ok) throw new Error('Failed to fetch data');
      const jsonData = await response.json();
      
      const validData = (jsonData as DataRow[]).filter(
        row => row.Timestamp || row.Date || row['Order Date'] || row['Branch'] || row['Branch အမည်']
      );
      setData(validData);

      if (isInitial && validData.length > 0) {
        const currentMonthStr = new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' });
        const availableMonths = Array.from(new Set(validData.map(row => {
          const dateStr = getVal(row, 'Order Date') || getVal(row, 'Date') || getVal(row, 'Timestamp')?.split(' ')[0];
          if (dateStr) {
            const date = parseDate(dateStr);
            if (!isNaN(date.getTime())) {
              return date.toLocaleString('en-US', { month: 'long', year: 'numeric' });
            }
          }
          return null;
        }).filter(Boolean) as string[]));

        if (availableMonths.includes(currentMonthStr)) {
          setSelectedMonth(currentMonthStr);
        } else if (availableMonths.length > 0) {
          availableMonths.sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
          setSelectedMonth(availableMonths[0]);
        }
      }

      setLastUpdated(new Date());
      setLoading(false);
      setRefreshing(false);
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData(true);
    const interval = setInterval(() => fetchData(false), 30000); // Poll every 30 seconds
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#F7F3E3]">
        <div className="flex flex-col items-center space-y-4">
          <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
          <p className="text-[15px] font-medium text-gray-500">Fetching data...</p>
        </div>
      </div>
    );
  }

  const branches = ['All', ...Array.from(new Set(data.map(row => getVal(row, 'Branch') || row['Branch အမည်']).filter(Boolean)))];
  const types = ['All', ...Array.from(new Set(data.map(row => {
    const type = getVal(row, 'Type');
    const itemGroup = getVal(row, 'Item Group');
    return type || itemGroup;
  }).filter(Boolean)))];
  const months = ['All', ...Array.from(new Set(data.map(row => {
    const dateStr = row['Order Date'] || row.Date || row.Timestamp?.split(' ')[0];
    if (dateStr) {
      const date = parseDate(dateStr);
      if (!isNaN(date.getTime())) {
        return date.toLocaleString('en-US', { month: 'long', year: 'numeric' });
      }
    }
    return null;
  }).filter(Boolean) as string[]))].sort((a, b) => {
    if (a === 'All') return -1;
    if (b === 'All') return 1;
    try {
      return new Date(a as string).getTime() - new Date(b as string).getTime();
    } catch (e) {
      return 0;
    }
  });

  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Base filtering by branch and month
  let filteredData = data.filter(row => {
    const branch = getVal(row, 'Branch') || getVal(row, 'Branch အမည်');
    const branchMatch = selectedBranch === 'All' || branch === selectedBranch;
    
    const type = getVal(row, 'Type');
    const itemGroup = getVal(row, 'Item Group');
    const typeMatch = selectedType === 'All' || type === selectedType || itemGroup === selectedType;
    
    let monthMatch = selectedMonth === 'All';
    if (!monthMatch) {
      const dateStr = getVal(row, 'Order Date') || getVal(row, 'Date') || getVal(row, 'Timestamp')?.split(' ')[0];
      if (dateStr) {
        const date = parseDate(dateStr);
        if (!isNaN(date.getTime())) {
          monthMatch = date.toLocaleString('en-US', { month: 'long', year: 'numeric' }) === selectedMonth;
        }
      }
    }
    
    return branchMatch && monthMatch && typeMatch;
  });

  // Filter by selected week if active
  const weekFilteredData = selectedWeek 
    ? filteredData.filter(row => {
        const dateStr = getVal(row, 'Order Date') || getVal(row, 'Date') || getVal(row, 'Timestamp')?.split(' ')[0];
        if (dateStr) {
          const date = parseDate(dateStr);
          if (!isNaN(date.getTime())) {
            const startOfWeek = new Date(date);
            startOfWeek.setHours(0, 0, 0, 0);
            startOfWeek.setDate(date.getDate() - date.getDay());
            return startOfWeek.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) === selectedWeek;
          }
        }
        return false;
      })
    : filteredData;

  // Weekly counts for the chart (always show all days for the branch/week context)
  const weeklyCounts: Record<string, number> = { 'Sun': 0, 'Mon': 0, 'Tue': 0, 'Wed': 0, 'Thu': 0, 'Fri': 0, 'Sat': 0 };
  weekFilteredData.forEach(row => {
    const dateStr = getVal(row, 'Order Date') || getVal(row, 'Date') || getVal(row, 'Timestamp')?.split(' ')[0];
    if (dateStr) {
      const date = parseDate(dateStr);
      if (!isNaN(date.getTime())) {
        const dayName = days[date.getDay()];
        weeklyCounts[dayName]++;
      }
    }
  });

  const chartData = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => ({
    day,
    value: weeklyCounts[day]
  }));

  // Further filter by selected day if active
  const displayData = selectedDay 
    ? weekFilteredData.filter(row => {
        const dateStr = getVal(row, 'Order Date') || getVal(row, 'Date') || getVal(row, 'Timestamp')?.split(' ')[0];
        if (dateStr) {
          const date = parseDate(dateStr);
          return !isNaN(date.getTime()) && days[date.getDay()] === selectedDay;
        }
        return false;
      })
    : weekFilteredData;

  const totalTransactions = displayData.length;

  // Hourly Data (Peak Hours)
  const hourlyCounts: Record<number, number> = {};
  for (let i = 0; i < 24; i++) hourlyCounts[i] = 0;

  displayData.forEach(row => {
    if (row.Timestamp) {
      const timePart = row.Timestamp.split(' ')[1];
      if (timePart) {
        const hour = parseInt(timePart.split(':')[0]);
        if (!isNaN(hour)) hourlyCounts[hour]++;
      }
    }
  });

  const hourlyChartData = Object.entries(hourlyCounts).map(([hour, count]) => ({
    hour: `${hour}:00`,
    count
  })).filter(d => parseInt(d.hour) >= 8 && parseInt(d.hour) <= 21);

  const dailyAvg = (filteredData.length / 7).toFixed(1);

  // Item Group Distribution
  const itemGroupCounts: Record<string, number> = {};
  displayData.forEach(row => {
    const group = getVal(row, 'Item Group') || 'Item Group';
    const qty = parseFloat(getVal(row, 'Item Qty') || getVal(row, 'Total Qty') || getVal(row, 'Qty') || '0');
    itemGroupCounts[group] = (itemGroupCounts[group] || 0) + (isNaN(qty) ? 0 : qty);
  });

  const itemMainGroupData = Object.entries(itemGroupCounts)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  let totalVisitors = 0;
  let totalQty = 0;
  let totalWeight = 0;

  let goldTransactions = 0;
  let goldQty = 0;
  let goldWeight = 0;

  let diamondTransactions = 0;
  let diamondQty = 0;
  let diamondWeight = 0;

  displayData.forEach(row => {
    const size = row['တဖွဲ့တွင်ပါဝင်သောလူဦးရေ'] || '1';
    const numSize = parseInt(size);
    if (!isNaN(numSize)) {
      totalVisitors += numSize;
    }

    const qty = parseFloat(getVal(row, 'Item Qty') || getVal(row, 'Total Qty') || getVal(row, 'Qty') || getVal(row, 'Pcs') || getVal(row, 'Piece') || '0');
    
    let weight = 0;
    const gramVal = getVal(row, 'Gram') || getVal(row, 'Total Weight') || getVal(row, 'Weight');
    if (gramVal) {
      weight = parseFloat(gramVal);
    } else {
      const caratVal = getVal(row, 'Carat') || getVal(row, 'Ct') || getVal(row, 'Diamond Weight') || getVal(row, 'Dia Wt') || getVal(row, 'Dia Weight');
      if (caratVal) {
        weight = parseFloat(caratVal) * 0.2; // Convert Carat to Gram (1ct = 0.2g)
      }
    }

    const type = String(getVal(row, 'Type') || '').toLowerCase();
    const itemGroup = String(getVal(row, 'Item Group') || '').toLowerCase();
    const orderType = String(getVal(row, 'Order Type') || '').toLowerCase();
    const itemName = String(getVal(row, 'Item Name') || '').toLowerCase();
    const description = String(getVal(row, 'Description') || getVal(row, 'Remark') || getVal(row, 'Note') || '').toLowerCase();
    const combinedType = (type + ' ' + itemGroup + ' ' + orderType + ' ' + itemName + ' ' + description).trim();

    if (!isNaN(qty)) totalQty += qty;
    if (!isNaN(weight)) totalWeight += weight;

    const isDiamond = combinedType.includes('diamond') || combinedType.includes('စိန်') || combinedType.includes('dia') || combinedType.includes('gem') || combinedType.includes('stone');
    const isGold = (combinedType.includes('gold') || combinedType.includes('ရွှေ')) && !isDiamond;

    if (isGold) {
      goldTransactions++;
      if (!isNaN(qty)) goldQty += qty;
      if (!isNaN(weight)) goldWeight += weight;
    } else if (isDiamond) {
      diamondTransactions++;
      if (!isNaN(qty)) diamondQty += qty;
      if (!isNaN(weight)) diamondWeight += weight;
    }
  });

  // Top 7 Items
  const itemCounts: Record<string, number> = {};
  displayData.forEach(row => {
    const item = getVal(row, 'Item Name') || translateReason(getVal(row, 'Item Group') || 'Item Group');
    const qty = parseFloat(getVal(row, 'Item Qty') || getVal(row, 'Total Qty') || getVal(row, 'Qty') || '0');
    itemCounts[item] = (itemCounts[item] || 0) + (isNaN(qty) ? 0 : qty);
  });

  const topItemsData = Object.entries(itemCounts)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 7);

  const totalTopQty = topItemsData.reduce((sum, item) => sum + item.value, 0);
  const topItemsPieData = topItemsData.map(item => ({
    ...item,
    percent: totalTopQty > 0 ? (item.value / totalTopQty) * 100 : 0
  }));

  // Bottom 7 Items
  const bottomItemsData = Object.entries(itemCounts)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => a.value - b.value)
    .filter(item => item.value > 0)
    .slice(0, 7)
    .sort((a, b) => b.value - a.value);

  const totalBottomQty = bottomItemsData.reduce((sum, item) => sum + item.value, 0);
  const bottomItemsPieData = bottomItemsData.map(item => ({
    ...item,
    percent: totalBottomQty > 0 ? (item.value / totalBottomQty) * 100 : 0
  }));

  // Most Used
  const branchCounts: Record<string, number> = {};
  displayData.forEach(row => {
    const key = selectedBranch === 'All' 
      ? (getVal(row, 'Branch') || row['Branch အမည်'] || 'Unknown') 
      : (getVal(row, 'Goldsmith name') || 'Unknown');
    const qty = parseInt(getVal(row, 'Qty') || '1') || 1;
    branchCounts[key] = (branchCounts[key] || 0) + qty;
  });

  const mostUsedData = Object.entries(branchCounts)
    .map(([name, count]) => ({
      name,
      count,
      percent: ((count / (totalTransactions || 1)) * 100).toFixed(0) + '%',
      color: name.includes('Branch 1') ? '#2563EB' : name.includes('Branch 2') ? '#5856D6' : '#AF52DE'
    }))
    .sort((a, b) => b.count - a.count);

  const mostUsed = showAllMostUsed ? mostUsedData : mostUsedData.slice(0, 5);

  // Order type Distribution
  const orderTypeCounts: Record<string, number> = {};
  displayData.forEach(row => {
    const type = getVal(row, 'Order Type') || 'Other';
    const qty = parseFloat(getVal(row, 'Item Qty') || getVal(row, 'Total Qty') || getVal(row, 'Qty') || '0');
    orderTypeCounts[type] = (orderTypeCounts[type] || 0) + (isNaN(qty) ? 0 : qty);
  });

  const categories = Object.entries(orderTypeCounts)
    .map(([name, count]) => ({
      name,
      count,
      percent: (count / (totalQty || 1)) * 100,
      color: name.toLowerCase().includes('cus') ? '#007AFF' : name.toLowerCase().includes('shop') ? '#34C759' : '#8E8E93'
    }))
    .sort((a, b) => b.count - a.count);

  // Calculate Trend Data for Overview
  const weeklyData: Record<string, { 
    transactions: number; 
    visitors: number; 
    qty: number; 
    weight: number;
    [key: string]: number;
  }> = {};
  filteredData.forEach(row => {
    const dateStr = getVal(row, 'Order Date') || getVal(row, 'Date') || getVal(row, 'Timestamp')?.split(' ')[0];
    if (dateStr) {
      const date = parseDate(dateStr);
      if (!isNaN(date.getTime())) {
        const startOfWeek = new Date(date);
        startOfWeek.setHours(0, 0, 0, 0);
        startOfWeek.setDate(date.getDate() - date.getDay());
        const weekKey = startOfWeek.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
        
        if (!weeklyData[weekKey]) {
          weeklyData[weekKey] = { 
            transactions: 0, 
            visitors: 0, 
            qty: 0, 
            weight: 0
          };
        }
        
        weeklyData[weekKey].transactions += 1;
        const size = parseInt(getVal(row, 'တဖွဲ့တွင်ပါဝင်သောလူဦးရေ') || '1');
        if (!isNaN(size)) {
          weeklyData[weekKey].visitors += size;
        }

        const qty = parseFloat(getVal(row, 'Total Qty') || getVal(row, 'Qty') || '0');
        const weight = parseFloat(getVal(row, 'Total Weight') || '0');
        
        let reason = translateReason(getVal(row, 'ဆိုင်သို့လာသောအကြောင်းအရင်း'));
        if (!reason || reason === 'Item Group') {
          reason = translateReason(getVal(row, 'Item Group') || 'Item Group');
        }

        if (!isNaN(qty)) {
          weeklyData[weekKey].qty += qty;
          weeklyData[weekKey][reason] = (weeklyData[weekKey][reason] || 0) + qty;
        }

        if (!isNaN(weight)) {
          weeklyData[weekKey].weight += weight;
          weeklyData[weekKey][reason + '_weight'] = (weeklyData[weekKey][reason + '_weight'] || 0) + weight;
        }
      }
    }
  });

  const trendData = Object.entries(weeklyData)
    .map(([week, counts]) => ({ 
      week, 
      count: counts.transactions, 
      visitorCount: counts.visitors,
      qty: counts.qty,
      weight: counts.weight,
      ...counts
    }))
    .sort((a, b) => new Date(a.week).getTime() - new Date(b.week).getTime())
    .map((item, index) => ({
      ...item,
      weekLabel: `Week ${index + 1}`
    }));

  // Shop distribution with visit categories
  const shopVisitDistribution: Record<string, any> = {};
  displayData.forEach(row => {
    const shop = getVal(row, 'Branch') || row['Branch အမည်'] || 'Unknown';
    const reason = translateReason(getVal(row, 'Item Group') || 'Item Group');
    const qty = parseFloat(getVal(row, 'Total Qty') || getVal(row, 'Qty') || '0');
    
    if (!shopVisitDistribution[shop]) {
      shopVisitDistribution[shop] = { name: shop, total: 0, totalQty: 0, totalWeight: 0 };
    }
    const validQty = isNaN(qty) ? 0 : qty;
    const weight = parseFloat(getVal(row, 'Total Weight') || getVal(row, 'Weight') || '0');
    const validWeight = isNaN(weight) ? 0 : weight;
    
    shopVisitDistribution[shop][reason] = (shopVisitDistribution[shop][reason] || 0) + validQty;
    shopVisitDistribution[shop][reason + '_weight'] = (shopVisitDistribution[shop][reason + '_weight'] || 0) + validWeight;
    shopVisitDistribution[shop].total += 1;
    shopVisitDistribution[shop].totalQty += validQty;
    shopVisitDistribution[shop].totalWeight += validWeight;
  });

  const shopDistribution = Object.values(shopVisitDistribution)
    .sort((a, b) => b.totalQty - a.totalQty);

  const allReasons: string[] = Array.from(new Set(filteredData.map(row => {
    return translateReason(getVal(row, 'Item Group') || 'Item Group');
  })));
  const reasonColors: Record<string, string> = {
    'Purchase': '#34C759',
    'Repair': '#FF9500',
    'Sales': '#FF3B30',
    'Exchange': '#5856D6',
    'View Only': '#AF52DE',
    'Item Group': '#8E8E93',
    // Item Group colors
    'Gold': '#FFD700',
    'ရွှေ': '#FFD700',
    'Diamond': '#B9F2FF',
    'စိန်': '#B9F2FF',
    'Platinum': '#E5E4E2',
    'Silver': '#C0C0C0',
    'Gemstone': '#FF1493',
    'White Gold': '#F5F5F5',
    'Rose Gold': '#B76E79'
  };

  // Function to get color with fallback
  const getReasonColor = (reason: string) => {
    if (reasonColors[reason]) return reasonColors[reason];
    // Simple hash for dynamic colors if not predefined
    let hash = 0;
    for (let i = 0; i < reason.length; i++) {
      hash = reason.charCodeAt(i) + ((hash << 5) - hash);
    }
    const c = (hash & 0x00FFFFFF).toString(16).toUpperCase();
    return "#" + "00000".substring(0, 6 - c.length) + c;
  };

  return (
    <div className="relative">
      <AnimatePresence>
        {refreshing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: [0.4, 1, 0.4] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
            className="fixed top-0 left-0 right-0 h-1 bg-blue-600 z-[100]"
          />
        )}
      </AnimatePresence>
      <div className="max-w-full min-h-screen pb-12 px-4 md:px-12 lg:px-16 pt-8">
      <header className="mb-10 flex flex-col gap-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-4xl font-bold tracking-tight text-black">29 Jewellery Order</h1>
              <div className="flex items-center gap-1.5 bg-emerald-50 px-2 py-1 rounded-full border border-emerald-100 mt-1">
                <div className={`w-2 h-2 rounded-full bg-emerald-500 ${refreshing ? 'animate-pulse' : ''}`} />
                <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">Live</span>
              </div>
            </div>
            <div className="flex items-center gap-2 mt-1">
              <p className="text-[13px] text-gray-400 font-medium">
                Last Updated - {lastUpdated.toLocaleTimeString()}
              </p>
              {refreshing && (
                <div className="flex items-center gap-1.5 px-2 py-0.5 bg-blue-50 rounded-full border border-blue-100">
                  <Loader2 className="w-3 h-3 text-blue-600 animate-spin" />
                  <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">Updating</span>
                </div>
              )}
            </div>
          </div>
          
          <div className="flex p-1 bg-gray-100/80 rounded-full w-full sm:w-auto shadow-inner">
            <button 
              onClick={() => setActiveTab('overview')}
              className={`flex-1 sm:flex-none flex items-center justify-center px-8 py-2 rounded-full text-[14px] font-bold transition-all ${activeTab === 'overview' ? 'bg-white text-blue-600 shadow-md' : 'text-slate-400 hover:text-slate-600'}`}
            >
              Overview
            </button>
            <button 
              onClick={() => setActiveTab('staff')}
              className={`flex-1 sm:flex-none flex items-center justify-center px-8 py-2 rounded-full text-[14px] font-bold transition-all ${activeTab === 'staff' ? 'bg-white text-blue-600 shadow-md' : 'text-slate-400 hover:text-slate-600'}`}
            >
              Goldsmiths
            </button>
            <button 
              onClick={() => setActiveTab('detail')}
              className={`flex-1 sm:flex-none flex items-center justify-center px-8 py-2 rounded-full text-[14px] font-bold transition-all ${activeTab === 'detail' ? 'bg-white text-blue-600 shadow-md' : 'text-slate-400 hover:text-slate-600'} ${!selectedDetail ? 'opacity-50 cursor-not-allowed' : ''}`}
              disabled={!selectedDetail}
            >
              {selectedDetail ? selectedDetail : 'Detail'}
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-end gap-3">
          {selectedDetail && (
            <div className="flex items-center gap-3 px-4 py-2 bg-blue-50 rounded-full border border-blue-100 mr-auto">
              <span className="text-[13px] font-bold text-blue-600">Selected: {selectedDetail}</span>
              <button 
                onClick={() => {
                  setSelectedDetail(null);
                  if (activeTab === 'detail') setActiveTab('overview');
                }}
                className="p-1 hover:bg-blue-100 rounded-full transition-colors"
                title="Clear Selection"
              >
                <X className="w-4 h-4 text-blue-600" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-2 overflow-x-auto pb-2 sm:pb-0 no-scrollbar">
            <button
              onClick={() => setIsSettingsOpen(true)}
              className="p-2 bg-white rounded-full shadow-sm border border-black/5 text-gray-400 hover:text-blue-600 transition-colors"
              title="Settings"
            >
              <Settings className="w-5 h-5" />
            </button>
            <div className="h-6 w-px bg-gray-200 mx-1" />
            <div className="flex items-center gap-2 bg-white p-1 rounded-full shadow-sm border border-black/5">
              <span className="text-[10px] font-bold text-slate-400 ml-3 uppercase tracking-[0.1em]">Month</span>
              <select 
                value={selectedMonth}
                onChange={(e) => {
                  setSelectedMonth(e.target.value);
                  setSelectedDay(null);
                  setSelectedWeek(null);
                  setShowAllMostUsed(false);
                }}
                className="bg-transparent border-none rounded-full px-2 py-1 text-[13px] font-bold text-blue-600 focus:ring-0 cursor-pointer"
              >
                {months.map(m => <option key={m} value={m}>{m === 'All' ? 'All' : m}</option>)}
              </select>
            </div>
            <div className="flex items-center gap-2 bg-white p-1 rounded-full shadow-sm border border-black/5">
              <span className="text-[10px] font-bold text-slate-400 ml-3 uppercase tracking-[0.1em]">Branch</span>
              <select 
                value={selectedBranch}
                onChange={(e) => {
                  setSelectedBranch(e.target.value);
                  setSelectedDay(null);
                  setShowAllMostUsed(false);
                }}
                className="bg-transparent border-none rounded-full px-2 py-1 text-[13px] font-bold text-blue-600 focus:ring-0 cursor-pointer"
              >
                {branches.map(b => <option key={b} value={b}>{b === 'All' ? 'All' : b}</option>)}
              </select>
            </div>
            <div className="flex items-center gap-2 bg-white p-1 rounded-full shadow-sm border border-black/5">
              <span className="text-[10px] font-bold text-slate-400 ml-3 uppercase tracking-[0.1em]">Type</span>
              <select 
                value={selectedType}
                onChange={(e) => {
                  setSelectedType(e.target.value);
                  setSelectedDay(null);
                  setShowAllMostUsed(false);
                }}
                className="bg-transparent border-none rounded-full px-2 py-1 text-[13px] font-bold text-blue-600 focus:ring-0 cursor-pointer"
              >
                {types.map(t => <option key={t} value={t}>{t === 'All' ? 'All' : t}</option>)}
              </select>
            </div>
            <div className="flex items-center gap-2 bg-white p-1 rounded-full shadow-sm border border-black/5">
              <span className="text-[10px] font-bold text-slate-400 ml-3 uppercase tracking-[0.1em]">Unit</span>
              <select 
                value={weightUnit}
                onChange={(e) => setWeightUnit(e.target.value as 'gram' | 'kpy')}
                className="bg-transparent border-none rounded-full px-2 py-1 text-[13px] font-bold text-blue-600 focus:ring-0 cursor-pointer"
              >
                <option value="gram">Gram (g)</option>
                <option value="kpy">K, P, Y</option>
              </select>
            </div>
          </div>
        </div>
      </header>

      {/* Summary Stats - Visible in all tabs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-[32px] p-8 shadow-[0_8px_40px_rgba(0,0,0,0.04)] border border-gray-50 flex flex-col"
        >
          <div className="flex justify-between items-start mb-6">
            <p className="text-[11px] font-bold text-gray-400 uppercase tracking-[0.15em]">Total Transaction</p>
            <div className="w-10 h-10 rounded-2xl bg-blue-50/50 flex items-center justify-center">
              <ShoppingBag className="w-5 h-5 text-blue-500" />
            </div>
          </div>
          <h4 className="text-4xl font-bold text-gray-900 tracking-tight mb-8">
            {totalTransactions.toLocaleString()}
          </h4>
          <div className="mt-auto pt-6 border-t border-gray-50 flex gap-8">
            <div className="flex flex-col">
              <span className="text-[10px] font-bold text-gray-300 uppercase tracking-wider mb-1">Gold</span>
              <span className="text-sm font-bold text-emerald-500">{goldTransactions.toLocaleString()}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] font-bold text-gray-300 uppercase tracking-wider mb-1">Diamond</span>
              <span className="text-sm font-bold text-blue-500">{diamondTransactions.toLocaleString()}</span>
            </div>
          </div>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white rounded-[32px] p-8 shadow-[0_8px_40px_rgba(0,0,0,0.04)] border border-gray-50 flex flex-col"
        >
          <div className="flex justify-between items-start mb-6">
            <p className="text-[11px] font-bold text-gray-400 uppercase tracking-[0.15em]">Total Quantity</p>
            <div className="w-10 h-10 rounded-2xl bg-emerald-50/50 flex items-center justify-center">
              <Scale className="w-5 h-5 text-emerald-500" />
            </div>
          </div>
          <h4 className="text-4xl font-bold text-gray-900 tracking-tight mb-8">
            {totalQty.toLocaleString()}
          </h4>
          <div className="mt-auto pt-6 border-t border-gray-50 flex gap-8">
            <div className="flex flex-col">
              <span className="text-[10px] font-bold text-gray-300 uppercase tracking-wider mb-1">Gold</span>
              <span className="text-sm font-bold text-emerald-500">{goldQty.toLocaleString()}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] font-bold text-gray-300 uppercase tracking-wider mb-1">Diamond</span>
              <span className="text-sm font-bold text-blue-500">{diamondQty.toLocaleString()}</span>
            </div>
          </div>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-white rounded-[32px] p-8 shadow-[0_8px_40px_rgba(0,0,0,0.04)] border border-gray-50 flex flex-col"
        >
          <div className="flex justify-between items-start mb-6">
            <p className="text-[11px] font-bold text-gray-400 uppercase tracking-[0.15em]">Total Weight</p>
            <div className="w-10 h-10 rounded-2xl bg-indigo-50/50 flex items-center justify-center">
              <Weight className="w-5 h-5 text-indigo-500" />
            </div>
          </div>
          <h4 className="text-4xl font-bold text-gray-900 tracking-tight mb-8">
            {formatWeight(totalWeight, weightUnit)}
          </h4>
          <div className="mt-auto pt-6 border-t border-gray-50 flex gap-8">
            <div className="flex flex-col">
              <span className="text-[10px] font-bold text-gray-300 uppercase tracking-wider mb-1">Gold</span>
              <span className="text-sm font-bold text-emerald-500">{formatWeight(goldWeight, weightUnit)}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] font-bold text-gray-300 uppercase tracking-wider mb-1">Diamond</span>
              <span className="text-sm font-bold text-blue-500">{formatWeight(diamondWeight, weightUnit)}</span>
            </div>
          </div>
        </motion.div>
      </div>

      {activeTab === 'overview' ? (
      <div className="space-y-8">
        {/* Weekly Transaction Trend at the top */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <h3 className="text-[19px] font-bold text-black mb-4 px-1">Weekly Transaction Trend</h3>
          <div className="ios-card p-6 h-80">
            {trendData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F2F2F7" />
                  <XAxis 
                    dataKey="weekLabel" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 12, fill: '#8E8E93' }}
                  />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#8E8E93' }} />
                  <Tooltip 
                    cursor={{ fill: 'rgba(0,0,0,0.03)', radius: 8 }}
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload;
                        return (
                          <div className="bg-black/90 backdrop-blur-xl text-white px-3 py-2 rounded-xl text-[11px] font-semibold shadow-2xl min-w-[160px]">
                            <p className="font-bold border-b border-white/20 pb-1.5 mb-1.5">
                              {`${data.weekLabel} (${data.week})`}
                            </p>
                            <div className="space-y-0.5 mb-2">
                              <div className="flex justify-between gap-3">
                                <span className="text-gray-400">Total Transactions -</span>
                                <span className="text-[#D4AF37]">{data.count}</span>
                              </div>
                              <div className="flex justify-between gap-3">
                                <span className="text-gray-400">Total Qty -</span>
                                <span className="text-emerald-400">{data.qty}</span>
                              </div>
                              <div className="flex justify-between gap-3">
                                <span className="text-gray-400">Total Weight -</span>
                                <span className="text-orange-400">{formatWeight(data.weight, weightUnit)}</span>
                              </div>
                            </div>
                            
                            <div className="border-t border-white/10 pt-1.5 space-y-0.5">
                              <p className="text-[9px] uppercase tracking-wider text-gray-500 mb-1">Qty and Weight by Item Group</p>
                              {allReasons.map(reason => data[reason] ? (
                                <div key={reason} className="flex justify-between items-center gap-3 mb-0.5">
                                  <span className="flex items-center text-[10px]">
                                    <div className="w-1 h-1 rounded-full mr-1.5" style={{ backgroundColor: getReasonColor(reason) }} />
                                    {reason}
                                  </span>
                                  <div className="flex gap-1.5 text-[10px]">
                                    <span className="text-emerald-400">{data[reason]} Qty</span>
                                    <span className="text-gray-400">|</span>
                                    <span className="text-orange-400">{formatWeight(data[reason + '_weight'] || 0, weightUnit)}</span>
                                  </div>
                                </div>
                              ) : null)}
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar 
                    dataKey="qty" 
                    name="Qty"
                    radius={[4, 4, 0, 0]} 
                    barSize={20}
                    onClick={(data) => {
                      setSelectedWeek(data.week);
                      setSelectedDay(null);
                    }}
                    className="cursor-pointer"
                  >
                    {trendData.map((entry, index) => (
                      <Cell 
                        key={`cell-qty-${index}`} 
                        fill={selectedWeek === entry.week ? '#2563EB' : '#D1D1D6'} 
                        className="transition-all duration-300 hover:opacity-80"
                      />
                    ))}
                  </Bar>
                  <Bar 
                    dataKey="weight" 
                    name="Total Weight"
                    radius={[4, 4, 0, 0]} 
                    barSize={20}
                    onClick={(data) => {
                      setSelectedWeek(data.week);
                      setSelectedDay(null);
                    }}
                    className="cursor-pointer"
                  >
                    {trendData.map((entry, index) => (
                      <Cell 
                        key={`cell-weight-${index}`} 
                        fill={selectedWeek === entry.week ? '#34C759' : '#A7E9AF'} 
                        className="transition-all duration-300 hover:opacity-80"
                      />
                    ))}
                  </Bar>
                  <Legend 
                    verticalAlign="top" 
                    align="right" 
                    iconType="circle"
                    wrapperStyle={{ paddingBottom: '20px', fontSize: '12px', fontWeight: 600 }}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-gray-400 font-medium">
                No data available for the selected filters
              </div>
            )}
          </div>
        </motion.section>

        {/* Shop Distribution Section (Full Width) */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <div className="flex justify-between items-center mb-4 px-1">
            <h3 className="text-[19px] font-bold text-black flex items-center">
              Shop Distribution
            </h3>
            {selectedDetail && (
              <button 
                onClick={() => setSelectedDetail(null)}
                className="text-[12px] font-semibold text-blue-600 hover:text-blue-700 transition-colors flex items-center bg-blue-50 px-3 py-1 rounded-full"
              >
                Clear Selection
              </button>
            )}
          </div>
          <div className="ios-card p-6 h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={shopDistribution} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F2F2F7" />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 11, fill: '#8E8E93', fontWeight: 500 }}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#8E8E93' }} />
                <Tooltip 
                  cursor={{ fill: 'rgba(0,0,0,0.03)', radius: 8 }}
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-black/90 backdrop-blur-xl text-white px-3 py-2 rounded-xl text-[11px] font-semibold shadow-2xl min-w-[160px]">
                          <p className="font-bold border-b border-white/20 pb-1.5 mb-1.5">{label}</p>
                          <div className="space-y-0.5 mb-2">
                            <div className="flex justify-between gap-3">
                              <span className="text-gray-400">Total Orders -</span>
                              <span className="text-[#D4AF37]">{data.total}</span>
                            </div>
                            <div className="flex justify-between gap-3">
                              <span className="text-gray-400">Total Qty -</span>
                              <span className="text-emerald-400">{data.totalQty}</span>
                            </div>
                            <div className="flex justify-between gap-3">
                              <span className="text-gray-400">Total Weight -</span>
                              <span className="text-orange-400">{formatWeight(data.totalWeight, weightUnit)}</span>
                            </div>
                          </div>
                          <p className="text-[9px] uppercase tracking-wider text-gray-500 mb-1">Qty and Weight by Item Group</p>
                          {allReasons.map(reason => data[reason] ? (
                            <div key={reason} className="flex justify-between items-center gap-3 mb-0.5">
                              <span className="flex items-center text-[10px]">
                                <div className="w-1 h-1 rounded-full mr-1.5" style={{ backgroundColor: getReasonColor(reason) }} />
                                {reason}
                              </span>
                              <div className="flex gap-1.5 text-[10px]">
                                <span className="text-emerald-400">{data[reason]} Qty</span>
                                <span className="text-gray-400">|</span>
                                <span className="text-orange-400">{formatWeight(data[reason + '_weight'] || 0, weightUnit)}</span>
                              </div>
                            </div>
                          ) : null)}
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend 
                  verticalAlign="top" 
                  align="right" 
                  iconType="circle" 
                  wrapperStyle={{ fontSize: '11px', paddingBottom: '20px' }}
                  onClick={toggleBarVisibility}
                  style={{ cursor: 'pointer' }}
                />
                {allReasons.map((reason) => (
                  <Bar 
                    key={reason}
                    dataKey={reason} 
                    name={reason}
                    stackId="a"
                    fill={getReasonColor(reason)}
                    radius={[0, 0, 0, 0]}
                    barSize={20}
                    animationDuration={1500}
                    hide={hiddenBars.includes(reason)}
                    onClick={(data) => {
                      if (data && data.name) {
                        if (selectedDetail === data.name) {
                          setSelectedDetail(null);
                        } else {
                          setSelectedDetail(data.name);
                          setActiveTab('detail');
                        }
                      }
                    }}
                    style={{ cursor: 'pointer' }}
                  >
                    {shopDistribution.map((entry, index) => (
                      <Cell 
                        key={`cell-${reason}-${index}`}
                        fill={getReasonColor(reason)}
                        fillOpacity={!selectedDetail || selectedDetail === entry.name ? 0.6 : 0.15}
                      />
                    ))}
                  </Bar>
                ))}
                <Bar 
                  dataKey="totalWeight" 
                  name="Total Weight"
                  fill="#22c55e"
                  radius={[0, 4, 4, 0]}
                  barSize={20}
                  animationDuration={1500}
                  hide={hiddenBars.includes('totalWeight')}
                  onClick={(data) => {
                    if (data && data.name) {
                      if (selectedDetail === data.name) {
                        setSelectedDetail(null);
                      } else {
                        setSelectedDetail(data.name);
                        setActiveTab('detail');
                      }
                    }
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  {shopDistribution.map((entry, index) => (
                    <Cell 
                      key={`cell-weight-${index}`}
                      fill="#22c55e"
                      fillOpacity={!selectedDetail || selectedDetail === entry.name ? 0.6 : 0.15}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Summary & Peak Hours */}
        <div className="lg:col-span-7 space-y-8">
          {/* Main Summary Card */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="ios-card p-6"
          >
            <div className="flex justify-between items-start mb-6">
              <div className="flex gap-8 md:gap-12 flex-wrap">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1">
                    Total Transactions
                  </p>
                  <h2 className="text-3xl md:text-4xl font-bold text-black tracking-tight">
                    {totalTransactions}
                  </h2>
                  <div className="flex items-center mt-1 text-[12px] text-gray-500">
                    <span>Transactions</span>
                  </div>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1">
                    Total Qty
                  </p>
                  <h2 className="text-3xl md:text-4xl font-bold text-black tracking-tight">
                    {totalQty}
                  </h2>
                  <div className="flex items-center mt-1 text-[12px] text-gray-500">
                    <span>Qty</span>
                  </div>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1">
                    Total Weight
                  </p>
                  <h2 className="text-3xl md:text-4xl font-bold text-black tracking-tight">
                    {totalWeight.toFixed(2)}
                  </h2>
                  <div className="flex items-center mt-1 text-[12px] text-gray-500">
                    <span>Weight</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Chart */}
            <div className="h-64 w-full mt-8">
              <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F2F2F7" />
              <XAxis 
                dataKey="day" 
                axisLine={false} 
                tickLine={false} 
                tick={{ fontSize: 13, fill: '#8E8E93', fontWeight: 500 }}
                dy={10}
              />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#8E8E93' }} />
              <Tooltip 
                cursor={{ fill: 'rgba(0,0,0,0.03)', radius: 8 }}
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    return (
                      <div className="bg-black/90 backdrop-blur-xl text-white px-2 py-1 rounded-lg text-[10px] font-semibold shadow-2xl">
                        {`${payload[0].value} Qty`}
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Bar 
                dataKey="value" 
                radius={[6, 6, 0, 0]} 
                barSize={32}
                onClick={(data) => {
                  if (selectedDay === data.day) {
                    setSelectedDay(null);
                  } else {
                    setSelectedDay(data.day);
                  }
                }}
                className="cursor-pointer"
                animationDuration={1000}
              >
                {chartData.map((entry, index) => (
                  <Cell 
                    key={`cell-${index}`} 
                    fill={selectedDay === entry.day ? '#2563EB' : (entry.value > 0 ? '#D1D1D6' : '#E5E5EA')} 
                    className="transition-all duration-500"
                  />
                ))}
              </Bar>
            </BarChart>
              </ResponsiveContainer>
            </div>

            <button 
              onClick={() => {
                setSelectedDay(null);
                setSelectedWeek(null);
              }}
              className={`w-full mt-8 flex items-center justify-between text-[16px] font-semibold border-t border-gray-100 pt-5 transition-colors ${selectedDay || selectedWeek ? 'text-blue-500' : 'text-gray-300'}`}
            >
              <span>
                {selectedWeek && selectedDay ? `Showing ${selectedDay} of ${selectedWeek}` : 
                 selectedWeek ? `Showing ${selectedWeek}` :
                 selectedDay ? `Showing ${selectedDay}` : 
                 'Click a day to filter'}
              </span>
              <div className="flex items-center gap-2">
                {(selectedDay || selectedWeek) && <span className="text-[13px] font-bold uppercase tracking-wider">Clear</span>}
                <ChevronRight className={`w-5 h-5 transition-transform duration-300 ${selectedDay || selectedWeek ? 'rotate-90' : ''}`} />
              </div>
            </button>
          </motion.div>

          {/* Peak Hours Section */}
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <h3 className="text-[19px] font-bold text-black mb-4 px-1 flex items-center">
              Peak Hours
            </h3>
            <div className="ios-card p-6 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={hourlyChartData}>
                  <defs>
                    <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F2F2F7" />
                  <XAxis 
                    dataKey="hour" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 11, fill: '#8E8E93', fontWeight: 500 }}
                    interval={1}
                  />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#8E8E93' }} />
                  <Tooltip 
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="bg-black/90 backdrop-blur-xl text-white px-2 py-1 rounded-lg text-[10px] font-semibold shadow-2xl">
                            {`${payload[0].payload.hour} at ${payload[0].value} times`}
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="count" 
                    stroke="#2563EB" 
                    strokeWidth={3}
                    fillOpacity={1} 
                    fill="url(#colorCount)" 
                    animationDuration={1500}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </motion.section>

          {/* Item Main Group Section */}
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <h3 className="text-[19px] font-bold text-black mb-4 px-1 flex items-center">
              Item Categories
            </h3>
            <div className="ios-card p-6 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={itemMainGroupData} layout="vertical" margin={{ left: 40, right: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#F2F2F7" />
                  <XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#8E8E93' }} />
                  <YAxis 
                    dataKey="name" 
                    type="category" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 13, fill: '#1C1C1E', fontWeight: 600 }}
                    width={80}
                  />
                  <Tooltip 
                    cursor={{ fill: 'rgba(0,0,0,0.02)' }}
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="bg-black/90 backdrop-blur-xl text-white px-2 py-1 rounded-lg text-[10px] font-semibold shadow-2xl">
                            {`${payload[0].value} Qty`}
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar 
                    dataKey="value" 
                    radius={[0, 8, 8, 0]} 
                    barSize={28}
                    animationDuration={1200}
                  >
                    {itemMainGroupData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={['#34C759', '#30B0C7', '#2563EB', '#5856D6', '#AF52DE'][index % 5]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </motion.section>

          {/* Item Category Distribution Grid */}
        </div>

        {/* Right Column: Rankings & Categories */}
        <div className="lg:col-span-5 space-y-8">
          {/* Most Used Section */}
          <motion.section
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.5 }}
          >
            <div className="flex items-center justify-between mb-4 px-1">
              <h3 className="text-[19px] font-bold text-black">
                {selectedBranch === 'All' ? 'Top branch' : 'Top Staff Performance'}
              </h3>
              <button 
                onClick={() => setShowAllMostUsed(!showAllMostUsed)}
                className="text-blue-600 text-[15px] font-semibold hover:text-blue-700 transition-colors"
              >
                {showAllMostUsed ? 'Show Less' : 'View All'}
              </button>
            </div>
            <div className="ios-card overflow-hidden">
              {mostUsed.map((item, index) => (
                <motion.div 
                  key={item.name}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className={`flex items-center justify-between p-5 ${index !== mostUsed.length - 1 ? 'border-b border-gray-100' : ''} hover:bg-gray-50/50 transition-colors cursor-pointer group`}
                  onClick={() => {
                    setSelectedDetail(item.name);
                    setActiveTab('detail');
                  }}
                >
                  <div className="flex items-center space-x-4">
                    <div>
                      <p className="text-[16px] font-bold text-black">{item.name}</p>
                      <p className="text-[13px] text-gray-400 font-medium">
                        {selectedBranch === 'All' ? 'Store' : 'Total Transactions'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-3">
                    <div className="text-right">
                      <span className="text-[17px] font-bold text-black block leading-none">{item.count}</span>
                      <span className="text-[11px] font-bold text-gray-400 uppercase tracking-tighter">
                        Qty
                      </span>
                    </div>
                    <ChevronRight className="w-5 h-5 text-gray-300 group-hover:text-blue-600 transition-colors" />
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.section>

          {/* Categories Section */}
          <motion.section
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.6 }}
          >
            <h3 className="text-[19px] font-bold text-black mb-4 px-1">Order type Distribution</h3>
            <div className="ios-card p-6">
              <div className="space-y-6">
                {categories.map((cat) => (
                  <div key={cat.name} className="space-y-2">
                    <div className="flex justify-between text-[14px] font-bold">
                      <span className="text-black">{cat.name}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-gray-400">{cat.count} Qty</span>
                        <span className="text-[11px] bg-gray-100 px-1.5 py-0.5 rounded text-gray-500">{cat.percent.toFixed(0)}%</span>
                      </div>
                    </div>
                    <div className="h-2.5 w-full bg-gray-100 rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${cat.percent}%` }}
                        transition={{ duration: 1.5, ease: "circOut" }}
                        className="h-full rounded-full shadow-sm"
                        style={{ backgroundColor: cat.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.section>
        </div>
        </div>

        {/* Top & Bottom 7 Items Section - Side by Side matching Detail tab */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Top 7 Items Section */}
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.7 }}
          >
            <h3 className="text-[19px] font-bold text-black mb-4 px-1 flex items-center">
              Top 7 Items
            </h3>
            <div className="ios-card p-6 h-[520px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    activeIndex={activeTopIndex}
                    activeShape={renderActiveShape}
                    data={topItemsPieData}
                    cx="50%"
                    cy="40%"
                    innerRadius={70}
                    outerRadius={100}
                    paddingAngle={4}
                    dataKey="value"
                    onMouseEnter={onTopPieEnter}
                    onMouseLeave={() => setActiveTopIndex(-1)}
                    animationDuration={1500}
                  >
                    {topItemsPieData.map((entry, index) => (
                      <Cell key={`cell-top-${index}`} fill={['#007AFF', '#34C759', '#FF9500', '#AF52DE', '#FF3B30', '#5856D6', '#30B0C7'][index % 7]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    content={({ active, payload }) => {
                      if (active && payload && payload.length && activeTopIndex === -1) {
                        const data = payload[0].payload;
                        return (
                          <div className="bg-black/90 backdrop-blur-xl text-white px-2 py-1 rounded-lg text-[10px] font-semibold shadow-2xl">
                            <p className="mb-0.5">{data.name}</p>
                            <p className="text-[#D4AF37]">{data.value} Qty ({data.percent.toFixed(1)}%)</p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Legend content={<CustomPieLegend />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </motion.section>

          {/* Bottom 7 Items Section */}
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 }}
          >
            <h3 className="text-[19px] font-bold text-black mb-4 px-1 flex items-center">
              Bottom 7 Items
            </h3>
            <div className="ios-card p-6 h-[520px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    activeIndex={activeBottomIndex}
                    activeShape={renderActiveShape}
                    data={bottomItemsPieData}
                    cx="50%"
                    cy="40%"
                    innerRadius={70}
                    outerRadius={100}
                    paddingAngle={4}
                    dataKey="value"
                    onMouseEnter={onBottomPieEnter}
                    onMouseLeave={() => setActiveBottomIndex(-1)}
                    animationDuration={1500}
                  >
                    {bottomItemsPieData.map((entry, index) => (
                      <Cell key={`cell-bottom-${index}`} fill={['#007AFF', '#34C759', '#FF9500', '#AF52DE', '#FF3B30', '#5856D6', '#30B0C7'][index % 7]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    content={({ active, payload }) => {
                      if (active && payload && payload.length && activeBottomIndex === -1) {
                        const data = payload[0].payload;
                        return (
                          <div className="bg-black/90 backdrop-blur-xl text-white px-2 py-1 rounded-lg text-[10px] font-semibold shadow-2xl">
                            <p className="mb-0.5">{data.name}</p>
                            <p className="text-orange-400">{data.value} Qty ({data.percent.toFixed(1)}%)</p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Legend content={<CustomPieLegend />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </motion.section>
        </div>

        <SectionChart data={displayData} weightUnit={weightUnit} />
      </div>
      ) : activeTab === 'staff' ? (
        <StaffView 
          data={displayData} 
          weightUnit={weightUnit}
          onSelectStaff={(name) => {
            setSelectedDetail(name);
            setActiveTab('detail');
          }}
        />
      ) : (
        <DetailView 
          name={selectedDetail!} 
          weightUnit={weightUnit}
          filterSummary={[
            selectedMonth !== 'All' ? selectedMonth : null,
            selectedBranch !== 'All' ? selectedBranch : null,
            selectedType !== 'All' ? selectedType : null,
            selectedWeek ? `Week: ${selectedWeek}` : null,
            selectedDay ? `Day: ${selectedDay}` : null,
          ].filter(Boolean).join(' | ') || 'All Data'}
          data={displayData.filter(row => {
            const branch = getVal(row, 'Branch') || row['Branch အမည်'];
            const goldsmith = getVal(row, 'Goldsmith name');
            return branch === selectedDetail || row['Customer Service အမည်'] === selectedDetail || goldsmith === selectedDetail;
          })} 
          onBack={() => setActiveTab('overview')}
        />
      )}

      <SettingsModal 
        isOpen={isSettingsOpen} 
        onClose={() => setIsSettingsOpen(false)} 
        onSave={() => fetchData(true)} 
      />
    </div>
    </div>
  );
}

function DetailView({ name, data, onBack, weightUnit, filterSummary }: { name: string, data: DataRow[], onBack: () => void, weightUnit: 'gram' | 'kpy', filterSummary: string }) {
  const [showAllCS, setShowAllCS] = useState(false);
  const [showAllCounter, setShowAllCounter] = useState(false);
  const [orderPlacerMetric, setOrderPlacerMetric] = useState<'count' | 'qty' | 'weight'>('count');
  const [goldsmithMetric, setGoldsmithMetric] = useState<'count' | 'qty' | 'weight'>('count');
  const [expandedGoldsmith, setExpandedGoldsmith] = useState<string | null>(null);
  const [activeTopIndex, setActiveTopIndex] = useState<number>(-1);
  const [activeBottomIndex, setActiveBottomIndex] = useState<number>(-1);

  const onTopPieEnter = (_: any, index: number) => {
    setActiveTopIndex(index);
  };

  const onBottomPieEnter = (_: any, index: number) => {
    setActiveBottomIndex(index);
  };

  const totalTransactions = data.length;
  const totalQty = data.reduce((acc, row) => {
    const qty = parseFloat(getVal(row, 'Item Qty') || getVal(row, 'Total Qty') || getVal(row, 'Qty') || '0');
    return acc + (isNaN(qty) ? 0 : qty);
  }, 0);
  const totalWeight = data.reduce((acc, row) => {
    const weight = parseFloat(getVal(row, 'Total Weight') || getVal(row, 'Weight') || '0');
    return acc + (isNaN(weight) ? 0 : weight);
  }, 0);
  const totalVisitors = data.reduce((acc, row) => {
    const val = parseInt(row['တဖွဲ့တွင်ပါဝင်သောလူဦးရေ'] || '1');
    return acc + (isNaN(val) ? 0 : val);
  }, 0);
  
  // Order type Distribution for this specific detail
  const orderTypeCounts: Record<string, number> = {};
  data.forEach(row => {
    const type = getVal(row, 'Order Type') || 'Other';
    const qty = parseFloat(getVal(row, 'Item Qty') || getVal(row, 'Total Qty') || getVal(row, 'Qty') || '0');
    orderTypeCounts[type] = (orderTypeCounts[type] || 0) + (isNaN(qty) ? 0 : qty);
  });

  const categories = Object.entries(orderTypeCounts)
    .map(([name, count]) => ({
      name,
      count,
      percent: (count / (totalQty || 1)) * 100,
      color: name.toLowerCase().includes('cus') ? '#2563EB' : name.toLowerCase().includes('shop') ? '#34C759' : '#8E8E93'
    }))
    .sort((a, b) => b.count - a.count);

  // KPI: Goldsmith Performance
  const goldsmithStats: Record<string, { count: number, qty: number, weight: number, items: any[] }> = {};
  data.forEach(row => {
    const name = getVal(row, 'Goldsmith name') || 'Unknown';
    const qty = parseFloat(getVal(row, 'Item Qty') || getVal(row, 'Total Qty') || getVal(row, 'Qty') || '0');
    const weight = parseFloat(getVal(row, 'Total Weight') || getVal(row, 'Weight') || '0');
    
    if (!goldsmithStats[name]) {
      goldsmithStats[name] = { count: 0, qty: 0, weight: 0, items: [] };
    }
    goldsmithStats[name].count += 1;
    goldsmithStats[name].qty += (isNaN(qty) ? 0 : qty);
    goldsmithStats[name].weight += (isNaN(weight) ? 0 : weight);
    
    goldsmithStats[name].items.push({
      itemName: getVal(row, 'Item Name') || getVal(row, 'Item Group') || 'Unknown',
      gSmithDate: getVal(row, 'G-Smith Date') || '-',
      cositngSection: getVal(row, 'Cositng Section') || '-',
      duration: (() => {
        const startStr = getVal(row, 'G-Smith Date');
        const endStr = getVal(row, 'Cositng Section');
        if (!startStr || !endStr || startStr === '-' || endStr === '0' || endStr === '-' || endStr === '') return '-';
        const start = parseDate(startStr);
        const end = parseDate(endStr);
        if (isNaN(start.getTime()) || isNaN(end.getTime())) return '-';
        const diffTime = end.getTime() - start.getTime();
        const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
        return diffDays >= 0 ? diffDays : '-';
      })()
    });
  });
  
  const goldsmithKPI = Object.entries(goldsmithStats)
    .map(([name, stats]) => ({ name, ...stats }))
    .sort((a, b) => {
      if (goldsmithMetric === 'count') return b.count - a.count;
      if (goldsmithMetric === 'qty') return b.qty - a.qty;
      return b.weight - a.weight;
    });

  const displayedGoldsmith = showAllCS ? goldsmithKPI : goldsmithKPI.slice(0, 10);

  // KPI: Order Placer (Cus Name)
  const orderPlacerStats: Record<string, { count: number, qty: number, weight: number }> = {};
  data.forEach(row => {
    const name = getVal(row, 'Cus Name') || 'Unknown';
    const qty = parseFloat(getVal(row, 'Item Qty') || getVal(row, 'Total Qty') || getVal(row, 'Qty') || '0');
    const weight = parseFloat(getVal(row, 'Total Weight') || getVal(row, 'Weight') || '0');
    
    if (!orderPlacerStats[name]) {
      orderPlacerStats[name] = { count: 0, qty: 0, weight: 0 };
    }
    orderPlacerStats[name].count += 1;
    orderPlacerStats[name].qty += (isNaN(qty) ? 0 : qty);
    orderPlacerStats[name].weight += (isNaN(weight) ? 0 : weight);
  });
  
  const orderPlacerKPI = Object.entries(orderPlacerStats)
    .map(([name, stats]) => ({ name, ...stats }))
    .sort((a, b) => {
      if (orderPlacerMetric === 'count') return b.count - a.count;
      if (orderPlacerMetric === 'qty') return b.qty - a.qty;
      return b.weight - a.weight;
    });

  const displayedOrderPlacer = showAllCounter ? orderPlacerKPI : orderPlacerKPI.slice(0, 10);

  // Top 7 Items for Detail
  const itemCounts: Record<string, number> = {};
  data.forEach(row => {
    const item = getVal(row, 'Item Name') || translateReason(getVal(row, 'Item Group') || 'Item Group');
    const qty = parseFloat(getVal(row, 'Item Qty') || getVal(row, 'Total Qty') || getVal(row, 'Qty') || '0');
    itemCounts[item] = (itemCounts[item] || 0) + (isNaN(qty) ? 0 : qty);
  });

  const topItemsData = Object.entries(itemCounts)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 7);

  const totalTopQty = topItemsData.reduce((sum, item) => sum + item.value, 0);
  const topItemsPieData = topItemsData.map(item => ({
    ...item,
    percent: totalTopQty > 0 ? (item.value / totalTopQty) * 100 : 0
  }));

  // Bottom 7 Items for Detail
  const bottomItemsData = Object.entries(itemCounts)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => a.value - b.value)
    .filter(item => item.value > 0)
    .slice(0, 7)
    .sort((a, b) => b.value - a.value);

  const totalBottomQty = bottomItemsData.reduce((sum, item) => sum + item.value, 0);
  const bottomItemsPieData = bottomItemsData.map(item => ({
    ...item,
    percent: totalBottomQty > 0 ? (item.value / totalBottomQty) * 100 : 0
  }));

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className="space-y-8"
    >
      <div className="flex items-center justify-between">
        <div className="flex flex-col">
          <h2 className="text-2xl font-bold text-black">Detail - {name}</h2>
          <p className="text-[12px] font-bold text-blue-600 uppercase tracking-wider mt-1">{filterSummary}</p>
        </div>
        <button 
          onClick={onBack}
          className="text-blue-600 font-semibold hover:underline"
        >
          Back to Overview
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="ios-card p-6">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1">Total Transactions</p>
          <h3 className="text-3xl font-bold text-black">{totalTransactions}</h3>
          <div className="flex items-center mt-1 text-[12px] text-gray-500">
            <span>Transactions</span>
          </div>
        </div>
        <div className="ios-card p-6">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1">Total Qty</p>
          <h3 className="text-3xl font-bold text-black">{totalQty}</h3>
          <div className="flex items-center mt-1 text-[12px] text-gray-500">
            <span>Qty</span>
          </div>
        </div>
        <div className="ios-card p-6">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1">Total Weight</p>
          <h3 className="text-3xl font-bold text-black">{formatWeight(totalWeight, weightUnit)}</h3>
          <div className="flex items-center mt-1 text-[12px] text-gray-500">
            <span>Weight</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Goldsmith KPI Section */}
        <section>
          <div className="flex items-center justify-between mb-4 px-1">
            <h3 className="text-[19px] font-bold text-black flex items-center">
              Goldsmith KPI
            </h3>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl">
                {['COUNT', 'QTY', 'WEIGHT'].map((m) => (
                  <button
                    key={m}
                    onClick={() => setGoldsmithMetric(m.toLowerCase() as any)}
                    className={`px-3 py-1 rounded-lg text-[10px] font-bold transition-all ${
                      goldsmithMetric === m.toLowerCase() 
                        ? 'bg-white text-blue-600 shadow-sm' 
                        : 'text-gray-400 hover:text-gray-600'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              {goldsmithKPI.length > 10 && (
                <button 
                  onClick={() => setShowAllCS(!showAllCS)}
                  className="text-blue-600 text-[14px] font-semibold"
                >
                  {showAllCS ? 'Show Less' : 'View More'}
                </button>
              )}
            </div>
          </div>
          <div className="ios-card overflow-hidden">
            {displayedGoldsmith.map((item, index) => (
              <div key={item.name} className={`flex flex-col ${index !== displayedGoldsmith.length - 1 ? 'border-b border-gray-100' : ''}`}>
                <div 
                  className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50 transition-colors"
                  onClick={() => setExpandedGoldsmith(expandedGoldsmith === item.name ? null : item.name)}
                >
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 font-bold text-xs">
                      {index + 1}
                    </div>
                    <span className="text-[15px] font-bold text-black">{item.name}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <span className="text-[15px] font-bold text-black">{item.count}</span>
                      </div>
                      <div className="text-[13px] font-bold text-orange-500">
                        {goldsmithMetric === 'weight' ? formatWeight(item.weight, weightUnit) : 
                         goldsmithMetric === 'qty' ? item.qty.toLocaleString() : 
                         item.weight > 0 ? formatWeight(item.weight, weightUnit) : ''}
                      </div>
                    </div>
                    <ChevronRight className={`w-4 h-4 text-gray-400 transition-transform ${expandedGoldsmith === item.name ? 'rotate-90' : ''}`} />
                  </div>
                </div>
                
                {expandedGoldsmith === item.name && (
                  <motion.div 
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    className="bg-gray-50/50 px-4 pb-4 overflow-hidden"
                  >
                    <div className="bg-white rounded-xl border border-gray-100 overflow-hidden shadow-sm">
                      <div className="overflow-x-auto">
                        <table className="w-full text-[11px]">
                          <thead className="bg-gray-50 border-b border-gray-100">
                            <tr>
                              <th className="px-3 py-2 text-left font-bold text-gray-400 uppercase tracking-wider">Item Name</th>
                              <th className="px-3 py-2 text-left font-bold text-gray-400 uppercase tracking-wider">G-Smith Date</th>
                              <th className="px-3 py-2 text-left font-bold text-gray-400 uppercase tracking-wider">Cositng Section</th>
                              <th className="px-3 py-2 text-left font-bold text-gray-400 uppercase tracking-wider">Duration Day</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-50">
                            {item.items.map((subItem: any, i: number) => (
                              <tr key={i} className="hover:bg-gray-50/50 transition-colors">
                                <td className="px-3 py-2 font-bold text-gray-700">{subItem.itemName}</td>
                                <td className="px-3 py-2 text-gray-500">{subItem.gSmithDate}</td>
                                <td className="px-3 py-2 text-gray-500">{subItem.cositngSection}</td>
                                <td className="px-3 py-2 text-gray-500">{subItem.duration}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </motion.div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Order Placer KPI Section */}
        <section>
          <div className="flex items-center justify-between mb-4 px-1">
            <h3 className="text-[19px] font-bold text-black flex items-center">
              Order Placer KPI
            </h3>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl">
                {['COUNT', 'QTY', 'WEIGHT'].map((m) => (
                  <button
                    key={m}
                    onClick={() => setOrderPlacerMetric(m.toLowerCase() as any)}
                    className={`px-3 py-1 rounded-lg text-[10px] font-bold transition-all ${
                      orderPlacerMetric === m.toLowerCase() 
                        ? 'bg-white text-blue-600 shadow-sm' 
                        : 'text-gray-400 hover:text-gray-600'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              {orderPlacerKPI.length > 10 && (
                <button 
                  onClick={() => setShowAllCounter(!showAllCounter)}
                  className="text-blue-600 text-[14px] font-semibold"
                >
                  {showAllCounter ? 'Show Less' : 'See More'}
                </button>
              )}
            </div>
          </div>
          <div className="ios-card overflow-hidden">
            {displayedOrderPlacer.map((item, index) => (
              <div key={item.name} className={`flex items-center justify-between p-4 ${index !== displayedOrderPlacer.length - 1 ? 'border-b border-gray-100' : ''}`}>
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 font-bold text-xs">
                    {index + 1}
                  </div>
                  <span className="text-[15px] font-bold text-black">{item.name}</span>
                </div>
                <div className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <span className="text-[15px] font-bold text-black">{item.count}</span>
                  </div>
                  <div className="text-[13px] font-bold text-orange-500">
                    {orderPlacerMetric === 'weight' ? formatWeight(item.weight, weightUnit) : 
                     orderPlacerMetric === 'qty' ? item.qty.toLocaleString() : 
                     item.weight > 0 ? formatWeight(item.weight, weightUnit) : ''}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="ios-card p-6">
        <h3 className="text-[19px] font-bold text-black mb-6">Order type Distribution for {name}</h3>
        <div className="space-y-6">
          {categories.map((cat) => (
            <div key={cat.name} className="space-y-2">
              <div className="flex justify-between text-[14px] font-bold">
                <span className="text-black">{cat.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-gray-400">{cat.count} Qty</span>
                    <span className="text-[11px] bg-gray-100 px-1.5 py-0.5 rounded text-gray-500">{cat.percent.toFixed(0)}%</span>
                  </div>
              </div>
              <div className="h-3 w-full bg-gray-100 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${cat.percent}%` }}
                  transition={{ duration: 1, ease: "circOut" }}
                  className="h-full rounded-full"
                  style={{ backgroundColor: cat.color }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Top 7 Items Section */}
        <section>
            <h3 className="text-[19px] font-bold text-black mb-4 px-1 flex items-center">
              Top 7 Items
            </h3>
          <div className="ios-card p-6 h-[520px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  activeIndex={activeTopIndex}
                  activeShape={renderActiveShape}
                  data={topItemsPieData}
                  cx="50%"
                  cy="40%"
                  innerRadius={70}
                  outerRadius={100}
                  paddingAngle={4}
                  dataKey="value"
                  onMouseEnter={onTopPieEnter}
                  onMouseLeave={() => setActiveTopIndex(-1)}
                  animationDuration={1500}
                >
                  {topItemsPieData.map((entry, index) => (
                    <Cell key={`cell-top-${index}`} fill={['#007AFF', '#34C759', '#FF9500', '#AF52DE', '#FF3B30', '#5856D6', '#30B0C7'][index % 7]} />
                  ))}
                </Pie>
                <Tooltip 
                  content={({ active, payload }) => {
                    if (active && payload && payload.length && activeTopIndex === -1) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-black/90 backdrop-blur-xl text-white px-3 py-1.5 rounded-lg text-[11px] font-semibold shadow-2xl">
                          <p className="mb-0.5">{data.name}</p>
                          <p className="text-[#D4AF37]">{data.value} Qty ({data.percent.toFixed(1)}%)</p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend content={<CustomPieLegend />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Bottom 7 Items Section */}
        <section>
            <h3 className="text-[19px] font-bold text-black mb-4 px-1 flex items-center">
              Bottom 7 Items
            </h3>
          <div className="ios-card p-6 h-[520px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  activeIndex={activeBottomIndex}
                  activeShape={renderActiveShape}
                  data={bottomItemsPieData}
                  cx="50%"
                  cy="40%"
                  innerRadius={70}
                  outerRadius={100}
                  paddingAngle={4}
                  dataKey="value"
                  onMouseEnter={onBottomPieEnter}
                  onMouseLeave={() => setActiveBottomIndex(-1)}
                  animationDuration={1500}
                >
                  {bottomItemsPieData.map((entry, index) => (
                    <Cell key={`cell-bottom-${index}`} fill={['#007AFF', '#34C759', '#FF9500', '#AF52DE', '#FF3B30', '#5856D6', '#30B0C7'][index % 7]} />
                  ))}
                </Pie>
                <Tooltip 
                  content={({ active, payload }) => {
                    if (active && payload && payload.length && activeBottomIndex === -1) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-black/90 backdrop-blur-xl text-white px-3 py-1.5 rounded-lg text-[11px] font-semibold shadow-2xl">
                          <p className="mb-0.5">{data.name}</p>
                          <p className="text-orange-400">{data.value} Qty ({data.percent.toFixed(1)}%)</p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend content={<CustomPieLegend />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <SectionChart data={data} weightUnit={weightUnit} />
    </motion.div>
  );
}

function StaffView({ data, onSelectStaff, weightUnit }: { data: DataRow[], onSelectStaff: (name: string) => void, weightUnit: 'gram' | 'kpy' }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortField, setSortField] = useState<'name' | 'transactions' | 'weight' | 'qty'>('transactions');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  // Extract goldsmith data
  const staffStats: Record<string, { name: string, branch: string, transactions: number, weight: number, qty: number }> = {};
  
  data.forEach(row => {
    const name = getVal(row, 'Goldsmith name') || 'Unknown';
    const branch = row['Branch အမည်'] || 'Unknown';
    const weight = parseFloat(getVal(row, 'Total Weight') || getVal(row, 'Weight') || '0');
    const qty = parseInt(getVal(row, 'Item Qty') || getVal(row, 'Total Qty') || getVal(row, 'Qty') || '0');
    
    if (!staffStats[name]) {
      staffStats[name] = { name, branch, transactions: 0, weight: 0, qty: 0 };
    }
    staffStats[name].transactions += 1;
    staffStats[name].weight += (isNaN(weight) ? 0 : weight);
    staffStats[name].qty += (isNaN(qty) ? 0 : qty);
  });
  
  const staffList = Object.values(staffStats)
    .filter(s => s.name.toLowerCase().includes(searchTerm.toLowerCase()) || s.branch.toLowerCase().includes(searchTerm.toLowerCase()))
    .sort((a, b) => {
      const direction = sortDirection === 'asc' ? 1 : -1;
      if (sortField === 'name') {
        return direction * a.name.localeCompare(b.name);
      }
      return direction * (a[sortField] - b[sortField]);
    });

  const maxTransactions = Math.max(...staffList.map(s => s.transactions), 1);
  const maxWeight = Math.max(...staffList.map(s => s.weight), 1);
  const maxQty = Math.max(...staffList.map(s => s.qty), 1);

  const handleSort = (field: 'name' | 'transactions' | 'weight' | 'qty') => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  const SortIcon = ({ field }: { field: string }) => {
    if (sortField !== field) return <ArrowUpDown className="w-3 h-3 ml-1 opacity-30" />;
    return sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 ml-1 text-blue-600" /> : <ArrowDown className="w-3 h-3 ml-1 text-blue-600" />;
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 px-1">
        <h3 className="text-[22px] font-bold text-black flex items-center">
          Goldsmith Performance & Activities
        </h3>
        <div className="relative w-full md:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input 
            type="text"
            placeholder="Search Goldsmith or Store..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-white border border-gray-200 rounded-xl py-2 pl-10 pr-4 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
          />
        </div>
      </div>

      <div className="ios-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/50 border-b border-gray-100">
                <th 
                  className="px-6 py-4 text-[12px] font-bold text-gray-400 uppercase tracking-wider cursor-pointer hover:text-gray-600 transition-colors"
                  onClick={() => handleSort('name')}
                >
                  <div className="flex items-center">
                    Goldsmith Name <SortIcon field="name" />
                  </div>
                </th>
                <th 
                  className="px-6 py-4 text-[12px] font-bold text-gray-400 uppercase tracking-wider text-center cursor-pointer hover:text-gray-600 transition-colors"
                  onClick={() => handleSort('transactions')}
                >
                  <div className="flex items-center justify-center">
                    Transactions <SortIcon field="transactions" />
                  </div>
                </th>
                <th 
                  className="px-6 py-4 text-[12px] font-bold text-gray-400 uppercase tracking-wider text-center cursor-pointer hover:text-gray-600 transition-colors"
                  onClick={() => handleSort('qty')}
                >
                  <div className="flex items-center justify-center">
                    Total Qty <SortIcon field="qty" />
                  </div>
                </th>
                <th 
                  className="px-6 py-4 text-[12px] font-bold text-gray-400 uppercase tracking-wider text-center cursor-pointer hover:text-gray-600 transition-colors"
                  onClick={() => handleSort('weight')}
                >
                  <div className="flex items-center justify-center">
                    Total Weight <SortIcon field="weight" />
                  </div>
                </th>
                <th className="px-6 py-4 text-[12px] font-bold text-gray-400 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {staffList.map((staff, index) => (
                <motion.tr 
                  key={staff.name}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.03 }}
                  className="hover:bg-gray-50/50 transition-colors group"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center space-x-3">
                      <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold text-xs">
                        {staff.name.charAt(0)}
                      </div>
                      <div className="flex flex-col">
                        <span className="text-[15px] font-bold text-black">{staff.name}</span>
                        <span className="text-[11px] text-gray-400">{staff.branch}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col items-center">
                      <span className="text-[15px] font-bold text-black">{staff.transactions}</span>
                      <div className="w-20 h-1 bg-gray-100 rounded-full mt-1.5 overflow-hidden">
                        <motion.div 
                          initial={{ width: 0 }}
                          animate={{ width: `${(staff.transactions / maxTransactions) * 100}%` }}
                          className="h-full bg-blue-500"
                        />
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col items-center">
                      <span className="text-[15px] font-bold text-black">{staff.qty}</span>
                      <div className="w-20 h-1 bg-gray-100 rounded-full mt-1.5 overflow-hidden">
                        <motion.div 
                          initial={{ width: 0 }}
                          animate={{ width: `${(staff.qty / maxQty) * 100}%` }}
                          className="h-full bg-emerald-500"
                        />
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col items-center">
                      <span className="text-[15px] font-bold text-orange-600">{formatWeight(staff.weight, weightUnit)}</span>
                      <div className="w-20 h-1 bg-gray-100 rounded-full mt-1.5 overflow-hidden">
                        <motion.div 
                          initial={{ width: 0 }}
                          animate={{ width: `${(staff.weight / maxWeight) * 100}%` }}
                          className="h-full bg-orange-500"
                        />
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button 
                      onClick={() => onSelectStaff(staff.name)}
                      className="inline-flex items-center px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg text-[13px] font-bold hover:bg-blue-100 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                      View Details
                    </button>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </motion.div>
  );
}



