import React from 'react';
import { VisitorRequest, Settings } from '../types';
import { t } from '../lib/i18n';
import { QRCodeSVG } from 'qrcode.react';

interface PermitCardProps {
  request: VisitorRequest;
  settings: Settings;
  pairingIndex?: number; // if undefined, renders the first vehicle
  lang: 'ar' | 'en';
}

export const PermitCard: React.FC<PermitCardProps> = ({ request, settings, pairingIndex = 0, lang }) => {
  const isAr = lang === 'ar';
  const isVip = request.reasons && request.reasons.vip;
  const badge = isVip ? 'VIP' : 'PASS';

  const visitorName = request.visitors[pairingIndex] || request.visitors[0] || '—';
  const plateNumber = request.plates[pairingIndex] || request.plates[0] || '—';
  const spotNumber = request.spots[pairingIndex] || request.spots[0] || request.spot || '—';

  const permitToken = (request.qrPermits && request.qrPermits[pairingIndex])
    ? request.qrPermits[pairingIndex]
    : request.id;
  
  const baseUrl = window.location.origin;
  const qrPayload = `${baseUrl}/verify?token=${encodeURIComponent(permitToken)}`;

  // Priority of location details in Qatar MoL permit card
  const locationDetails = request.location || settings.parkLocDef || '';

  // Icon SVG Definitions
  const ICONS = {
    person: (
      <svg className="w-5 h-5 stroke-[#B8945A] fill-none" viewBox="0 0 24 24" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
      </svg>
    ),
    car: (
      <svg className="w-5 h-5 stroke-[#B8945A] fill-none" viewBox="0 0 24 24" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 13l2-5a2 2 0 0 1 2-1.4h10A2 2 0 0 1 19 8l2 5" />
        <path d="M3 13h18v5H3z" />
        <circle cx="7" cy="18.5" r="1.6" />
        <circle cx="17" cy="18.5" r="1.6" />
      </svg>
    ),
    pin: (
      <svg className="w-5 h-5 stroke-[#B8945A] fill-none" viewBox="0 0 24 24" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 21s7-6.4 7-11a7 7 0 1 0-14 0c0 4.6 7 11 7 11z" />
        <circle cx="12" cy="10" r="2.5" />
      </svg>
    ),
    cal: (
      <svg className="w-5 h-5 stroke-[#B8945A] fill-none" viewBox="0 0 24 24" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3.5" y="5" width="17" height="16" rx="2.5" />
        <path d="M3.5 9.5h17M8 3v4M16 3v4" />
      </svg>
    ),
    shield: (
      <svg className="w-4 h-4 stroke-[#E9D7AE] fill-none" viewBox="0 0 24 24" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" />
      </svg>
    ),
    idcard: (
      <svg className="w-4 h-4 stroke-[#E9D7AE] fill-none" viewBox="0 0 24 24" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="5" width="18" height="14" rx="2.5" />
        <circle cx="8.5" cy="11" r="2.2" />
        <path d="M13 9.5h5M13 13h4M5.5 16c.6-1.6 2-2.2 3-2.2s2.4.6 3 2.2" />
      </svg>
    )
  };

  const showItem = (key: string) => settings.permitShow[key] !== false;

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '—';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  };

  return (
    <div 
      className="relative w-[720px] bg-white border border-[#e8d9bb] rounded-[22px] overflow-hidden shadow-lg select-none text-left"
      style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='46' height='24'%3E%3Cpath d='M0 12 Q11.5 2 23 12 T46 12' fill='none' stroke='%237A1538' stroke-opacity='0.03' stroke-width='1'/%3E%3C/svg%3E")`,
        direction: 'ltr'
      }}
    >
      {/* Header */}
      <div className="relative flex items-center gap-4 px-6 pt-[17px] pb-[11px] z-10">
        {settings.logo ? (
          <img 
            className="h-[54px] w-auto block object-contain" 
            src={settings.logo} 
            alt="شعار الوزارة" 
          />
        ) : (
          <div className="w-[54px] h-[54px] bg-[#7A1538] rounded-xl flex items-center justify-center font-bold text-white text-lg">MOL</div>
        )}
        <span className="w-[2px] h-[46px] bg-gradient-to-b from-[#d9c79b] to-transparent rounded-[2px]" />
        <div className="flex-1 text-center leading-[1.06]">
          <div className="font-sans font-bold text-[25px] tracking-[1.2px] text-[#7A1538]">
            {isVip ? 'VIP PARKING PERMIT' : 'VISITOR PARKING PERMIT'}
          </div>
          <div className="font-sans font-bold text-[21px] text-[#7A1538] mt-0.5" style={{ direction: 'rtl' }}>
            {isVip ? 'تصريح موقف كبار الزوار' : t('permit_title', lang)}
          </div>
        </div>
        <div className="bg-gradient-to-br from-[#7A1538] to-[#5C0F27] border-2 border-[#C9A567] rounded-xl px-4 py-1.5 font-bold text-[24px] text-white leading-none shadow-md">
          {badge}
        </div>
      </div>

      {/* Decorative Wave Header */}
      <svg className="block w-full h-[34px] -mt-1" viewBox="0 0 720 34" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M0 12 C 210 32, 500 32, 720 7 L720 34 L0 34 Z" fill="#7A1538" />
        <path d="M0 12 C 210 32, 500 32, 720 7 L720 16 C 500 40, 210 40, 0 20 Z" fill="#5C0F27" opacity="0.55" />
        <path d="M0 12 C 210 32, 500 32, 720 7" fill="none" stroke="#C9A567" strokeWidth="2.6" />
        <path d="M0 7 C 210 27, 500 27, 720 2" fill="none" stroke="#E9D7AE" strokeWidth="1" opacity="0.75" />
      </svg>

      {/* Card Body */}
      <div className="grid grid-cols-[186px_1fr_168px] items-stretch">
        {/* Left Sidebar */}
        <aside className="bg-gradient-to-b from-[#7A1538] to-[#5C0F27] text-white p-5 flex flex-col items-center justify-center text-center gap-1 border-r border-[#C9A567] shadow-inner" style={{ direction: 'rtl' }}>
          <div className="w-[52px] h-[52px] rounded-full bg-white/10 border border-[#C9A567]/55 flex items-center justify-center mb-3 shadow-md">
            {ICONS.shield}
          </div>
          <div className="w-full">
            <div className="text-[11px] text-[#E9D7AE] leading-tight">اسم المستفيد</div>
            <div className="text-[10px] text-[#d8c7a4] tracking-wider leading-none">Name</div>
            <div className="font-bold text-[14.5px] text-white mt-1 leading-snug overflow-hidden text-ellipsis whitespace-nowrap">
              {visitorName}
            </div>
          </div>
          <div className="w-[70%] h-[1px] bg-white/20 my-3" />
          <div className="w-full">
            <div className="text-[11px] text-[#E9D7AE] leading-tight">رقم التصريح</div>
            <div className="text-[10px] text-[#d8c7a4] tracking-wider leading-none">Permit No</div>
            <div className="font-bold text-[14.5px] text-white mt-1 leading-snug" style={{ direction: 'ltr' }}>
              {request.id}{request.plates.length > 1 ? ` · ${pairingIndex + 1}/${request.plates.length}` : ''}
            </div>
          </div>
        </aside>

        {/* Central Data Attributes */}
        <main className="p-4 flex flex-col justify-center gap-1 bg-transparent">
          {/* Entity */}
          {showItem('entity') && (
            <div className="grid grid-cols-[38px_110px_12px_1fr] items-center gap-1.5 py-1.5 border-b border-[#f3eee3]">
              <span className="w-8 h-8 rounded-full border border-[#C9A567] flex items-center justify-center">
                {ICONS.person}
              </span>
              <span className="leading-tight text-right pr-1" style={{ direction: 'rtl' }}>
                <span className="text-[12px] text-[#3a342e] font-semibold block">الجهة</span>
                <span className="text-[9.5px] text-[#9a9186] block">Organization</span>
              </span>
              <span className="text-[#C9A567] font-bold text-center text-sm">:</span>
              <span className="leading-tight text-right pr-1 overflow-hidden text-ellipsis" style={{ direction: 'rtl' }}>
                <span className="text-[13.5px] font-bold text-[#2A2622] block">{request.entity}</span>
              </span>
            </div>
          )}

          {/* Vehicle */}
          {showItem('plate') && (
            <div className="grid grid-cols-[38px_110px_12px_1fr] items-center gap-1.5 py-1.5 border-b border-[#f3eee3]">
              <span className="w-8 h-8 rounded-full border border-[#C9A567] flex items-center justify-center">
                {ICONS.car}
              </span>
              <span className="leading-tight text-right pr-1" style={{ direction: 'rtl' }}>
                <span className="text-[12px] text-[#3a342e] font-semibold block">رقم المركبة</span>
                <span className="text-[9.5px] text-[#9a9186] block">Vehicle Plate</span>
              </span>
              <span className="text-[#C9A567] font-bold text-center text-sm">:</span>
              <span className="leading-tight text-right pr-1" style={{ direction: 'rtl' }}>
                <span className="inline-block bg-white border border-[#e8d9bb] rounded-md px-2 py-0.5 font-bold text-sm tracking-wider">{plateNumber}</span>
              </span>
            </div>
          )}

          {/* Stall Reservation */}
          {showItem('spot') && (
            <div className="relative grid grid-cols-[38px_110px_12px_1fr] items-center gap-1.5 py-1.5 rounded-xl border border-transparent">
              <div className="absolute inset-x-[-8px] inset-y-[-2px] bg-[#fbf2f5] border border-[#e7c4d1] rounded-xl -z-10" />
              <span className="w-8 h-8 rounded-full bg-[#8A1538] text-white flex items-center justify-center font-bold text-[15px] leading-none z-10">
                P
              </span>
              <span className="leading-tight text-right pr-1 z-10" style={{ direction: 'rtl' }}>
                <span className="text-[12px] text-[#7A1538] font-bold block">الموقف المخصص</span>
                <span className="text-[9.5px] text-[#7A1538] block">Reserved Stall</span>
              </span>
              <span className="text-[#7A1538] font-bold text-center text-sm z-10">:</span>
              <span className="leading-tight text-right pr-1 z-10" style={{ direction: 'rtl' }}>
                <span className="text-[20px] font-bold text-[#7A1538] block">{spotNumber}</span>
              </span>
            </div>
          )}

          {/* Location */}
          {showItem('location') && locationDetails && (
            <div className="grid grid-cols-[38px_110px_12px_1fr] items-center gap-1.5 py-1.5 border-b border-[#f3eee3]">
              <span className="w-8 h-8 rounded-full border border-[#C9A567] flex items-center justify-center">
                {ICONS.pin}
              </span>
              <span className="leading-tight text-right pr-1" style={{ direction: 'rtl' }}>
                <span className="text-[12px] text-[#3a342e] font-semibold block">الموقع</span>
                <span className="text-[9.5px] text-[#9a9186] block">Location</span>
              </span>
              <span className="text-[#C9A567] font-bold text-center text-sm">:</span>
              <span className="leading-tight text-right pr-1 overflow-hidden text-ellipsis" style={{ direction: 'rtl' }}>
                <span className="text-[13.5px] font-bold text-[#2A2622] block">{locationDetails}</span>
              </span>
            </div>
          )}

          {/* Date */}
          {showItem('date') && (
            <div className="grid grid-cols-[38px_110px_12px_1fr] items-center gap-1.5 py-1.5 border-b border-[#f3eee3]">
              <span className="w-8 h-8 rounded-full border border-[#C9A567] flex items-center justify-center">
                {ICONS.cal}
              </span>
              <span className="leading-tight text-right pr-1" style={{ direction: 'rtl' }}>
                <span className="text-[12px] text-[#3a342e] font-semibold block">تاريخ الزيارة</span>
                <span className="text-[9.5px] text-[#9a9186] block">Valid Date</span>
              </span>
              <span className="text-[#C9A567] font-bold text-center text-sm">:</span>
              <span className="leading-tight text-right pr-1" style={{ direction: 'rtl' }}>
                <span className="text-[13.5px] font-bold text-[#2A2622] flex items-center justify-start gap-1 flex-row-reverse flex-wrap">
                  <span>{formatDate(request.date)}</span>
                  <span className="text-[11.5px] font-normal text-gray-500 flex items-center gap-0.5 font-sans" dir="ltr">
                    <span>(</span>
                    <span>{request.from}</span>
                    <span>-</span>
                    <span>{request.to}</span>
                    <span>)</span>
                  </span>
                </span>
              </span>
            </div>
          )}
        </main>

        {/* Right QR Area */}
        <div className="p-3 flex flex-col items-center justify-center gap-3">
          <div className="flex items-center justify-center bg-white p-2 rounded-xl border border-[#e3d2ad] shadow-sm">
            <QRCodeSVG value={qrPayload} size={106} level="H" />
          </div>
          {showItem('spot') && (
            <div className="w-full bg-gradient-to-br from-[#7A1538] to-[#5C0F27] text-white rounded-[14px] py-1.5 px-2 text-center shadow-md" style={{ direction: 'rtl' }}>
              <div className="text-[11px] text-[#E9D7AE] leading-none">موقف</div>
              <div className="text-[9px] text-[#d8c7a4] tracking-wide leading-none mt-0.5">Stall</div>
              <div className="font-bold text-[24px] text-white mt-1 leading-none tracking-wider">
                {spotNumber}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer Instructions Banner */}
      <div className="bg-gradient-to-r from-[#7A1538] to-[#5C0F27] text-white grid grid-cols-4 gap-2 px-4 py-2 border-t-2 border-[#C9A567]/55 text-right" style={{ direction: 'rtl' }}>
        <div className="flex items-center gap-2">
          <span className="w-[30px] h-[30px] rounded-lg border border-[#E9D7AE]/60 flex items-center justify-center flex-shrink-0">
            {ICONS.car}
          </span>
          <span className="leading-tight">
            <span className="text-[10px] font-bold text-white block">يسمح بالموقف المحدد</span>
            <span className="text-[8px] text-[#E9D7AE] block">Reserved Stall Only</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="w-[30px] h-[30px] rounded-lg border border-[#E9D7AE]/60 flex items-center justify-center flex-shrink-0">
            {ICONS.idcard}
          </span>
          <span className="leading-tight">
            <span className="text-[10px] font-bold text-white block">إبراز التصريح للبوابة</span>
            <span className="text-[8px] text-[#E9D7AE] block">Present to Gate officer</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="w-[30px] h-[30px] rounded-lg border border-[#E9D7AE]/60 flex items-center justify-center flex-shrink-0">
            {ICONS.shield}
          </span>
          <span className="leading-tight">
            <span className="text-[10px] font-bold text-white block">لا يسمح بالنقل للغير</span>
            <span className="text-[8px] text-[#E9D7AE] block">Not Transferable</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="w-[30px] h-[30px] rounded-lg border border-[#E9D7AE]/60 flex items-center justify-center flex-shrink-0">
            {ICONS.cal}
          </span>
          <span className="leading-tight">
            <span className="text-[10px] font-bold text-white block">صالح لليوم المذكور</span>
            <span className="text-[8px] text-[#E9D7AE] block">Valid Specified Day</span>
          </span>
        </div>
      </div>
    </div>
  );
};
