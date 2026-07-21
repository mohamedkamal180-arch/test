import React, { useState, useMemo } from 'react';
import { VisitorRequest, Settings } from '../types';
import { t } from '../lib/i18n';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, CartesianGrid, Legend
} from 'recharts';

interface ReportsProps {
  requests: VisitorRequest[];
  settings: Settings;
  lang: 'ar' | 'en';
}

export const Reports: React.FC<ReportsProps> = ({
  requests,
  settings,
  lang
}) => {
  const isAr = lang === 'ar';
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Filter requests based on time range
  const filteredRequests = useMemo(() => {
    return requests.filter(r => {
      const rd = new Date(r.date);
      if (startDate) {
        const sd = new Date(startDate);
        sd.setHours(0, 0, 0, 0);
        if (rd < sd) return false;
      }
      if (endDate) {
        const ed = new Date(endDate);
        ed.setHours(23, 59, 59, 999);
        if (rd > ed) return false;
      }
      return true;
    });
  }, [requests, startDate, endDate]);

  // Compute departmental statistics
  const deptStats = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredRequests.forEach(it => {
      const dept = it.host?.dept || (isAr ? 'أخرى' : 'Other');
      counts[dept] = (counts[dept] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, val]) => ({ name, val }))
      .sort((a, b) => b.val - a.val)
      .slice(0, 5);
  }, [filteredRequests, isAr]);

  // Compute visitor entity statistics
  const entityStats = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredRequests.forEach(it => {
      const ent = it.entity || (isAr ? 'زائر فردي' : 'Individual visitor');
      counts[ent] = (counts[ent] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, val]) => ({ name, val }))
      .sort((a, b) => b.val - a.val)
      .slice(0, 5);
  }, [filteredRequests, isAr]);

  // Compute overall status counts
  const statusCounts = useMemo(() => {
    const counts = { submitted: 0, endorsed: 0, reserved: 0, rejected: 0, waiting: 0, completed: 0 };
    filteredRequests.forEach(it => {
      if (counts[it.status as keyof typeof counts] !== undefined) {
        counts[it.status as keyof typeof counts]++;
      }
    });
    return counts;
  }, [filteredRequests]);

  // Compute reasons distribution
  const reasonsStats = useMemo(() => {
    const counts = { gov: 0, vip: 0, special: 0, heavy: 0, fullday: 0 };
    filteredRequests.forEach(it => {
      if (it.reasons) {
        Object.keys(counts).forEach(k => {
          if (it.reasons[k]) {
            counts[k as keyof typeof counts]++;
          }
        });
      }
    });
    return Object.entries(counts).map(([k, val]) => ({
      name: t('reasons_lbl_' + k, lang),
      value: val
    })).filter(x => x.value > 0).sort((a, b) => b.value - a.value);
  }, [filteredRequests, lang]);

  // Daily Trend Data
  const trendData = useMemo(() => {
    if (filteredRequests.length === 0) return [];
    
    // Find min and max date in filtered requests
    const dates = filteredRequests.map(r => new Date(r.date).getTime());
    let minDate = new Date(Math.min(...dates));
    let maxDate = new Date(Math.max(...dates));
    
    if (startDate) minDate = new Date(startDate);
    if (endDate) maxDate = new Date(endDate);
    
    const daysDiff = Math.max(1, Math.ceil((maxDate.getTime() - minDate.getTime()) / (1000 * 3600 * 24)) + 1);
    const days = Math.min(daysDiff, 30); // Max 30 points on graph to avoid clutter
    
    const data = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(maxDate);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      const dayReqs = filteredRequests.filter(x => x.date === dateStr);
      data.push({
        name: dateStr.slice(5), // MM-DD
        total: dayReqs.length,
        approved: dayReqs.filter(x => x.status === 'reserved' || x.status === 'completed').length
      });
    }
    return data;
  }, [filteredRequests, startDate, endDate]);

  // Metrics
  const totalCompletedOrReserved = statusCounts.reserved + statusCounts.completed;
  const allocationRate = filteredRequests.length ? Math.round((totalCompletedOrReserved / filteredRequests.length) * 100) : 0;
  
  const averageDurationStr = useMemo(() => {
    let sumMin = 0;
    let count = 0;
    filteredRequests.forEach(it => {
      if (it.from && it.to) {
        const parseTime = (hm: string) => {
          const parts = hm.split(':');
          return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
        };
        const m = parseTime(it.to) - parseTime(it.from);
        if (m > 0) {
          sumMin += m;
          count++;
        }
      }
    });
    if (count === 0) return '—';
    const avg = Math.round(sumMin / count);
    const hr = Math.floor(avg / 60);
    const min = avg % 60;
    return `${hr}:${String(min).padStart(2, '0')}`;
  }, [filteredRequests]);

  const COLORS = ['#8A1538', '#B8945A', '#E9D7AE', '#2b9763', '#cf9028', '#3b82f6'];

  const statusData = [
    { name: t('st_reserved', lang), value: statusCounts.reserved + statusCounts.completed, color: '#2b9763' },
    { name: t('st_waiting', lang), value: statusCounts.waiting, color: '#cf9028' },
    { name: t('st_submitted', lang), value: statusCounts.submitted + statusCounts.endorsed, color: '#3b82f6' },
    { name: t('st_rejected', lang), value: statusCounts.rejected, color: '#be1e3e' },
  ].filter(s => s.value > 0);

  const handleExportExcel = () => {
    const headers = [
      isAr ? 'رقم الطلب' : 'Request ID',
      isAr ? 'الاسم' : 'Name',
      isAr ? 'تاريخ الزيارة' : 'Date',
      isAr ? 'من' : 'From',
      isAr ? 'إلى' : 'To',
      isAr ? 'الجهة الزائرة' : 'Entity',
      isAr ? 'الجهة المضيفة' : 'Host Dept',
      isAr ? 'الحالة' : 'Status'
    ];

    const rows = filteredRequests.map(r => [
      r.id,
      `"${r.visitors?.[0] || ''}"`,
      r.date,
      r.from || '',
      r.to || '',
      `"${r.entity || ''}"`,
      `"${r.host?.dept || ''}"`,
      t('st_' + r.status, lang)
    ]);

    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" 
      + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
      
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `reports_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 text-right" style={{ direction: isAr ? 'rtl' : 'ltr' }}>
      
      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-sans font-extrabold text-gray-900">{t('nav_reports', lang)}</h2>
          <p className="text-sm text-gray-500 mt-1">{isAr ? 'نظرة شاملة على أداء وإحصائيات النظام' : 'Comprehensive overview of system performance and statistics'}</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-2">
          <div className="bg-white border border-[#E8E1D3] rounded-lg p-1.5 flex shadow-sm gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-gray-500 font-bold px-1">{isAr ? 'من:' : 'From:'}</span>
              <input
                type="date"
                value={startDate}
                onChange={e => setStartDate(e.target.value)}
                className="text-xs font-sans p-1.5 border border-gray-200 rounded outline-none focus:border-[#8A1538]"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-gray-500 font-bold px-1">{isAr ? 'إلى:' : 'To:'}</span>
              <input
                type="date"
                value={endDate}
                onChange={e => setEndDate(e.target.value)}
                className="text-xs font-sans p-1.5 border border-gray-200 rounded outline-none focus:border-[#8A1538]"
              />
            </div>
            {(startDate || endDate) && (
              <button
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                }}
                className="text-xs text-red-500 hover:bg-red-50 px-2 py-1.5 rounded font-bold"
              >
                {isAr ? 'إلغاء' : 'Clear'}
              </button>
            )}
          </div>
          <button
            onClick={handleExportExcel}
            className="bg-[#2b9763] hover:bg-[#237d52] text-white font-bold py-2 px-4 rounded-lg text-xs transition flex items-center justify-center gap-1.5 shadow-sm"
          >
            📊 {isAr ? 'تصدير إكسل' : 'Export Excel'}
          </button>
          <button
            onClick={() => window.print()}
            className="bg-white hover:bg-gray-50 border border-[#E8E1D3] text-gray-700 font-bold py-2 px-4 rounded-lg text-xs transition flex items-center justify-center gap-1.5 shadow-sm"
          >
            🖨️ {t('print_report', lang)}
          </button>
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[#fdfdfc] border border-[#E8E1D3] rounded-[16px] p-5 shadow-sm">
          <div className="text-xs text-gray-500 font-semibold mb-1">{isAr ? 'إجمالي الطلبات' : 'Total Requests'}</div>
          <div className="text-3xl font-extrabold text-gray-900 font-sans">{filteredRequests.length}</div>
        </div>
        <div className="bg-[#fdfdfc] border border-[#E8E1D3] rounded-[16px] p-5 shadow-sm">
          <div className="text-xs text-gray-500 font-semibold mb-1">{t('rep_rate', lang)}</div>
          <div className="text-3xl font-extrabold text-[#2b9763] font-sans">{allocationRate}%</div>
        </div>
        <div className="bg-[#fdfdfc] border border-[#E8E1D3] rounded-[16px] p-5 shadow-sm">
          <div className="text-xs text-gray-500 font-semibold mb-1">{t('rep_avgdur', lang)}</div>
          <div className="text-3xl font-extrabold text-gray-900 font-sans">{averageDurationStr}</div>
        </div>
        <div className="bg-[#fdfdfc] border border-[#E8E1D3] rounded-[16px] p-5 shadow-sm">
          <div className="text-xs text-gray-500 font-semibold mb-1">{t('rep_rejected', lang)}</div>
          <div className="text-3xl font-extrabold text-[#be1e3e] font-sans">{statusCounts.rejected}</div>
        </div>
      </div>

      {filteredRequests.length > 0 ? (
        <>
          {/* Trends & Status Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Trend Chart */}
            <div className="bg-[#fdfdfc] border border-[#E8E1D3] rounded-[18px] shadow-sm lg:col-span-2 flex flex-col">
              <div className="px-5 py-4 border-b border-[#E8E1D3]/80">
                <h3 className={`font-sans font-extrabold text-[15px] text-gray-900 ${isAr ? 'text-right' : 'text-left'}`}>
                  📈 {isAr ? 'مؤشر الطلبات' : 'Requests Trend'}
                </h3>
              </div>
              <div className="p-5 h-[300px] w-full" style={{ direction: 'ltr' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                    <Tooltip 
                      contentStyle={{ borderRadius: '12px', border: '1px solid #E8E1D3', fontSize: '12px', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
                    <Line type="monotone" dataKey="total" name={isAr ? 'الإجمالي' : 'Total'} stroke="#9ca3af" strokeWidth={3} dot={false} />
                    <Line type="monotone" dataKey="approved" name={t('st_reserved', lang)} stroke="#2b9763" strokeWidth={3} dot={{ r: 4, fill: '#2b9763', strokeWidth: 2, stroke: '#fff' }} activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Status Distribution Donut */}
            <div className="bg-[#fdfdfc] border border-[#E8E1D3] rounded-[18px] shadow-sm flex flex-col">
              <div className="px-5 py-4 border-b border-[#E8E1D3]/80">
                <h3 className={`font-sans font-extrabold text-[15px] text-gray-900 ${isAr ? 'text-right' : 'text-left'}`}>
                  🎯 {isAr ? 'توزيع الحالات' : 'Status Distribution'}
                </h3>
              </div>
              <div className="p-5 h-[300px] flex flex-col items-center justify-center w-full" style={{ direction: 'ltr' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusData}
                      cx="50%"
                      cy="45%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {statusData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ borderRadius: '12px', border: '1px solid #E8E1D3', fontSize: '12px' }}
                      itemStyle={{ color: '#374151' }}
                    />
                    <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '20px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

          </div>

          {/* Breakdown Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Chart 1: Departments */}
            <div className="bg-[#fdfdfc] border border-[#E8E1D3] rounded-[18px] shadow-sm flex flex-col">
              <div className="px-5 py-4 border-b border-[#E8E1D3]/80">
                <h4 className={`font-sans font-extrabold text-[15px] text-gray-900 ${isAr ? 'text-right' : 'text-left'}`}>
                  🏛️ {t('rep_bydept', lang)}
                </h4>
              </div>
              <div className="p-5 space-y-4 flex-1">
                {deptStats.map((item, idx) => {
                  const max = deptStats[0]?.val || 1;
                  const pct = Math.round((item.val / max) * 100);
                  return (
                    <div key={idx} className="space-y-1.5">
                      <div className="flex justify-between text-xs font-bold text-gray-700">
                        <span>{item.name}</span>
                        <span className="font-sans text-[#8A1538]">{item.val}</span>
                      </div>
                      <div className="h-2.5 bg-[#f4f2eb] rounded-full overflow-hidden border border-[#E8E1D3]/50">
                        <div 
                          className={`h-full bg-[#8A1538] rounded-full transition-all duration-500 ${isAr ? 'float-right' : 'float-left'}`}
                          style={{ width: `${pct}%` }} 
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Chart 2: External Entities */}
            <div className="bg-[#fdfdfc] border border-[#E8E1D3] rounded-[18px] shadow-sm flex flex-col">
              <div className="px-5 py-4 border-b border-[#E8E1D3]/80">
                <h4 className={`font-sans font-extrabold text-[15px] text-gray-900 ${isAr ? 'text-right' : 'text-left'}`}>
                  🏢 {t('rep_byentity', lang)}
                </h4>
              </div>
              <div className="p-5 space-y-4 flex-1">
                {entityStats.map((item, idx) => {
                  const max = entityStats[0]?.val || 1;
                  const pct = Math.round((item.val / max) * 100);
                  return (
                    <div key={idx} className="space-y-1.5">
                      <div className="flex justify-between text-xs font-bold text-gray-700">
                        <span>{item.name}</span>
                        <span className="font-sans text-[#B8945A]">{item.val}</span>
                      </div>
                      <div className="h-2.5 bg-[#f4f2eb] rounded-full overflow-hidden border border-[#E8E1D3]/50">
                        <div 
                          className={`h-full bg-[#B8945A] rounded-full transition-all duration-500 ${isAr ? 'float-right' : 'float-left'}`}
                          style={{ width: `${pct}%` }} 
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Chart 3: Reasons distribution */}
            <div className="bg-[#fdfdfc] border border-[#E8E1D3] rounded-[18px] shadow-sm flex flex-col">
              <div className="px-5 py-4 border-b border-[#E8E1D3]/80">
                <h4 className={`font-sans font-extrabold text-[15px] text-gray-900 ${isAr ? 'text-right' : 'text-left'}`}>
                  💡 {t('rep_byreason', lang)}
                </h4>
              </div>
              <div className="p-5 h-full w-full min-h-[250px]" style={{ direction: 'ltr' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={reasonsStats} layout="vertical" margin={{ top: 0, right: 30, left: 30, bottom: 0 }}>
                    <XAxis type="number" hide />
                    <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#4b5563', fontWeight: 600 }} width={80} />
                    <Tooltip 
                      cursor={{ fill: '#f3f4f6' }}
                      contentStyle={{ borderRadius: '8px', border: '1px solid #E8E1D3', fontSize: '12px' }}
                    />
                    <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                      {reasonsStats.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

          </div>
        </>
      ) : (
        <div className="bg-[#fdfdfc] border border-[#E8E1D3] rounded-[18px] py-16 text-center text-gray-400 shadow-sm mt-6">
          <span className="text-5xl block mb-2">📊</span>
          <p className="font-bold text-gray-800 text-base">{t('no_data', lang)}</p>
          <p className="text-sm mt-1">{isAr ? 'لا توجد بيانات مطابقة لفترة التقرير المحددة.' : 'No data matching the selected report period.'}</p>
        </div>
      )}
    </div>
  );
};
