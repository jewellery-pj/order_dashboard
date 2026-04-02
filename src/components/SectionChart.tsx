import React, { useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
  Cell
} from "recharts";
import { Scale } from "lucide-react";
import { motion } from "motion/react";
import { formatWeight } from "../lib/utils";

const getVal = (row: any, key: string) => {
  if (!row) return undefined;
  if (row[key] !== undefined) return row[key];
  const normalizedKey = key.toLowerCase().trim();
  const actualKey = Object.keys(row).find(k => k.toLowerCase().trim() === normalizedKey);
  return actualKey ? row[actualKey] : undefined;
};

export default function SectionChart({ data, weightUnit = 'gram' }: { data: any[], weightUnit?: 'gram' | 'kpy' }) {

  const chartData = useMemo(() => {
    const safeNumber = (val: any) => Number(val) || 0;

    const calculateSection = (sectionKey: string) => {
      const dates = new Set<string>();
      const filtered = data.filter(
        (row: any) => {
          const val = getVal(row, sectionKey);
          if (val === undefined || val === null) return false;
          const sVal = String(val).trim();
          if (sVal !== "" && sVal !== "0" && sVal !== "-") {
            dates.add(sVal);
            return true;
          }
          return false;
        }
      );

      const breakdown: Record<string, { qty: number, gram: number }> = {};
      filtered.forEach((row: any) => {
        const category = getVal(row, "Item Group") || getVal(row, "Item Name") || "Item Group";
        const qty = safeNumber(getVal(row, "Item Qty") || getVal(row, "Total Qty") || getVal(row, "Qty"));
        const gram = safeNumber(getVal(row, "Gram") || getVal(row, "Total Weight") || getVal(row, "Weight"));
        
        if (!breakdown[category]) {
          breakdown[category] = { qty: 0, gram: 0 };
        }
        breakdown[category].qty += qty;
        breakdown[category].gram += gram;
      });

      return {
        qty: filtered.reduce(
          (sum: number, row: any) => sum + safeNumber(getVal(row, "Item Qty") || getVal(row, "Total Qty") || getVal(row, "Qty")),
          0
        ),
        gram: filtered.reduce(
          (sum: number, row: any) => sum + safeNumber(getVal(row, "Gram") || getVal(row, "Total Weight") || getVal(row, "Weight")),
          0
        ),
        breakdown,
        dates: Array.from(dates).sort()
      };
    };

    const sections = [
      { name: "G-Smith", key: "G-Smith Date" },
      { name: "Batt", key: "Batt Section" },
      { name: "Setting", key: "Setting Section" },
      { name: "Setting Smith", key: "Seeting Smith" },
      { name: "Sapphat", key: "Sapphat Section" },
      { name: "Polishing", key: "polishing Section" },
      { name: "Coasting", key: "Cositng Section" },
    ];

    return sections
      .map((sec) => {
        const result = calculateSection(sec.key);
        return {
          section: sec.name,
          qty: result.qty,
          gram: result.gram,
          breakdown: result.breakdown,
          dates: result.dates
        };
      })
      .filter((item) => (item.qty > 0 || item.gram > 0) && item.qty !== null && item.gram !== null);
  }, [data]);

  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.4 }}
    >
      <h3 className="text-[19px] font-bold text-black mb-4 px-1 flex items-center">
        Section Workload (Qty & {weightUnit === 'gram' ? 'Gram' : 'KPY'})
      </h3>
      <div className="ios-card p-6 h-96">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F2F2F7" />
            <XAxis 
              dataKey="section" 
              axisLine={false} 
              tickLine={false} 
              tick={{ fontSize: 12, fill: '#8E8E93' }} 
            />
            <YAxis 
              axisLine={false} 
              tickLine={false} 
              tick={{ fontSize: 12, fill: '#8E8E93' }} 
            />
            <Tooltip
              cursor={{ fill: 'rgba(0,0,0,0.03)', radius: 8 }}
              content={({ active, payload, label }) => {
                if (active && payload && payload.length) {
                  const data = payload[0].payload;
                  const breakdown = data.breakdown || {};
                  const dates = data.dates || [];
                  
                  const getCategoryColor = (cat: string) => {
                    const colors: Record<string, string> = {
                      'လက်ကောက်': '#A5F3FC',
                      'လက်စွပ်': '#A855F7',
                      'HC': '#2563EB',
                      'ဆွဲသီး': '#22C55E',
                      'နားဆွဲ': '#14B8A6',
                      'ကြိုး': '#4C1D95',
                      'နားကပ်': '#84CC16',
                      'ခါးပတ်': '#0D9488',
                      'ဘယက်': '#7C3AED'
                    };
                    if (colors[cat]) return colors[cat];
                    let hash = 0;
                    for (let i = 0; i < cat.length; i++) {
                      hash = cat.charCodeAt(i) + ((hash << 5) - hash);
                    }
                    return `hsl(${Math.abs(hash % 360)}, 70%, 60%)`;
                  };

                  return (
                    <div className="bg-black/90 backdrop-blur-xl text-white px-3 py-2 rounded-xl text-[11px] font-semibold shadow-2xl min-w-[180px]">
                      <div className="flex justify-between items-start border-b border-white/20 pb-1.5 mb-1.5">
                        <p className="font-bold">{label} Section</p>
                        {dates.length > 0 && (
                          <p className="text-[9px] text-blue-400 ml-2">
                            {dates.length > 1 ? `${dates[0]} - ${dates[dates.length - 1]}` : dates[0]}
                          </p>
                        )}
                      </div>
                      <div className="space-y-0.5 mb-2">
                        <div className="flex justify-between gap-3">
                          <span className="text-gray-400">Total Qty -</span>
                          <span className="text-blue-400">{data.qty}</span>
                        </div>
                        <div className="flex justify-between gap-3">
                          <span className="text-gray-400">Total {weightUnit === 'gram' ? 'Gram' : 'KPY'} -</span>
                          <span className="text-emerald-400">{formatWeight(data.gram, weightUnit)}</span>
                        </div>
                      </div>
                      
                      <div className="border-t border-white/10 pt-1.5 space-y-1">
                        <p className="text-[9px] uppercase tracking-wider text-gray-500 mb-1">Qty and Weight by Item Group</p>
                        {Object.entries(breakdown).map(([cat, stats]: [string, any]) => (
                          <div key={cat} className="flex justify-between items-center gap-3">
                            <span className="flex items-center text-[10px] truncate max-w-[90px]">
                              <div className="w-1 h-1 rounded-full mr-1.5 shrink-0" style={{ backgroundColor: getCategoryColor(cat) }} />
                              {cat}
                            </span>
                            <div className="flex gap-1.5 text-[10px] tabular-nums">
                              <span className="text-emerald-400">{stats.qty} Qty</span>
                              <span className="text-gray-400">|</span>
                              <span className="text-orange-400">{formatWeight(stats.gram, weightUnit)}</span>
                            </div>
                          </div>
                        ))}
                      </div>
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
              wrapperStyle={{ paddingBottom: '20px', fontSize: '12px', fontWeight: 600 }}
            />
            <Bar
              dataKey="qty"
              name="Qty"
              fill="#2563EB"
              radius={[6, 6, 0, 0]}
              barSize={30}
            />
            <Bar
              dataKey="gram"
              name={weightUnit === 'gram' ? 'Gram' : 'KPY'}
              fill="#4FC3F7"
              radius={[6, 6, 0, 0]}
              barSize={30}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </motion.section>
  );
}
