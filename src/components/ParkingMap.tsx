import React from 'react';
import { VisitorRequest, Settings } from '../types';
import { t } from '../lib/i18n';

interface ParkingMapProps {
  requests: VisitorRequest[];
  settings: Settings;
  role: string;
  lang: 'ar' | 'en';
  onUpdateSettings: (settings: Partial<Settings>) => Promise<void>;
  onSelectRequest: (id: string) => void;
  onAutoAssign: (id: string) => Promise<void>;
  spotGroups: { prefix: string; from: number; to: number }[];
}

const ZONES = [
  { id: 'vip', c: '#7A1538', ar: 'منطقة VIP', en: 'VIP Reserved Area' },
  { id: 'disabled', c: '#2563eb', ar: 'ذوو الإعاقة', en: 'Accessible Parking' },
  { id: 'contractor', c: '#b45309', ar: 'المقاولون والخدمات', en: 'Contractor Stalls' },
  { id: 'visitors', c: '#0a7d33', ar: 'مواقف الزوّار العادية', en: 'General Visitor Stalls' }
];

export const ParkingMap: React.FC<ParkingMapProps> = ({
  requests,
  settings,
  role,
  lang,
  onUpdateSettings,
  onSelectRequest,
  onAutoAssign,
  spotGroups
}) => {
  const isAr = lang === 'ar';
  const canManage = role === 'admin' || role === 'security';

  const [mapDate, setMapDate] = React.useState<string>(new Date().toISOString().slice(0, 10));
  const [selectedSpot, setSelectedSpot] = React.useState<string | null>(null);

  // Re-generate list of overall configured spots dynamically from spot groups
  const SPOTS = React.useMemo(() => {
    const list: string[] = [];
    (settings.spotGroups || []).forEach(g => {
      const p = g.prefix || 'V';
      const from = g.from || 1;
      const to = g.to || 14;
      const width = Math.max(2, String(to).length);
      for (let i = from; i <= to; i++) {
        list.push(`${p}${String(i).padStart(width, '0')}`);
      }
    });
    return list.length ? list : ['V01', 'V02', 'V03', 'V04', 'V05', 'V06', 'V07', 'V08', 'V09', 'V10', 'V11', 'V12', 'V13', 'V14'];
  }, [settings.spotGroups]);

  // Compute spot status on the selected mapDate
  const getSpotDayState = React.useMemo(() => {
    const cache: Record<string, { k: 'oos' | 'now' | 'upcoming' | 'free' | 'booked'; activeRequests: any[] }> = {};

    SPOTS.forEach(s => {
      if ((settings.oosSpots || []).includes(s)) {
        cache[s] = { k: 'oos', activeRequests: [] };
        return;
      }

      const activeOnDate = requests.filter(it => {
        if (it.date !== mapDate) return false;
        if (it.status !== 'reserved' && it.status !== 'completed') return false;
        return it.spots && it.spots.includes(s);
      });

      if (!activeOnDate.length) {
        cache[s] = { k: 'free', activeRequests: [] };
        return;
      }

      // Check gate check-ins to determine if currently inside the stall
      const today = new Date().toISOString().slice(0, 10);
      const isToday = mapDate === today;

      if (isToday) {
        const hasCheckedIn = activeOnDate.some(it => {
          if (it.status !== 'reserved') return false;
          const idx = it.spots.indexOf(s);
          const gate = it.gate?.[idx];
          return gate && gate.in && !gate.out;
        });

        if (hasCheckedIn) {
          cache[s] = { k: 'now', activeRequests: activeOnDate };
          return;
        }

        const allCheckedOut = activeOnDate.every(it => {
          const idx = it.spots.indexOf(s);
          const gate = it.gate?.[idx];
          return gate && gate.out;
        });

        if (allCheckedOut) {
          cache[s] = { k: 'free', activeRequests: activeOnDate };
          return;
        }

        cache[s] = { k: 'upcoming', activeRequests: activeOnDate };
      } else {
        cache[s] = { k: 'booked', activeRequests: activeOnDate };
      }
    });

    return cache;
  }, [SPOTS, requests, mapDate, settings.oosSpots]);

  const totalSpots = SPOTS.length;
  const oosCount = (settings.oosSpots || []).filter(s => SPOTS.includes(s)).length;
  const activeStallCount = totalSpots - oosCount;

  const countByState = React.useMemo(() => {
    const counts = { now: 0, upcoming: 0, booked: 0, free: 0, oos: 0 };
    Object.keys(getSpotDayState).forEach(key => {
      const st = getSpotDayState[key];
      counts[st.k]++;
    });
    return counts;
  }, [getSpotDayState]);

  const occupancyPct = activeStallCount ? Math.round(((countByState.now + countByState.upcoming + countByState.booked) / activeStallCount) * 100) : 0;

  // Waiting list requests for this date
  const waitingList = React.useMemo(() => {
    return requests.filter(r => r.status === 'waiting' && r.date === mapDate);
  }, [requests, mapDate]);

  const zoneOfSpot = (spot: string) => {
    return settings.spotZones?.[spot] || 'visitors';
  };

  const zoneColor = (z: string) => {
    return ZONES.find(x => x.id === z)?.c || '#0a7d33';
  };

  const zoneLabel = (z: string) => {
    const item = ZONES.find(x => x.id === z);
    return isAr ? item?.ar : item?.en;
  };

  // Toggle OOS Status
  const handleToggleOOS = async (spot: string) => {
    const list = settings.oosSpots ? [...settings.oosSpots] : [];
    const idx = list.indexOf(spot);
    if (idx !== -1) {
      list.splice(idx, 1);
    } else {
      list.push(spot);
    }
    await onUpdateSettings({ oosSpots: list });
    setSelectedSpot(spot);
  };

  // Change spot zone allocation
  const handleZoneChange = async (spot: string, zone: string) => {
    const zones = settings.spotZones ? { ...settings.spotZones } : {};
    zones[spot] = zone;
    await onUpdateSettings({ spotZones: zones });
    setSelectedSpot(spot);
  };

  const spotDetails = selectedSpot ? getSpotDayState[selectedSpot] : null;

  return (
    <div className="space-y-6" style={{ direction: isAr ? 'rtl' : 'ltr' }}>
      {/* KPI Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E8E1D3] rounded-[16px] p-4 relative overflow-hidden shadow-sm text-right">
          <div className="absolute top-0 right-0 w-1.5 h-full bg-[#8A1538]" />
          <div className="text-sm text-gray-500 font-semibold">{t('map_total', lang)}</div>
          <div className="text-3xl font-bold font-sans text-gray-900 mt-1">{totalSpots}</div>
          <div className="text-[11.5px] text-gray-400 mt-1">{t('map_total_m', lang)}</div>
        </div>

        <div className="bg-white border border-[#E8E1D3] rounded-[16px] p-4 relative overflow-hidden shadow-sm text-right">
          <div className="absolute top-0 right-0 w-1.5 h-full bg-[#B23A3A]" />
          <div className="text-sm text-[#B23A3A] font-semibold">{mapDate === new Date().toISOString().slice(0, 10) ? t('map_now', lang) : t('map_booked', lang)}</div>
          <div className="text-3xl font-bold font-sans text-gray-900 mt-1">{mapDate === new Date().toISOString().slice(0, 10) ? countByState.now : countByState.booked}</div>
          <div className="text-[11.5px] text-gray-400 mt-1">{t('map_now_m', lang)}</div>
        </div>

        <div className="bg-white border border-[#E8E1D3] rounded-[16px] p-4 relative overflow-hidden shadow-sm text-right">
          <div className="absolute top-0 right-0 w-1.5 h-full bg-[#f59e0b]" />
          <div className="text-sm text-[#b45309] font-semibold">{mapDate === new Date().toISOString().slice(0, 10) ? t('map_upcoming', lang) : t('map_daybook', lang)}</div>
          <div className="text-3xl font-bold font-sans text-gray-900 mt-1">{mapDate === new Date().toISOString().slice(0, 10) ? countByState.upcoming : countByState.now + countByState.upcoming + countByState.booked}</div>
          <div className="text-[11.5px] text-gray-400 mt-1">{t('map_upcoming_m', lang)}</div>
        </div>

        <div className="bg-white border border-[#E8E1D3] rounded-[16px] p-4 relative overflow-hidden shadow-sm text-right">
          <div className="absolute top-0 right-0 w-1.5 h-full bg-[#10b981]" />
          <div className="text-sm text-[#047857] font-semibold">{t('map_free', lang)}</div>
          <div className="text-3xl font-bold font-sans text-gray-900 mt-1">{countByState.free}</div>
          <div className="text-[11.5px] text-gray-400 mt-1">{t('map_free_m', lang)}</div>
        </div>
      </div>

      {/* Main Map Board */}
      <div className="bg-white border border-[#E8E1D3] rounded-[18px] p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 border-b border-gray-100 pb-4 mb-6">
          <h3 className="font-sans font-bold text-lg text-gray-900 flex items-center gap-2">
            <span>🗺️</span> {t('map_title', lang)}
          </h3>
          <div className="flex flex-wrap items-center gap-3">
            {canManage && (
              <label className="flex items-center gap-2 text-xs text-gray-600 bg-gray-50 border border-gray-200 px-3 py-1.5 rounded-xl cursor-pointer">
                <input 
                  type="checkbox" 
                  checked={!!settings.autoRelease}
                  onChange={async (e) => onUpdateSettings({ autoRelease: e.target.checked })}
                  className="rounded text-[#8A1538]" 
                />
                <span>{t('map_autorel', lang)}</span>
              </label>
            )}
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-400">{t('map_date', lang)}</span>
              <input 
                type="date" 
                value={mapDate}
                onChange={(e) => {
                  setMapDate(e.target.value || new Date().toISOString().slice(0, 10));
                  setSelectedSpot(null);
                }}
                className="bg-white border border-gray-200 rounded-lg px-2.5 py-1 text-sm font-sans" 
              />
            </div>
            <span className={`text-xs px-2.5 py-1 rounded-full font-bold ${occupancyPct < 85 ? 'bg-[#E4F3EB] text-[#1E7A52]' : 'bg-[#FAE7E7] text-[#B23A3A]'}`}>
              {t('map_occ', lang)}: {occupancyPct}%
            </span>
          </div>
        </div>

        {/* Spots Grid */}
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 gap-3">
          {SPOTS.map(s => {
            const st = getSpotDayState[s];
            const zone = zoneOfSpot(s);
            const isSel = selectedSpot === s;

            let stateClass = 'border-gray-200 bg-white hover:border-[#8A1538]';
            let bgCircle = 'bg-gray-100 text-gray-400';
            if (st.k === 'oos') {
              stateClass = 'border-gray-300 bg-gray-100 opacity-60';
              bgCircle = 'bg-gray-400 text-white';
            } else if (st.k === 'now') {
              stateClass = 'border-rose-200 bg-[#fdf2f4] hover:border-rose-400';
              bgCircle = 'bg-rose-600 text-white';
            } else if (st.k === 'upcoming') {
              stateClass = 'border-amber-200 bg-[#fdf9ee] hover:border-amber-400';
              bgCircle = 'bg-amber-500 text-white';
            } else if (st.k === 'booked') {
              stateClass = 'border-rose-200 bg-[#fdf2f4] hover:border-rose-400';
              bgCircle = 'bg-rose-600 text-white';
            } else if (st.k === 'free') {
              stateClass = 'border-emerald-200 bg-[#f2fbf5] hover:border-emerald-400';
              bgCircle = 'bg-emerald-600 text-white';
            }

            return (
              <button
                key={s}
                onClick={() => setSelectedSpot(s)}
                className={`relative border-[1.5px] rounded-xl p-3 flex flex-col items-center gap-1.5 transition-all text-center cursor-pointer ${stateClass} ${isSel ? 'ring-2 ring-[#B8945A]' : ''}`}
              >
                <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full border border-white shadow-sm" style={{ backgroundColor: zoneColor(zone) }} title={zoneLabel(zone)} />
                <span className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${bgCircle}`}>P</span>
                <span className="font-bold font-sans text-xs text-gray-800">{s}</span>
                {st.activeRequests.length > 0 && (
                  <span className="text-[9px] bg-rose-50 text-rose-800 font-bold px-1.5 py-0.5 rounded">
                    {st.activeRequests.length} {t('map_slots', lang)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-6 text-xs text-gray-500 border-t border-gray-100 pt-4">
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-3.5 rounded bg-emerald-600" />
            <span>{t('map_free', lang)}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-3.5 rounded bg-rose-600" />
            <span>{mapDate === new Date().toISOString().slice(0, 10) ? t('map_now', lang) : t('map_booked', lang)}</span>
          </div>
          {mapDate === new Date().toISOString().slice(0, 10) && (
            <div className="flex items-center gap-2">
              <span className="w-3.5 h-3.5 rounded bg-amber-500" />
              <span>{t('map_upcoming', lang)}</span>
            </div>
          )}
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-3.5 rounded bg-gray-400" />
            <span>{t('map_oos', lang)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-2 text-xs text-gray-400">
          {ZONES.map(z => (
            <div key={z.id} className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: z.c }} />
              <span>{isAr ? z.ar : z.en}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Waiting List Section */}
      <div className="bg-white border border-[#E8E1D3] rounded-[18px] shadow-sm overflow-hidden">
        <div className="flex items-center justify-between border-b border-gray-100 p-4 bg-gray-50/50">
          <h3 className="font-sans font-bold text-sm text-gray-900 flex items-center gap-2">
            <span>⏳</span> {isAr ? 'قائمة انتظار المواقف' : 'Waiting List'}
          </h3>
          <span className="bg-[#fef3d7] text-[#9a6d00] text-[11px] font-bold px-3 py-1 rounded-full flex items-center gap-1.5 shadow-sm">
            {waitingList.length} <span className="w-1.5 h-1.5 rounded-full bg-[#9a6d00]"></span>
          </span>
        </div>

        <div className="p-6">
          {waitingList.length > 0 ? (
            <div className="space-y-3">
              {waitingList.map((it, idx) => {
                const reqCount = Math.max(1, it.plates.length);
                const freeStalls = SPOTS.filter(s => {
                  const dayState = getSpotDayState[s];
                  return dayState.k === 'free';
                });
                const canAllocate = freeStalls.length >= reqCount;

                return (
                  <div key={it.id} className="bg-white border border-gray-100 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm hover:shadow-md transition-shadow">
                    <div className="text-right">
                      <div className="flex flex-wrap items-center gap-2">
                        <b onClick={() => onSelectRequest(it.id)} className="text-[#8A1538] hover:underline cursor-pointer font-sans text-sm">{it.id}</b>
                        <span className="bg-[#fef3d7] text-[#9a6d00] text-[10px] font-bold px-2 py-0.5 rounded-full">
                          {t('cat_' + it.category, lang)}
                        </span>
                        <span className="bg-gray-100 text-gray-600 text-[10px] font-bold px-2 py-0.5 rounded-full">
                          {isAr ? 'الترتيب:' : 'Queue Pos:'} #{idx + 1}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-gray-800 mt-1">{it.visitors.join('، ')} · {it.entity}</div>
                      <div className="text-xs text-gray-400 mt-0.5">
                        {it.date} · {it.from} – {it.to} · {reqCount} {t('sec_cars', lang)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 self-stretch sm:self-auto justify-end">
                      {canAllocate ? (
                        <>
                          <span className="text-xs text-emerald-700 bg-[#E4F3EB] font-bold px-2.5 py-1 rounded-full shadow-sm">{t('wait_avail', lang)}</span>
                          {canManage && (
                            <button
                              onClick={() => onAutoAssign(it.id)}
                              className="bg-[#10b981] hover:bg-[#059669] text-white text-xs font-bold py-1.5 px-3 rounded-lg transition duration-150 cursor-pointer shadow-sm"
                            >
                              ✅ {t('wait_assign', lang)}
                            </button>
                          )}
                        </>
                      ) : (
                        <span className="text-xs text-amber-700 bg-[#fef3d7] font-bold px-2.5 py-1 rounded-full shadow-sm">{t('wait_full', lang)}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-8 text-center text-gray-400 text-xs font-medium">
              {isAr ? 'لا توجد طلبات في قائمة الانتظار.' : 'No requests in the waiting list.'}
            </div>
          )}
        </div>
      </div>

      {/* Spot Inspector Detail Drawer */}
      {selectedSpot && spotDetails && (
        <div className="bg-white border border-[#E8E1D3] rounded-[18px] shadow-sm overflow-hidden mb-6">
          <div className="flex items-center justify-between border-b border-gray-100 p-4 bg-gray-50/50">
            <h4 className="font-sans font-bold text-base text-gray-900 flex items-center gap-2">
              <span className="text-[#8A1538]">الموقف {selectedSpot} - </span>
              <span className="text-sm font-normal text-gray-500 flex items-center gap-1.5">
                 <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: zoneColor(zoneOfSpot(selectedSpot)) }} />
                 {zoneLabel(zoneOfSpot(selectedSpot))}
              </span>
            </h4>
            <div className="flex items-center gap-2">
              {canManage && (
                <>
                  <span className="text-xs text-gray-500">{isAr ? 'المنطقة:' : 'Zone:'}</span>
                  <select
                    value={zoneOfSpot(selectedSpot)}
                    onChange={(e) => handleZoneChange(selectedSpot, e.target.value)}
                    className="bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs font-sans shadow-sm"
                  >
                    {ZONES.map(z => (
                      <option key={z.id} value={z.id}>{isAr ? z.ar : z.en}</option>
                    ))}
                  </select>
                  {spotDetails.activeRequests.length === 0 && (
                    <button
                      onClick={() => handleToggleOOS(selectedSpot)}
                      className="text-[11px] bg-white hover:bg-rose-50 text-[#B23A3A] font-bold border border-[#B23A3A] py-1 px-2.5 rounded-lg transition cursor-pointer shadow-sm ml-2"
                    >
                      {settings.oosSpots?.includes(selectedSpot) ? t('map_restore', lang) : t('map_setoos', lang)}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="p-6">
            {spotDetails.k === 'oos' ? (
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-6 text-center text-sm text-gray-500">
                <span className="text-3xl block mb-2">⚠️</span>
                <b>{t('map_oos', lang)}</b>
                <p className="text-xs mt-1">{t('map_oos_d', lang)}</p>
              </div>
            ) : spotDetails.activeRequests.length === 0 ? (
              <div className="bg-[#f2fbf5] border border-emerald-100 rounded-xl p-6 text-center text-sm text-emerald-800">
                <span className="text-3xl block mb-2">✅</span>
                <b>{t('map_free', lang)}</b>
                <p className="text-xs mt-1">{t('map_free_d', lang)}</p>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="text-xs text-gray-500 font-semibold text-right">
                  {isAr ? 'الفترات الزمنية لهذا اليوم — ' : 'Time slots for today — '} <span className="font-sans font-bold">{mapDate}</span>
                </div>

                {/* Graphical Timeline */}
                <div className="mt-2">
                  <div className="relative w-full h-8 bg-gray-50 rounded-lg overflow-hidden border border-gray-200">
                    {/* Hour marks (07:00 to 19:00 = 12 hours) */}
                    {[0, 2, 4, 6, 8, 10, 12].map(i => (
                      <div key={i} className="absolute top-0 bottom-0 border-l border-gray-200 z-0" style={{ left: `${(i / 12) * 100}%` }}></div>
                    ))}
                    
                    {/* Current Time Indicator (if today) */}
                    {mapDate === new Date().toISOString().slice(0, 10) && (
                      <div 
                        className="absolute top-0 bottom-0 border-l-[2px] border-emerald-500 z-20" 
                        style={{ left: `${Math.min(100, Math.max(0, ((new Date().getHours() * 60 + new Date().getMinutes() - 7 * 60) / (12 * 60)) * 100))}%` }}
                      ></div>
                    )}
                    
                    {/* Booked Slots */}
                    {spotDetails.activeRequests.map(r => {
                      const sIdx = r.spots.indexOf(selectedSpot);
                      const gate = r.gate?.[sIdx];
                      const hasOut = gate && gate.out;
                      const hasIn = gate && gate.in;
                      
                      let bgColor = 'bg-[#8A1538]';
                      if (r.status === 'completed' || hasOut) bgColor = 'bg-gray-400';
                      else if (hasIn) bgColor = 'bg-emerald-600';
                      
                      const [fH, fM] = r.from.split(':').map(Number);
                      const [tH, tM] = r.to.split(':').map(Number);
                      const startMins = fH * 60 + fM;
                      const endMins = tH * 60 + tM;
                      const dayStartMins = 7 * 60;
                      const dayEndMins = 19 * 60;
                      
                      const boundedStart = Math.max(dayStartMins, startMins);
                      const boundedEnd = Math.min(dayEndMins, endMins);
                      
                      if (boundedStart >= dayEndMins || boundedEnd <= dayStartMins) return null;
                      
                      const left = ((boundedStart - dayStartMins) / (12 * 60)) * 100;
                      const width = ((boundedEnd - boundedStart) / (12 * 60)) * 100;

                      return (
                        <div 
                          key={r.id} 
                          className={`absolute top-0 bottom-0 rounded-sm z-10 flex items-center justify-center text-[10px] font-bold text-white shadow-sm overflow-hidden ${bgColor}`} 
                          style={{ left: `${left}%`, width: `${width}%` }}
                          title={`${r.from} - ${r.to}`}
                        >
                          <span className="truncate px-1 font-sans flex items-center justify-center gap-0.5" dir="ltr">
                            <span>{r.from}</span>
                            <span>-</span>
                            <span>{r.to}</span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex justify-between text-[10px] text-gray-400 font-sans font-bold mt-1.5 px-1 relative">
                    <span className="absolute -translate-x-1/2" style={{left: '0%'}}>07</span>
                    <span className="absolute -translate-x-1/2" style={{left: '16.66%'}}>09</span>
                    <span className="absolute -translate-x-1/2" style={{left: '33.33%'}}>11</span>
                    <span className="absolute -translate-x-1/2" style={{left: '50%'}}>13</span>
                    <span className="absolute -translate-x-1/2" style={{left: '66.66%'}}>15</span>
                    <span className="absolute -translate-x-1/2" style={{left: '83.33%'}}>17</span>
                    <span className="absolute -translate-x-1/2" style={{left: '100%'}}>19</span>
                  </div>
                </div>

                {/* Day slots list */}
                <div className="space-y-3 pt-4">
                  {[...spotDetails.activeRequests].sort((a, b) => a.from.localeCompare(b.from)).map(r => {
                    const sIdx = r.spots.indexOf(selectedSpot);
                    const gate = r.gate?.[sIdx];
                    const hasIn = gate && gate.in;
                    const hasOut = gate && gate.out;
                    const noShow = gate && gate.noShow;

                    let statusBadge = (
                      <span className="text-[10px] bg-[#fef3d7] text-[#9a6d00] px-2.5 py-1 rounded-full font-bold flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#9a6d00]"></span>
                        {isAr ? 'بانتظار الدخول' : 'Waiting for entry'}
                      </span>
                    );
                    if (r.status === 'completed' || hasOut) {
                      if (noShow) {
                        statusBadge = (
                          <span className="text-[10px] bg-rose-50 text-rose-700 px-2.5 py-1 rounded-full font-bold flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-700"></span>
                            {isAr ? 'ملغي / لم يحضر' : 'Cancelled / No Show'}
                          </span>
                        );
                      } else {
                        statusBadge = (
                          <span className="text-[10px] bg-gray-100 text-gray-600 px-2.5 py-1 rounded-full font-bold flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-gray-500"></span>
                            {isAr ? 'انتهت الزيارة' : 'Visit Ended'}
                          </span>
                        );
                      }
                    } else if (hasIn) {
                      statusBadge = (
                        <span className="text-[10px] bg-[#E4F3EB] text-[#1E7A52] px-2.5 py-1 rounded-full font-bold flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#1E7A52]"></span>
                          {isAr ? 'داخل الموقع' : 'Inside Site'}
                        </span>
                      );
                    }

                    return (
                      <div 
                        key={r.id}
                        className="bg-white border border-gray-100 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:shadow-md transition-shadow"
                      >
                        <div className="flex items-center gap-4">
                          <button
                            onClick={() => onSelectRequest(r.id)}
                            className="bg-white border border-gray-200 text-gray-700 hover:text-[#8A1538] hover:border-[#8A1538] text-xs font-bold px-3 py-1.5 rounded-lg cursor-pointer transition font-sans shadow-sm"
                          >
                            {r.id}
                          </button>
                          
                          {statusBadge}
                        </div>

                        <div className="text-left flex items-center gap-4 font-sans">
                          <div className="text-right">
                            <div className="text-sm text-gray-800 font-bold mb-0.5">
                              {r.visitors[sIdx] || r.visitors[0]}
                            </div>
                            <div className="text-xs text-gray-500 font-bold">
                              {r.plates[sIdx] || r.plates[0]} <span className="opacity-50 mx-1">|</span> {r.entity}
                            </div>
                          </div>
                          <div className="text-[#8A1538] font-bold text-sm bg-rose-50 px-3 py-1.5 rounded-lg border border-rose-100 flex items-center gap-1 font-sans" dir="ltr">
                            <span>{r.from}</span>
                            <span>-</span>
                            <span>{r.to}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
