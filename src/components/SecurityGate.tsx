import React from 'react';
import { VisitorRequest, Settings } from '../types';
import { t } from '../lib/i18n';
import { api } from '../lib/api';

interface SecurityGateProps {
  requests: VisitorRequest[];
  settings: Settings;
  lang: 'ar' | 'en';
  onSelectRequest: (id: string) => void;
  onGateAction: (id: string, action: 'checkin' | 'release' | 'gate_in' | 'gate_out', index: number) => Promise<void>;
  spotGroups: { prefix: string; from: number; to: number }[];
}

export const SecurityGate: React.FC<SecurityGateProps> = ({
  requests,
  settings,
  lang,
  onSelectRequest,
  onGateAction,
  spotGroups
}) => {
  const isAr = lang === 'ar';
  const [searchQuery, setSearchQuery] = React.useState<string>('');
  const [activeTab, setActiveTab] = React.useState<'present' | 'expected'>('present');

  // QR Scanning States
  const [qrValue, setQrValue] = React.useState('');
  const [scanMessage, setScanMessage] = React.useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [loadingScan, setLoadingScan] = React.useState(false);

  const handleScanQR = async (payload: string) => {
    if (!payload.trim()) return;
    setLoadingScan(true);
    setScanMessage(null);
    try {
      const storedUser = localStorage.getItem('user');
      const currentUser = storedUser ? JSON.parse(storedUser) : { name: 'الأمن', role: 'security' };
      
      const res = await api.scanRequestQR(payload, currentUser.name, currentUser.role);
      if (res.success) {
        const actionLabel = res.action === 'checkin' ? (isAr ? 'تسجيل دخول' : 'Check-in') : (isAr ? 'تسجيل خروج ومغادرة' : 'Check-out');
        setScanMessage({
          text: isAr 
            ? `✅ تم ${actionLabel} بنجاح للطلب ${res.request.id} للمركبة ذات اللوحة (${payload.split('|')[1]})` 
            : `✅ Successfully registered ${actionLabel} for request ${res.request.id} (Plate: ${payload.split('|')[1]})`,
          type: 'success'
        });
        setQrValue('');
        // Trigger a refresh of the parent list using onGateAction with a benign call
        await onGateAction(res.request.id, 'gate_in', 0);
      }
    } catch (err: any) {
      setScanMessage({
        text: isAr ? `❌ خطأ في مسح التصريح: ${err.message}` : `❌ QR Verification Error: ${err.message}`,
        type: 'error'
      });
    } finally {
      setLoadingScan(false);
    }
  };

  const todayStr = new Date().toISOString().slice(0, 10);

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
    return list;
  }, [settings.spotGroups]);

  // Compute stats
  // Vehicles inside now: status === 'reserved', check-in recorded, checkout NOT recorded
  const parkedVehicles = React.useMemo(() => {
    const list: { request: VisitorRequest; plate: string; visitor: string; spot: string; gateIndex: number; inTime: number }[] = [];
    requests.forEach(it => {
      if (it.status === 'reserved' && Array.isArray(it.gate)) {
        it.spots.forEach((s, idx) => {
          const g = it.gate?.[idx];
          if (g && g.in && !g.out) {
            list.push({
              request: it,
              plate: it.plates[idx] || '—',
              visitor: it.visitors[idx] || '—',
              spot: s,
              gateIndex: idx,
              inTime: g.in
            });
          }
        });
      }
    });
    return list;
  }, [requests]);

  // Expected arrivals today: status === 'reserved', target date === today, check-in NOT recorded
  const expectedTodayCount = React.useMemo(() => {
    let count = 0;
    requests.forEach(it => {
      if (it.status === 'reserved' && it.date === todayStr && Array.isArray(it.gate)) {
        it.spots.forEach((_, idx) => {
          const g = it.gate?.[idx];
          if (!g || !g.in) {
            count++;
          }
        });
      }
    });
    return count;
  }, [requests, todayStr]);

  const totalSpotsCount = SPOTS.length;
  const oosCount = (settings.oosSpots || []).filter(s => SPOTS.includes(s)).length;
  const activeStallCount = totalSpotsCount - oosCount;
  const freeStallsCount = Math.max(0, activeStallCount - parkedVehicles.length);

  // Search filter
  const searchResults = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];

    return requests.filter(it => {
      if (it.status !== 'reserved' && it.status !== 'endorsed' && it.status !== 'completed') return false;
      const plateMatch = (it.plates || []).some(p => String(p).toLowerCase().includes(q));
      const visitorMatch = (it.visitors || []).some(v => String(v).toLowerCase().includes(q));
      const refMatch = String(it.id).toLowerCase().includes(q);
      return plateMatch || visitorMatch || refMatch;
    });
  }, [requests, searchQuery]);

  const formatTime = (ts: number) => {
    if (!ts) return '—';
    return new Date(ts).toLocaleTimeString(isAr ? 'ar-EG' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
  };

  const expectedList = React.useMemo(() => {
    const list: { request: VisitorRequest; plate: string; visitor: string; spot: string; gateIndex: number }[] = [];
    requests.forEach(it => {
      if (it.status === 'reserved' && it.date === todayStr && Array.isArray(it.gate)) {
        it.spots.forEach((s, idx) => {
          const g = it.gate?.[idx];
          if (!g || !g.in) {
            list.push({
              request: it,
              plate: it.plates[idx] || '—',
              visitor: it.visitors[idx] || '—',
              spot: s,
              gateIndex: idx
            });
          }
        });
      }
    });
    return list;
  }, [requests, todayStr]);

  return (
    <div className="space-y-6" style={{ direction: isAr ? 'rtl' : 'ltr' }}>
      {/* Top statistics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E8E1D3] rounded-[16px] p-4 relative overflow-hidden shadow-sm text-right">
          <div className="absolute top-0 right-0 w-1.5 h-full bg-[#B23A3A]" />
          <div className="text-sm text-[#B23A3A] font-semibold">{t('sec_present', lang)}</div>
          <div className="text-3xl font-bold font-sans text-gray-900 mt-1">{parkedVehicles.length}</div>
          <div className="text-[11.5px] text-gray-400 mt-1">{t('sec_present_m', lang)}</div>
        </div>

        <div className="bg-white border border-[#E8E1D3] rounded-[16px] p-4 relative overflow-hidden shadow-sm text-right">
          <div className="absolute top-0 right-0 w-1.5 h-full bg-[#f59e0b]" />
          <div className="text-sm text-[#b45309] font-semibold">{t('sec_expected', lang)}</div>
          <div className="text-3xl font-bold font-sans text-gray-900 mt-1">{expectedTodayCount}</div>
          <div className="text-[11.5px] text-gray-400 mt-1">{t('sec_expected_m', lang)}</div>
        </div>

        <div className="bg-white border border-[#E8E1D3] rounded-[16px] p-4 relative overflow-hidden shadow-sm text-right">
          <div className="absolute top-0 right-0 w-1.5 h-full bg-[#10b981]" />
          <div className="text-sm text-[#047857] font-semibold">{t('map_free', lang)}</div>
          <div className="text-3xl font-bold font-sans text-gray-900 mt-1">{freeStallsCount}</div>
          <div className="text-[11.5px] text-gray-400 mt-1">{t('map_free_m', lang)}</div>
        </div>

        <div className="bg-white border border-[#E8E1D3] rounded-[16px] p-4 relative overflow-hidden shadow-sm text-right">
          <div className="absolute top-0 right-0 w-1.5 h-full bg-gray-400" />
          <div className="text-sm text-gray-500 font-semibold">{t('map_oos', lang)}</div>
          <div className="text-3xl font-bold font-sans text-gray-900 mt-1">{oosCount}</div>
          <div className="text-[11.5px] text-gray-400 mt-1">{t('map_oos_d', lang)}</div>
        </div>
      </div>

      {/* 2. QR Code Permit Scanner Simulation and Verification */}
      <div className="bg-white border-2 border-[#8A1538]/20 rounded-[18px] p-6 shadow-md text-right relative overflow-hidden">
        <div className="absolute top-0 right-0 left-0 h-1.5 bg-[#8A1538]" />
        
        <div className="flex items-center justify-between border-b border-gray-100 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <span className="dot bg-[#8A1538]" />
            <h3 className="font-sans font-extrabold text-sm text-gray-900">
              📷 {isAr ? 'بوابة التحقق من تصريح الدخول الذكي (QR Code)' : 'Smart QR Permit Gate Verification'}
            </h3>
          </div>
          <span className="bg-[#8A1538]/10 text-[#8A1538] text-[10px] font-bold px-2 py-0.5 rounded font-sans uppercase">
            {isAr ? 'التحقق التلقائي' : 'Auto Check-in'}
          </span>
        </div>

        <p className="text-xs text-gray-500 mb-4 leading-relaxed">
          {isAr 
            ? 'امسح الرمز الشريطي (Barcode) أو الصق كود التصريح الرقمي أدناه للتحقق الفوري وتسجيل الدخول/الخروج في ثوانٍ معدودة.' 
            : 'Scan or paste the digital permit code below to instantly verify and record vehicle entry or departure.'}
        </p>

        {/* Input & Action */}
        <div className="flex flex-col sm:flex-row items-stretch gap-3">
          <input
            type="text"
            value={qrValue}
            onChange={(e) => setQrValue(e.target.value)}
            placeholder={isAr ? 'الصق أو اكتب كود التصريح الذكي (مثال: PR-2026-0004|1234-A|V04|2026-07-18)...' : 'Paste or type QR permit payload...'}
            className="flex-1 bg-gray-50/50 border border-[#E8E1D3] focus:border-[#8A1538] focus:ring-1 focus:ring-[#8A1538] rounded-xl px-4 py-2.5 font-mono text-xs text-center tracking-wide outline-none transition"
          />
          <button
            onClick={() => handleScanQR(qrValue)}
            disabled={loadingScan || !qrValue.trim()}
            className="bg-[#8A1538] hover:bg-[#5E0E26] disabled:bg-gray-200 text-white font-bold px-6 py-2.5 rounded-xl transition cursor-pointer flex items-center justify-center gap-2 text-sm"
          >
            {loadingScan ? '...' : (isAr ? 'التحقق ومسح التصريح' : 'Verify & Scan')}
          </button>
        </div>

        {/* Scan Message */}
        {scanMessage && (
          <div className={`mt-4 p-3 rounded-xl border text-xs font-bold text-center ${scanMessage.type === 'success' ? 'bg-emerald-50 border-emerald-100 text-emerald-800' : 'bg-rose-50 border-rose-100 text-rose-800'}`}>
            {scanMessage.text}
          </div>
        )}

        {/* Simulators */}
        <div className="mt-5 border-t border-gray-100 pt-4">
          <span className="text-[11px] text-[#B8945A] font-bold block mb-2.5 uppercase tracking-wider">
            ⚡ {isAr ? 'محاكي المسح السريع للتصاريح النشطة لليوم (للمراجعة والتقييم):' : 'Quick Active Permits Simulator:'}
          </span>
          <div className="flex flex-wrap gap-2">
            {requests.filter(r => r.status === 'reserved').length > 0 ? (
              requests.filter(r => r.status === 'reserved').flatMap(r => {
                return (r.plates || []).map((plate, idx) => {
                  if (!plate || plate === '—') return null;
                  const spot = r.spots[idx] || r.spots[0] || 'V01';
                  const isCheckedIn = r.gate?.[idx]?.in && !r.gate?.[idx]?.out;
                  const isCheckedOut = r.gate?.[idx]?.out;
                  const payload = `${r.id}|${plate}|${spot}|${r.date}`;
                  
                  return (
                    <button
                      key={`${r.id}-${idx}`}
                      onClick={() => {
                        setQrValue(payload);
                        handleScanQR(payload);
                      }}
                      className={`text-xs font-bold py-1.5 px-3 rounded-xl border transition cursor-pointer flex items-center gap-1.5 ${
                        isCheckedOut 
                          ? 'bg-gray-100 border-gray-200 text-gray-400 line-through' 
                          : isCheckedIn 
                            ? 'bg-rose-50 border-rose-100 text-rose-700 hover:bg-rose-100' 
                            : 'bg-emerald-50 border-emerald-100 text-emerald-700 hover:bg-emerald-100'
                      }`}
                    >
                      <span>🚗 {plate}</span>
                      <span className="bg-white px-1.5 py-0.5 rounded text-[10px] font-sans border border-gray-100">
                        {spot}
                      </span>
                      <span className="text-[10px] opacity-75">
                        {isCheckedOut ? (isAr ? 'غادر' : 'Left') : isCheckedIn ? (isAr ? 'خروج 🚪' : 'Exit 🚪') : (isAr ? 'دخول 🔑' : 'Entry 🔑')}
                      </span>
                    </button>
                  );
                });
              }).filter(Boolean)
            ) : (
              <span className="text-xs text-gray-400 bg-gray-50/50 px-3 py-1.5 rounded-xl border border-dashed border-gray-200">
                {isAr ? 'لا توجد تصاريح محجوزة ومخصصة حالياً للمحاكاة' : 'No active reserved permits currently available to simulate.'}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Main Search Plate Input */}
      <div className="bg-white border border-[#E8E1D3] rounded-[18px] p-6 shadow-sm">
        <div className="section-title"><span className="dot" />🔍 {t('sec_search', lang)}</div>
        <div className="flex flex-col sm:flex-row items-stretch gap-3 mt-3">
          <input 
            type="text" 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('sec_ph', lang)}
            className="flex-1 bg-white border border-[#E8E1D3] rounded-xl px-4 py-2.5 font-bold font-sans text-center text-lg tracking-wider" 
          />
          {searchQuery && (
            <button 
              onClick={() => setSearchQuery('')}
              className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold px-4 py-2.5 rounded-xl transition duration-150 cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>

        {/* Filter results list */}
        {searchQuery && (
          <div className="mt-4 space-y-4">
            {searchResults.length > 0 ? (
              searchResults.map(it => {
                return (
                  <div key={it.id} className="bg-gray-50/50 border border-gray-100 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                      <span 
                        onClick={() => onSelectRequest(it.id)}
                        className="font-bold text-[#8A1538] hover:underline cursor-pointer font-sans"
                      >
                        {it.id}
                      </span>
                      <span className="text-xs font-semibold text-gray-500">
                        {it.entity} · {it.date} · {it.from}–{it.to}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {it.spots.map((spot, idx) => {
                        const gate = it.gate?.[idx];
                        const checkedIn = gate && gate.in;
                        const checkedOut = gate && gate.out;

                        return (
                          <div key={idx} className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 rounded-lg border border-gray-100">
                            <div className="flex items-center gap-3">
                              <span className="w-5 h-5 bg-[#8A1538] text-white rounded-full flex items-center justify-center font-bold text-xs">
                                {idx + 1}
                              </span>
                              <span className="inline-block bg-white border border-gray-200 rounded px-2 py-0.5 font-bold font-sans text-sm tracking-wider">
                                {it.plates[idx]}
                              </span>
                              <b className="text-[#8A1538]">{spot}</b>
                              <span className="text-xs text-gray-500">({it.visitors[idx] || it.visitors[0]})</span>
                            </div>

                            <div className="flex items-center gap-2 justify-end">
                              {checkedOut ? (
                                <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                                  {t('sec_left', lang)} · {formatTime(gate.out!)}
                                </span>
                              ) : checkedIn ? (
                                <>
                                  <span className="text-xs text-emerald-700 bg-emerald-50 font-bold px-2 py-1 rounded">
                                    {t('sec_in', lang)} · {formatTime(gate.in!)}
                                  </span>
                                  <button
                                    onClick={() => onGateAction(it.id, 'gate_out', idx)}
                                    className="bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold py-1 px-3 rounded cursor-pointer"
                                  >
                                    🚙 {t('sec_checkout', lang)}
                                  </button>
                                </>
                              ) : it.status === 'reserved' ? (
                                <button
                                  onClick={() => onGateAction(it.id, 'gate_in', idx)}
                                  className="bg-[#10b981] hover:bg-[#059669] text-white text-xs font-bold py-1 px-3 rounded cursor-pointer"
                                >
                                  ✅ {t('sec_checkin', lang)}
                                </button>
                              ) : (
                                <span className="text-xs text-gray-400 bg-gray-100 px-2.5 py-1 rounded-full font-bold">
                                  {t('st_' + it.status, lang)}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="bg-rose-50 border border-rose-100 text-rose-800 rounded-xl p-4 text-sm text-center font-bold">
                ⚠️ {t('plate_nf', lang)}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Tabs Board for Present / Expected */}
      <div className="bg-white border border-[#E8E1D3] rounded-[18px] overflow-hidden shadow-sm">
        <div className="flex bg-gray-50/75 border-b border-gray-100">
          <button 
            onClick={() => setActiveTab('present')}
            className={`flex-1 text-center py-3.5 font-sans font-bold text-sm border-b-2 transition-all cursor-pointer ${activeTab === 'present' ? 'border-[#8A1538] text-[#8A1538] bg-white' : 'border-transparent text-gray-400 hover:text-gray-600'}`}
          >
            🚗 {t('sec_present', lang)} ({parkedVehicles.length})
          </button>
          <button 
            onClick={() => setActiveTab('expected')}
            className={`flex-1 text-center py-3.5 font-sans font-bold text-sm border-b-2 transition-all cursor-pointer ${activeTab === 'expected' ? 'border-[#8A1538] text-[#8A1538] bg-white' : 'border-transparent text-gray-400 hover:text-gray-600'}`}
          >
            ⏳ {t('sec_expected', lang)} ({expectedList.length})
          </button>
        </div>

        <div className="p-4">
          {activeTab === 'present' ? (
            parkedVehicles.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-sm whitespace-nowrap">
                  <thead className="bg-gray-50/50 text-gray-400 text-xs font-semibold">
                    <tr>
                      <th className="p-3 pr-4">{t('p_visitor', lang)}</th>
                      <th className="p-3">{t('p_plate', lang)}</th>
                      <th className="p-3">{t('p_spot', lang)}</th>
                      <th className="p-3">{t('sec_arrived', lang)}</th>
                      <th className="p-3 pl-4"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-gray-700">
                    {parkedVehicles.map((c, i) => (
                      <tr key={i} className="hover:bg-gray-50/40">
                        <td className="p-3 pr-4">
                          <div className="font-bold text-gray-900">{c.visitor}</div>
                          <div className="text-xs text-gray-400">{c.request.entity} · {c.request.id}</div>
                        </td>
                        <td className="p-3">
                          <span className="inline-block bg-white border border-gray-200 rounded px-2 py-0.5 font-bold font-sans text-xs tracking-wider">
                            {c.plate}
                          </span>
                        </td>
                        <td className="p-3 font-bold text-[#8A1538] font-sans">{c.spot}</td>
                        <td className="p-3">{formatTime(c.inTime)}</td>
                        <td className="p-3 pl-4 text-left">
                          <button
                            onClick={() => onGateAction(c.request.id, 'gate_out', c.gateIndex)}
                            className="bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold py-1.5 px-4 rounded-xl transition cursor-pointer"
                          >
                            🚙 {t('sec_checkout', lang)}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-12 text-center text-gray-400 text-sm">
                {t('sec_none_present', lang)}
              </div>
            )
          ) : (
            expectedList.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-sm whitespace-nowrap">
                  <thead className="bg-gray-50/50 text-gray-400 text-xs font-semibold">
                    <tr>
                      <th className="p-3 pr-4">{t('p_visitor', lang)}</th>
                      <th className="p-3">{t('p_plate', lang)}</th>
                      <th className="p-3">{t('p_spot', lang)}</th>
                      <th className="p-3">{t('hdr_status', lang)}</th>
                      <th className="p-3 pl-4"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-gray-700">
                    {expectedList.map((c, i) => (
                      <tr key={i} className="hover:bg-gray-50/40">
                        <td className="p-3 pr-4">
                          <div className="font-bold text-gray-900">{c.visitor}</div>
                          <div className="text-xs text-gray-400">{c.request.entity} · {c.request.id}</div>
                        </td>
                        <td className="p-3">
                          <span className="inline-block bg-white border border-gray-200 rounded px-2 py-0.5 font-bold font-sans text-xs tracking-wider">
                            {c.plate}
                          </span>
                        </td>
                        <td className="p-3 font-bold text-[#8A1538] font-sans">{c.spot}</td>
                        <td className="p-3">
                          <span className="text-xs text-amber-700 bg-amber-50 font-bold px-2 py-1 rounded">
                            {t('sec_waiting', lang)}
                          </span>
                        </td>
                        <td className="p-3 pl-4 text-left">
                          <button
                            onClick={() => onGateAction(c.request.id, 'gate_in', c.gateIndex)}
                            className="bg-[#10b981] hover:bg-[#059669] text-white text-xs font-bold py-1.5 px-4 rounded-xl transition cursor-pointer"
                          >
                            ✅ {t('sec_checkin', lang)}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-12 text-center text-gray-400 text-sm">
                {t('empty_stage_d', lang)}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
};
