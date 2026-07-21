import React from 'react';
import { VisitorRequest, Settings } from '../types';
import { t } from '../lib/i18n';

interface RequestHistoryProps {
  requests: VisitorRequest[];
  settings: Settings;
  role: string;
  username: string;
  lang: 'ar' | 'en';
  onSelectRequest: (id: string) => void;
  onNavigate: (view: string) => void;
  onBulkAction: (action: 'endorse' | 'reject' | 'delete', ids: string[]) => Promise<void>;
  onExportExcel: (filtered: VisitorRequest[]) => void;
  onExportCSV: (filtered: VisitorRequest[]) => void;
}

export const RequestHistory: React.FC<RequestHistoryProps> = ({
  requests,
  settings,
  role,
  username,
  lang,
  onSelectRequest,
  onNavigate,
  onBulkAction,
  onExportExcel,
  onExportCSV
}) => {
  const isAr = lang === 'ar';
  const canBulk = role === 'admin' || role === 'security';

  const [q, setQ] = React.useState<string>('');
  const [statusFilter, setStatusFilter] = React.useState<string>('all');
  const [showArchived, setShowArchived] = React.useState<boolean>(false);
  const [filterDateFrom, setFilterDateFrom] = React.useState<string>('');
  const [filterDateTo, setFilterDateTo] = React.useState<string>('');

  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());

  // Filter requests list
  const filteredRequests = React.useMemo(() => {
    const query = q.trim().toLowerCase();
    const today = new Date().toISOString().slice(0, 10);

    return requests.filter(r => {
      // Role-based visibility
      if (role === 'host' && r.ownerUsername !== username) return false;
      
      // Archived filter
      if (!showArchived && r.archived) return false;
      if (showArchived && !r.archived) return false;

      // Status filter
      if (statusFilter === 'pending') {
        if (r.status !== 'submitted' && r.status !== 'endorsed') return false;
      } else if (statusFilter !== 'all' && r.status !== statusFilter) {
        return false;
      }

      // Date Filters
      if (filterDateFrom && r.date < filterDateFrom) return false;
      if (filterDateTo && r.date > filterDateTo) return false;

      // Query Search Match
      if (!query) return true;

      const refMatch = r.id.toLowerCase().includes(query);
      const entityMatch = r.entity.toLowerCase().includes(query);
      const purposeMatch = r.purpose.toLowerCase().includes(query);
      const hostMatch = r.host.name.toLowerCase().includes(query);
      const visitorMatch = r.visitors.some(v => v.toLowerCase().includes(query));
      const plateMatch = r.plates.some(p => p.toLowerCase().includes(query));
      const spotMatch = r.spots.some(s => s.toLowerCase().includes(query));

      return refMatch || entityMatch || purposeMatch || hostMatch || visitorMatch || plateMatch || spotMatch;
    });
  }, [requests, q, statusFilter, showArchived, filterDateFrom, filterDateTo, role]);

  const toggleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(filteredRequests.map(r => r.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const toggleSelectId = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedIds(next);
  };

  const handleBulkActionTrigger = async (action: 'endorse' | 'reject' | 'delete') => {
    if (selectedIds.size === 0) return;
    const confirmed = window.confirm(
      isAr 
        ? `هل أنت متأكد من تنفيذ هذا الإجراء الجماعي على ${selectedIds.size} طلبات؟` 
        : `Are you sure you want to apply this action to ${selectedIds.size} requests?`
    );
    if (confirmed) {
      await onBulkAction(action, Array.from(selectedIds));
      setSelectedIds(new Set());
    }
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '—';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  };

  return (
    <div className="space-y-4 text-right" style={{ direction: isAr ? 'rtl' : 'ltr' }}>
      
      {/* Bulk actions bar */}
      {selectedIds.size > 0 && (
        <div className="bg-[#8A1538] text-white rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-md">
          <div className="text-sm font-bold">
            {selectedIds.size} {t('bulk_selected', lang)}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {role === 'admin' && (
              <>
                <button 
                  onClick={() => handleBulkActionTrigger('endorse')}
                  className="bg-white/20 hover:bg-white/30 text-white border border-white/40 font-bold py-1.5 px-4 rounded-xl text-xs transition cursor-pointer"
                >
                  ✅ {t('bulk_endorse', lang)}
                </button>
                <button 
                  onClick={() => handleBulkActionTrigger('reject')}
                  className="bg-white/20 hover:bg-white/30 text-white border border-white/40 font-bold py-1.5 px-4 rounded-xl text-xs transition cursor-pointer"
                >
                  ✕ {t('bulk_reject', lang)}
                </button>
              </>
            )}
            {canBulk && (
              <button 
                onClick={() => handleBulkActionTrigger('delete')}
                className="bg-rose-600 hover:bg-rose-700 text-white font-bold py-1.5 px-4 rounded-xl text-xs transition cursor-pointer"
              >
                🗑️ {t('bulk_delete', lang)}
              </button>
            )}
            <button 
              onClick={() => setSelectedIds(new Set())}
              className="text-xs text-white/70 hover:text-white ml-2 underline cursor-pointer"
            >
              {t('bulk_deselect', lang)}
            </button>
          </div>
        </div>
      )}

      {/* Filters and Actions Toolbar */}
      <div className="bg-white border border-[#E8E1D3] rounded-[18px] p-5 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row items-stretch gap-4">
          <div className="flex-1 relative">
            <span className="absolute inset-y-0 right-3.5 flex items-center text-gray-400">🔍</span>
            <input 
              type="text" 
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('search_ph', lang)}
              className="w-full bg-white border border-gray-200 rounded-xl pr-10 pl-4 py-2.5 text-sm" 
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-medium cursor-pointer"
            >
              <option value="all">{t('all_status', lang)}</option>
              <option value="pending">{t('f_pending', lang)}</option>
              <option value="submitted">{t('st_submitted', lang)}</option>
              <option value="endorsed">{t('st_endorsed', lang)}</option>
              <option value="reserved">{t('st_reserved', lang)}</option>
              <option value="rejected">{t('st_rejected', lang)}</option>
            </select>

            <label className="flex items-center gap-2 text-xs text-gray-500 cursor-pointer">
              <input 
                type="checkbox" 
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
                className="rounded text-[#8A1538]" 
              />
              <span>{isAr ? 'المؤرشف' : 'Archived'}</span>
            </label>

            <button 
              onClick={() => onExportCSV(filteredRequests)}
              className="bg-white hover:bg-gray-50 text-gray-700 font-bold border border-gray-200 py-2.5 px-4 rounded-xl text-xs transition cursor-pointer"
            >
              {t('export_csv', lang)}
            </button>
            <button 
              onClick={() => onExportExcel(filteredRequests)}
              className="bg-white hover:bg-gray-50 text-gray-700 font-bold border border-gray-200 py-2.5 px-4 rounded-xl text-xs transition cursor-pointer"
            >
              {t('export_excel', lang)}
            </button>
          </div>
        </div>

        {/* Date Ranges Filters Row */}
        <div className="flex flex-wrap items-center gap-3 border-t border-gray-100 pt-4 text-xs">
          <span className="text-gray-400 font-semibold">{t('date_from', lang)}</span>
          <input 
            type="date" 
            value={filterDateFrom}
            onChange={(e) => setFilterDateFrom(e.target.value)}
            className="bg-white border border-gray-200 rounded-lg px-2.5 py-1 text-xs font-sans" 
          />
          <span className="text-gray-400 font-semibold">{t('date_to', lang)}</span>
          <input 
            type="date" 
            value={filterDateTo}
            onChange={(e) => setFilterDateTo(e.target.value)}
            className="bg-white border border-gray-200 rounded-lg px-2.5 py-1 text-xs font-sans" 
          />
          {(filterDateFrom || filterDateTo) && (
            <button 
              onClick={() => { setFilterDateFrom(''); setFilterDateTo(''); }}
              className="text-rose-600 font-semibold hover:underline cursor-pointer"
            >
              ✕ {t('date_range_clear', lang)}
            </button>
          )}
        </div>
      </div>

      {/* Main requests table */}
      <div className="bg-white border border-[#E8E1D3] rounded-[18px] overflow-hidden shadow-sm">
        {filteredRequests.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm whitespace-nowrap">
              <thead className="bg-gray-50/75 text-gray-400 text-xs font-semibold">
                <tr>
                  {canBulk && (
                    <th className="p-3 pr-4 w-10 text-center">
                      <input 
                        type="checkbox" 
                        checked={filteredRequests.every(r => selectedIds.has(r.id))}
                        onChange={(e) => toggleSelectAll(e.target.checked)}
                        className="rounded text-[#8A1538] w-4 h-4 cursor-pointer" 
                      />
                    </th>
                  )}
                  <th className="p-3">{t('hdr_ref', lang)}</th>
                  <th className="p-3">{t('hdr_visitor_entity', lang)}</th>
                  <th className="p-3">{t('hdr_date', lang)}</th>
                  <th className="p-3">{t('hdr_plates', lang)}</th>
                  <th className="p-3">{t('hdr_spot', lang)}</th>
                  <th className="p-3 pl-4 text-center">{t('hdr_status', lang)}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-gray-700">
                {filteredRequests.map(r => {
                  const isChecked = selectedIds.has(r.id);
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
                      className={`hover:bg-gray-50/60 transition-colors cursor-pointer ${r.archived ? 'opacity-65 bg-gray-50/10' : ''}`}
                    >
                      {canBulk && (
                        <td className="p-3 pr-4 w-10 text-center" onClick={(e) => e.stopPropagation()}>
                          <input 
                            type="checkbox" 
                            checked={isChecked}
                            onChange={() => toggleSelectId(r.id)}
                            className="rounded text-[#8A1538] w-4 h-4 cursor-pointer" 
                          />
                        </td>
                      )}
                      <td className="p-3">
                        <span className="font-bold text-[#8A1538] font-sans block">{r.id}</span>
                        <span className="text-[10px] text-gray-400 block font-sans">
                          {new Date(r.createdAt).toLocaleString(isAr ? 'ar-EG' : 'en-GB', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="font-bold text-gray-900">{r.visitors[0] || '—'} {r.visitors.length > 1 && <span className="text-xs text-gray-400">+{r.visitors.length - 1}</span>}</div>
                        <div className="text-xs text-gray-400">{r.entity}</div>
                      </td>
                      <td className="p-3">
                        <div className="font-bold text-gray-800">{formatDate(r.date)}</div>
                        <div className="text-xs text-gray-400 font-sans flex items-center gap-0.5" dir="ltr">
                          <span>{r.from}</span>
                          <span>-</span>
                          <span>{r.to}</span>
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1">
                          {r.plates.map((plate, i) => (
                            <span key={i} className="inline-block bg-white border border-gray-100 rounded px-1.5 py-0.5 text-xs font-sans tracking-wide">
                              {plate}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="p-3 font-sans font-bold text-[#8A1538]">
                        {r.spots && r.spots.length > 0 ? r.spots.join('، ') : '—'}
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
            <span className="text-5xl block mb-2">📁</span>
            <p className="font-bold text-gray-800 text-base">{t('empty_res', lang)}</p>
            <p className="text-xs text-gray-400 mt-1">{t('empty_res_d', lang)}</p>
          </div>
        )}
      </div>
    </div>
  );
};
