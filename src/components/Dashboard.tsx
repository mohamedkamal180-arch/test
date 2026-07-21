import React from 'react';
import { VisitorRequest, Settings } from '../types';
import { t } from '../lib/i18n';

interface DashboardProps {
  requests: VisitorRequest[];
  settings: Settings;
  role: string;
  username: string;
  lang: 'ar' | 'en';
  onNavigate: (view: string) => void;
  onSelectRequest: (id: string) => void;
  spotGroups: { prefix: string; from: number; to: number }[];
}

export const Dashboard: React.FC<DashboardProps> = ({
  requests,
  settings,
  role,
  username,
  lang,
  onNavigate,
  onSelectRequest,
  spotGroups
}) => {
  const isAr = lang === 'ar';
  const [statusFilter, setStatusFilter] = React.useState<string | null>(null);

  // Filters visible items based on roles
  const visibleItems = React.useMemo(() => {
    if (role === 'host') {
      return requests.filter(x => x.ownerUsername === username);
    }
    if (role === 'security') {
      return requests.filter(x => ['endorsed', 'waiting', 'reserved', 'completed'].includes(x.status));
    }
    return requests;
  }, [requests, role, username]);

  // Compute metrics
  const counts = React.useMemo(() => {
    const c = { submitted: 0, endorsed: 0, reserved: 0, rejected: 0, waiting: 0 };
    visibleItems.forEach(x => {
      if (c[x.status as keyof typeof c] !== undefined) {
        c[x.status as keyof typeof c]++;
      }
    });
    return c;
  }, [visibleItems]);

  const pendingCount = counts.submitted + counts.endorsed;
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayCount = visibleItems.filter(x => x.date === todayStr).length;

  const totalSpots = React.useMemo(() => {
    let sum = 0;
    spotGroups.forEach(g => {
      const from = g.from || 1;
      const to = g.to || 14;
      sum += (to - from + 1);
    });
    return sum || 14;
  }, [spotGroups]);

  // Compute currently parked spots (vehicles checked in but not checked out)
  const occupiedSpots = React.useMemo(() => {
    const set = new Set<string>();
    requests.forEach(it => {
      if (it.status === 'reserved' && Array.isArray(it.gate)) {
        it.spots.forEach((s, idx) => {
          const g = it.gate?.[idx];
          if (g && g.in && !g.out) {
            set.add(s);
          }
        });
      }
    });
    return set;
  }, [requests]);

  const occupiedCount = occupiedSpots.size;
  const availableCount = Math.max(0, totalSpots - occupiedCount);
  const occupancyPercentage = totalSpots ? Math.round((occupiedCount / totalSpots) * 100) : 0;

  const displayedRequests = React.useMemo(() => {
    let filtered = visibleItems;
    if (statusFilter === 'pending') {
      filtered = filtered.filter(x => x.status === 'submitted' || x.status === 'endorsed');
    } else if (statusFilter === 'approved') {
      filtered = filtered.filter(x => x.status === 'reserved');
    } else if (statusFilter === 'today') {
      filtered = filtered.filter(x => x.date === todayStr);
    } else if (statusFilter === 'all') {
      return filtered;
    }
    return statusFilter ? filtered : visibleItems.slice(0, 5);
  }, [visibleItems, statusFilter, todayStr]);

  const reasonsDistribution = React.useMemo(() => {
    const distribution: Record<string, number> = { gov: 0, vip: 0, special: 0, heavy: 0, fullday: 0 };
    visibleItems.forEach(it => {
      if (it.reasons) {
        Object.keys(distribution).forEach(k => {
          if (it.reasons[k]) {
            distribution[k]++;
          }
        });
      }
    });
    return distribution;
  }, [visibleItems]);


  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-white border border-[#E8E1D3] rounded-[18px] p-6 shadow-sm flex flex-col md:flex-row items-center gap-4 justify-between">
        <div className="flex items-center gap-4 text-right" style={{ direction: isAr ? 'rtl' : 'ltr' }}>
          <span className="text-4xl">👋</span>
          <div>
            <h2 className="font-sans font-bold text-xl text-gray-900">{t('welcome', lang)}</h2>
            <p className="text-sm text-gray-500 mt-1">
              {settings.orgName} · {settings.approvalTerm} ➜ {settings.reservationTerm}
            </p>
          </div>
        </div>
        <button 
          onClick={() => onNavigate('new')}
          className="w-full md:w-auto bg-[#8A1538] hover:bg-[#5E0E26] text-white font-bold py-2.5 px-6 rounded-xl transition duration-150 flex items-center justify-center gap-2 shadow-md cursor-pointer"
        >
          <span>➕</span> {t('nav_new', lang)}
        </button>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4" style={{ direction: isAr ? 'rtl' : 'ltr' }}>
        {/* KPI: Total */}
        <div 
          onClick={() => setStatusFilter('all')}
          className={`bg-white border ${statusFilter === 'all' ? 'border-[#B8945A] shadow-md bg-gray-50' : 'border-[#E8E1D3] shadow-sm'} rounded-[16px] p-4 relative overflow-hidden text-right cursor-pointer hover:shadow-md transition-all`}
        >
          <div className="absolute top-0 right-0 w-1.5 h-full bg-[#B8945A]" />
          <div className="text-sm text-gray-500 font-semibold">{t(role === 'host' ? 'kpi_my' : 'kpi_total', lang)}</div>
          <div className="text-3xl font-bold font-sans text-gray-900 mt-1">{visibleItems.length}</div>
          <div className="text-[11.5px] text-gray-400 mt-1">{t('kpi_total_m', lang)}</div>
        </div>

        {/* KPI: Pending */}
        <div 
          onClick={() => setStatusFilter('pending')}
          className={`bg-white border ${statusFilter === 'pending' ? 'border-[#f59e0b] shadow-md bg-orange-50/30' : 'border-[#E8E1D3] shadow-sm'} rounded-[16px] p-4 relative overflow-hidden text-right cursor-pointer hover:shadow-md transition-all`}
        >
          <div className="absolute top-0 right-0 w-1.5 h-full bg-[#f59e0b]" />
          <div className="text-sm text-[#b45309] font-semibold">{t('rep_processing', lang)}</div>
          <div className="text-3xl font-bold font-sans text-gray-900 mt-1">{pendingCount}</div>
          <div className="text-[11.5px] text-gray-400 mt-1">{t('rep_need', lang)}</div>
        </div>

        {/* KPI: Approved */}
        <div 
          onClick={() => setStatusFilter('approved')}
          className={`bg-white border ${statusFilter === 'approved' ? 'border-[#10b981] shadow-md bg-emerald-50/30' : 'border-[#E8E1D3] shadow-sm'} rounded-[16px] p-4 relative overflow-hidden text-right cursor-pointer hover:shadow-md transition-all`}
        >
          <div className="absolute top-0 right-0 w-1.5 h-full bg-[#10b981]" />
          <div className="text-sm text-[#047857] font-semibold">{t('kpi_ready', lang)}</div>
          <div className="text-3xl font-bold font-sans text-gray-900 mt-1">{counts.reserved}</div>
          <div className="text-[11.5px] text-gray-400 mt-1">{t('kpi_ready_m', lang)}</div>
        </div>

        {/* KPI: Today */}
        <div 
          onClick={() => setStatusFilter('today')}
          className={`bg-white border ${statusFilter === 'today' ? 'border-[#3b82f6] shadow-md bg-blue-50/30' : 'border-[#E8E1D3] shadow-sm'} rounded-[16px] p-4 relative overflow-hidden text-right cursor-pointer hover:shadow-md transition-all`}
        >
          <div className="absolute top-0 right-0 w-1.5 h-full bg-[#3b82f6]" />
          <div className="text-sm text-gray-500 font-semibold">{t('kpi_today', lang)}</div>
          <div className="text-3xl font-bold font-sans text-gray-900 mt-1">{todayCount}</div>
          <div className="text-[11.5px] text-gray-400 mt-1">{t('kpi_today_m', lang)}</div>
        </div>
      </div>

      {/* Spot Status Summary Card */}
      <div className="bg-white border border-[#E8E1D3] rounded-[18px] p-6 shadow-sm" style={{ direction: isAr ? 'rtl' : 'ltr' }}>
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-gray-100 pb-4 mb-4">
          <h3 className="font-sans font-bold text-lg text-gray-900 flex items-center gap-2">
            <span>🅿️</span> {t('spot_status', lang)}
          </h3>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => onNavigate('map')}
              className="text-xs bg-gray-50 hover:bg-gray-100 text-[#8A1538] font-bold border border-gray-200 py-1.5 px-3 rounded-lg cursor-pointer"
            >
              🗺️ {t('nav_map', lang)}
            </button>
            <span className={`text-xs px-2.5 py-1 font-bold rounded-full ${availableCount > 0 ? 'bg-[#E4F3EB] text-[#1E7A52]' : 'bg-[#FAE7E7] text-[#B23A3A]'}`}>
              {availableCount} {t('spot_free_short', lang)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-4 text-center">
          <div className="bg-gray-50/50 rounded-xl p-3 border border-gray-100">
            <div className="text-xl font-bold text-[#1E7A52]">{availableCount}</div>
            <div className="text-xs text-gray-400 mt-1">{t('spot_available', lang)}</div>
          </div>
          <div className="bg-gray-50/50 rounded-xl p-3 border border-gray-100">
            <div className="text-xl font-bold text-[#B23A3A]">{occupiedCount}</div>
            <div className="text-xs text-gray-400 mt-1">{t('spot_occupied', lang)}</div>
          </div>
          <div className="bg-gray-50/50 rounded-xl p-3 border border-gray-100">
            <div className="text-xl font-bold text-gray-800">{totalSpots}</div>
            <div className="text-xs text-gray-400 mt-1">{t('spot_total', lang)}</div>
          </div>
        </div>

        <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden mt-4">
          <div className="h-full bg-gradient-to-r from-[#8A1538] to-[#B8945A] rounded-full transition-all duration-500" style={{ width: `${occupancyPercentage}%` }} />
        </div>
        <div className="flex items-center justify-between text-xs text-gray-400 mt-1.5 font-sans">
          <span>{t('spot_occupied', lang)}: {occupancyPercentage}%</span>
          <span>{occupiedCount} / {totalSpots}</span>
        </div>
      </div>

      {/* Main Section Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" style={{ direction: isAr ? 'rtl' : 'ltr' }}>
        {/* Recent Requests Table */}
        <div className="lg:col-span-8 bg-white border border-[#E8E1D3] rounded-[18px] overflow-hidden shadow-sm">
          <div className="flex items-center justify-between p-4 border-b border-gray-100">
            <h3 className="font-sans font-bold text-base text-gray-900">
              {statusFilter === 'all' ? t('kpi_total', lang) : 
               statusFilter === 'pending' ? t('rep_processing', lang) :
               statusFilter === 'approved' ? t('kpi_ready', lang) :
               statusFilter === 'today' ? t('kpi_today', lang) :
               t('recent', lang)}
            </h3>
            <div className="flex gap-2 items-center">
              {statusFilter && (
                <button 
                  onClick={() => setStatusFilter(null)}
                  className="text-xs text-gray-500 hover:text-gray-900 px-2 py-1 bg-gray-100 rounded-md cursor-pointer mr-2"
                >
                  {isAr ? 'إلغاء الفلتر ✖' : '✖ Clear Filter'}
                </button>
              )}
              <button 
                onClick={() => onNavigate('requests')}
                className="text-xs font-bold text-[#8A1538] hover:text-[#5E0E26] cursor-pointer"
              >
                {t('view_all', lang)} ➜
              </button>
            </div>
          </div>

          {displayedRequests.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm whitespace-nowrap">
                <thead className="bg-gray-50/75 text-gray-400 text-xs font-semibold">
                  <tr>
                    <th className="p-3 pr-4">{t('hdr_ref', lang)}</th>
                    <th className="p-3">{t('hdr_visitor_entity', lang)}</th>
                    <th className="p-3">{t('hdr_date', lang)}</th>
                    <th className="p-3 pl-4 text-center">{t('hdr_status', lang)}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-gray-700">
                  {displayedRequests.map(r => {
                    const isToday = r.date === todayStr;
                    let badgeClass = 'bg-blue-50 text-blue-700';
                    let statusLabel = t('st_submitted', lang);
                    if (r.status === 'endorsed') {
                      badgeClass = 'bg-yellow-50 text-yellow-700';
                      statusLabel = t('st_endorsed', lang);
                    } else if (r.status === 'reserved') {
                      badgeClass = 'bg-emerald-50 text-emerald-700';
                      statusLabel = t('st_reserved', lang);
                    } else if (r.status === 'rejected') {
                      badgeClass = 'bg-rose-50 text-rose-700';
                      statusLabel = t('st_rejected', lang);
                    } else if (r.status === 'waiting') {
                      badgeClass = 'bg-[#fef3d7] text-[#9a6d00]';
                      statusLabel = t('st_waiting', lang);
                    } else if (r.status === 'completed') {
                      badgeClass = 'bg-gray-100 text-gray-600';
                      statusLabel = t('st_completed', lang);
                    }

                    return (
                      <tr 
                        key={r.id} 
                        onClick={() => onSelectRequest(r.id)}
                        className="hover:bg-gray-50/60 cursor-pointer transition-colors"
                      >
                        <td className="p-3 pr-4 font-bold text-[#8A1538] font-sans">{r.id}</td>
                        <td className="p-3">
                          <div className="font-bold text-gray-900">{r.visitors[0] || '—'}</div>
                          <div className="text-xs text-gray-400">{r.entity}</div>
                        </td>
                        <td className="p-3">
                          <div>{r.date}</div>
                          <div className="text-xs text-gray-400 font-sans flex items-center gap-0.5" dir="ltr">
                            <span>{r.from}</span>
                            <span>-</span>
                            <span>{r.to}</span>
                          </div>
                        </td>
                        <td className="p-3 pl-4 text-center">
                          <span className={`inline-block text-xs px-2.5 py-1 rounded-full font-bold ${badgeClass}`}>
                            {statusLabel}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-12 text-center text-gray-400">
              <span className="text-4xl block mb-2">📁</span>
              <p className="font-bold text-gray-800">{t('empty_none', lang)}</p>
              <p className="text-xs text-gray-400 mt-1">{t('empty_none_d', lang)}</p>
            </div>
          )}
        </div>

        {/* Reasons and Status distribution */}
        <div className="lg:col-span-4 bg-[#fdfdfc] border border-[#E8E1D3] rounded-[18px] shadow-sm flex flex-col">
          <div className="px-5 py-4 border-b border-[#E8E1D3]/80">
            <h3 className={`font-sans font-extrabold text-[15px] text-gray-900 ${isAr ? 'text-right' : 'text-left'}`}>
              {isAr ? 'توزيع الحالات' : 'Status Distribution'}
            </h3>
          </div>
          
          <div className="p-5 flex flex-col gap-6">
            {/* Status Bars */}
            <div className="space-y-4">
              {[
                { count: counts.reserved, color: 'bg-[#2b9763]', label: t('st_reserved', lang) },
                { count: counts.waiting, color: 'bg-[#cf9028]', label: t('st_waiting', lang) },
                { count: counts.submitted, color: 'bg-[#3b82f6]', label: t('st_submitted', lang) },
                { count: counts.rejected, color: 'bg-[#be1e3e]', label: t('st_rejected', lang) },
              ].map((item, idx) => {
                const pct = visibleItems.length > 0 ? (item.count / visibleItems.length) * 100 : 0;
                return (
                  <div key={idx} className="flex items-center gap-3">
                    <div className={`w-32 text-[11.5px] font-bold text-gray-700 ${isAr ? 'text-right' : 'text-left'}`}>{item.label}</div>
                    <div className="flex-1 h-4 bg-[#f4f2eb] rounded-full border border-[#E8E1D3]/80 relative overflow-hidden">
                       <div className={`absolute top-0 bottom-0 ${isAr ? 'right-0' : 'left-0'} ${item.color} rounded-full transition-all duration-500`} style={{ width: `${pct}%` }} />
                    </div>
                    <div className="w-6 text-center font-extrabold text-[13px] text-gray-900 font-sans">{item.count}</div>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-[#E8E1D3]/80" />

            {/* Reason Bars */}
            <div className="space-y-4">
              <div className={`text-[10.5px] text-gray-400 font-medium mb-1 ${isAr ? 'text-right' : 'text-left'}`}>{isAr ? 'حسب سبب الحجز' : 'By reservation reason'}</div>
              {[
                { count: reasonsDistribution.gov, label: t('reasons_lbl_g', lang) },
                { count: reasonsDistribution.vip, label: t('reasons_lbl_vip', lang) },
                { count: reasonsDistribution.special, label: t('reasons_lbl_special', lang) },
                { count: reasonsDistribution.heavy, label: t('reasons_lbl_heavy', lang) },
                { count: reasonsDistribution.fullday, label: isAr ? 'يوم كامل' : 'Full Day' },
              ].map((item, idx) => {
                const pct = visibleItems.length > 0 ? (item.count / visibleItems.length) * 100 : 0;
                return (
                  <div key={idx} className="flex items-center gap-3">
                    <div className={`w-32 text-[11.5px] font-bold text-gray-700 ${isAr ? 'text-right' : 'text-left'}`}>{item.label}</div>
                    <div className="flex-1 h-4 bg-[#f4f2eb] rounded-full border border-[#E8E1D3]/80 relative overflow-hidden">
                       <div className={`absolute top-0 bottom-0 ${isAr ? 'right-0' : 'left-0'} bg-[#8A1538] rounded-full transition-all duration-500`} style={{ width: `${pct}%` }} />
                    </div>
                    <div className="w-6 text-center font-extrabold text-[13px] text-gray-900 font-sans">{item.count}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
