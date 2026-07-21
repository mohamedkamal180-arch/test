import React from 'react';
import { VisitorRequest, Settings } from '../types';
import { t } from '../lib/i18n';

interface ApprovalsProps {
  requests: VisitorRequest[];
  settings: Settings;
  role: string;
  username: string;
  lang: 'ar' | 'en';
  onSelectRequest: (id: string) => void;
}

export const Approvals: React.FC<ApprovalsProps> = ({
  requests,
  settings,
  role,
  username,
  lang,
  onSelectRequest
}) => {
  const isAr = lang === 'ar';

  // Filters requests that require action:
  // - Stage 1 (Awaiting Endorsement): status === 'submitted'
  // - Stage 2 (Awaiting Spot Allocation): status === 'endorsed'

  const stage1Requests = React.useMemo(() => {
    return requests.filter(r => r.status === 'submitted');
  }, [requests]);

  const stage2Requests = React.useMemo(() => {
    return requests.filter(r => r.status === 'endorsed');
  }, [requests]);

  const mineInReview = React.useMemo(() => {
    return requests.filter(r => r.ownerUsername === username && (r.status === 'submitted' || r.status === 'endorsed'));
  }, [requests, username]);

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '—';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  };

  return (
    <div className="space-y-6 text-right" style={{ direction: isAr ? 'rtl' : 'ltr' }}>
      
      {/* Host Employee view on approvals */}
      {role === 'host' ? (
        <div className="bg-white border border-[#E8E1D3] rounded-[18px] p-6 shadow-sm">
          <h3 className="font-sans font-bold text-base text-gray-900 mb-4 flex items-center gap-2">
            <span>🧭</span> {t('appr_mine', lang)}
          </h3>

          {mineInReview.length > 0 ? (
            <div className="space-y-3">
              {mineInReview.map(r => (
                <div 
                  key={r.id} 
                  onClick={() => onSelectRequest(r.id)}
                  className="bg-gray-50/50 border border-gray-100 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 cursor-pointer hover:shadow-sm transition"
                >
                  <div>
                    <div className="flex items-center gap-2 font-bold">
                      <span className="text-[#8A1538] font-sans">{r.id}</span>
                      <span className="bg-gray-100 text-gray-600 text-[10px] font-bold px-2 py-0.5 rounded-full">
                        {t('cat_' + r.category, lang)}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-gray-800 mt-1">{r.visitors.join('، ')}</div>
                    <div className="text-xs text-gray-400 mt-0.5 flex items-center gap-1 flex-wrap">
                      <span>{r.entity}</span>
                      <span>·</span>
                      <span>{formatDate(r.date)}</span>
                      <span>·</span>
                      <span className="font-sans flex items-center gap-0.5" dir="ltr">
                        <span>{r.from}</span>
                        <span>-</span>
                        <span>{r.to}</span>
                      </span>
                    </div>
                  </div>
                  <div>
                    <span className={`inline-block text-xs px-2.5 py-1 rounded-full font-bold ${r.status === 'endorsed' ? 'bg-yellow-50 text-yellow-700' : 'bg-blue-50 text-blue-700'}`}>
                      {t('st_' + r.status, lang)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-gray-400 text-xs">
              {t('empty_stage_d', lang)}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Stage 1 Approvals (Admin) */}
          {(role === 'admin' || role === 'security') && (
            <div className="bg-white border border-[#E8E1D3] rounded-[18px] p-6 shadow-sm">
              <h3 className="font-sans font-bold text-base text-gray-900 border-b border-gray-100 pb-3 mb-4 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span>🏛️</span> {t('appr_pending_admin', lang)} ({stage1Requests.length})
                </span>
                <span className="text-xs text-gray-400 font-semibold">{settings.approvalActor}</span>
              </h3>

              {stage1Requests.length > 0 ? (
                <div className="space-y-3">
                  {stage1Requests.map(r => (
                    <div 
                      key={r.id}
                      onClick={() => onSelectRequest(r.id)}
                      className="bg-white hover:bg-gray-50 border border-gray-100 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 cursor-pointer hover:shadow-md transition-shadow"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 font-bold">
                          <span className="text-[#8A1538] font-sans">{r.id}</span>
                          <span className="bg-yellow-50 text-yellow-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
                            {t('cat_' + r.category, lang)}
                          </span>
                        </div>
                        <div className="text-sm font-bold text-gray-800">{r.visitors.join('، ')} · {r.entity}</div>
                        <div className="text-xs text-gray-400">
                          {formatDate(r.date)} · <span className="font-sans inline-flex items-center gap-0.5" dir="ltr"><span>{r.from}</span><span>-</span><span>{r.to}</span></span> · {r.plates.length} {t('sec_cars', lang)}
                        </div>
                        <div className="text-xs text-gray-500 font-semibold mt-1">
                          🏛️ {r.host.name} ({r.host.dept})
                        </div>
                      </div>

                      <div>
                        <button 
                          className="w-full sm:w-auto bg-[#8A1538] hover:bg-[#5E0E26] text-white text-xs font-bold py-2 px-4 rounded-xl transition duration-150 cursor-pointer"
                        >
                          {t('act_endorse', lang)}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center text-gray-400 text-xs">
                  {t('empty_stage_d', lang)}
                </div>
              )}
            </div>
          )}

          {/* Stage 2 Approvals (Security / Admin) */}
          {(role === 'security' || role === 'admin') && (
            <div className="bg-white border border-[#E8E1D3] rounded-[18px] p-6 shadow-sm">
              <h3 className="font-sans font-bold text-base text-gray-900 border-b border-gray-100 pb-3 mb-4 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span>🅿️</span> {t('appr_pending_sec', lang)} ({stage2Requests.length})
                </span>
                <span className="text-xs text-gray-400 font-semibold">{settings.reservationActor}</span>
              </h3>

              {stage2Requests.length > 0 ? (
                <div className="space-y-3">
                  {stage2Requests.map(r => (
                    <div 
                      key={r.id}
                      onClick={() => onSelectRequest(r.id)}
                      className="bg-white hover:bg-gray-50 border border-gray-100 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 cursor-pointer hover:shadow-md transition-shadow"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 font-bold">
                          <span className="text-[#8A1538] font-sans">{r.id}</span>
                          <span className="bg-amber-50 text-amber-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
                            {t('cat_' + r.category, lang)}
                          </span>
                        </div>
                        <div className="text-sm font-bold text-gray-800">{r.visitors.join('، ')} · {r.entity}</div>
                        <div className="text-xs text-gray-400">
                          {formatDate(r.date)} · <span className="font-sans inline-flex items-center gap-0.5" dir="ltr"><span>{r.from}</span><span>-</span><span>{r.to}</span></span> · {r.plates.length} {t('sec_cars', lang)}
                        </div>
                        <div className="text-xs text-emerald-800 font-semibold mt-1">
                          👤 {r.host.name} ({r.host.dept}) · {isAr ? `معتمد بواسطة: ${r.endorser}` : `Approved by: ${r.endorser}`}
                        </div>
                      </div>

                      <div>
                        <button 
                          className="w-full sm:w-auto bg-[#10b981] hover:bg-[#059669] text-white text-xs font-bold py-2 px-4 rounded-xl transition duration-150 cursor-pointer"
                        >
                          {t('act_reserve', lang)}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center text-gray-400 text-xs">
                  {t('empty_stage_d', lang)}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
