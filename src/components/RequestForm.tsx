import React from 'react';
import { VisitorRequest, Settings } from '../types';
import { t } from '../lib/i18n';

interface RequestFormProps {
  settings: Settings;
  profile?: any;
  lang: 'ar' | 'en';
  onSubmit: (requestData: any) => Promise<void>;
  onNavigate: (view: string) => void;
  spotGroups: { prefix: string; from: number; to: number }[];
  initialData?: any;
}

const CATEGORIES = [
  { id: 'vip', ar: 'كبار الشخصيات (VIP)', en: 'VIP' },
  { id: 'senior', ar: 'الإدارة العليا', en: 'Senior Management' },
  { id: 'gov', ar: 'مسؤول حكومي', en: 'Government Official' },
  { id: 'disabled', ar: 'ذوو الإعاقة', en: 'People of Determination' },
  { id: 'employee', ar: 'موظف بالوزارة', en: 'Employee' },
  { id: 'contractor', ar: 'مقاول / خدمات', en: 'Contractor' },
  { id: 'regular', ar: 'زائر عادي', en: 'Regular Visitor' }
];

const REASONS = [
  { k: 'gov', t: 'reasons_g', d: 'reasons_g_d' },
  { k: 'vip', t: 'reasons_vip', d: 'reasons_vip_d' },
  { k: 'special', t: 'reasons_special', d: 'reasons_special_d' },
  { k: 'heavy', t: 'reasons_heavy', d: 'reasons_heavy_d' },
  { k: 'fullday', t: 'reasons_fullday', d: 'reasons_fullday_d' }
];

export const RequestForm: React.FC<RequestFormProps> = ({
  settings,
  profile,
  lang,
  onSubmit,
  onNavigate,
  spotGroups,
  initialData
}) => {
  const isAr = lang === 'ar';
  const rf = settings.reqFields || {};

  // Form Fields State
  const [formData, setFormData] = React.useState({
    name: initialData?.host?.name || profile?.name || '',
    mobile: initialData?.host?.mobile || profile?.profile?.mobile || '',
    dept: initialData?.host?.dept || profile?.profile?.dept || '',
    section: initialData?.host?.section || profile?.profile?.section || '',
    email: initialData?.host?.email || profile?.profile?.email || '',
    entity: initialData?.entity || '',
    date: initialData?.date || '',
    parkloc: initialData?.location || settings.parkLocDef || '',
    purpose: initialData?.purpose || '',
    category: initialData?.category || 'regular',
    meetTime: initialData?.meetTime || '',
    arriveTime: initialData?.arriveTime || '',
    durMin: initialData?.durMin || '',
    from: initialData?.from || '',
    to: initialData?.to || '',
    pledge: initialData ? true : false
  });

  const [visitors, setVisitors] = React.useState<{ visitor: string; plate: string }[]>(() => {
    if (initialData && initialData.visitors && initialData.plates) {
      return initialData.visitors.map((v: string, i: number) => ({
        visitor: v,
        plate: initialData.plates[i] || ''
      }));
    }
    return [{ visitor: '', plate: '' }];
  });

  const [reasons, setReasons] = React.useState<Record<string, boolean>>(() => {
    if (initialData && initialData.reasons) {
      return {
        gov: !!initialData.reasons.gov,
        vip: !!initialData.reasons.vip,
        special: !!initialData.reasons.special,
        heavy: !!initialData.reasons.heavy,
        fullday: !!initialData.reasons.fullday
      };
    }
    return {
      gov: false,
      vip: false,
      special: false,
      heavy: false,
      fullday: false
    };
  });

  const [customFields, setCustomFields] = React.useState<Record<string, any>>({});
  const [errors, setErrors] = React.useState<Record<string, boolean>>({});
  const [smartResult, setSmartResult] = React.useState<string>('');

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));

    // Reset error indicator on change
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: false }));
    }
  };

  const handleCheckboxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, checked } = e.target;
    setFormData(prev => ({ ...prev, [name]: checked }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: false }));
    }
  };

  const handleReasonChange = (k: string) => {
    setReasons(prev => ({ ...prev, [k]: !prev[k] }));
  };

  const handleCustomFieldChange = (cfId: string, val: any) => {
    setCustomFields(prev => ({ ...prev, [cfId]: val }));
  };

  // Add guest vehicle row
  const addVisitorRow = () => {
    setVisitors(prev => [...prev, { visitor: '', plate: '' }]);
  };

  const removeVisitorRow = (idx: number) => {
    if (visitors.length > 1) {
      setVisitors(prev => prev.filter((_, i) => i !== idx));
    }
  };

  const updateVisitorRow = (idx: number, field: 'visitor' | 'plate', value: string) => {
    setVisitors(prev => prev.map((v, i) => (i === idx ? { ...v, [field]: value } : v)));
  };

  // Smart duration windows logic
  const handleSmartWindow = (arrival: string, meet: string, durationStr: string) => {
    if (!arrival || !durationStr) {
      setSmartResult('');
      return;
    }

    const duration = parseInt(durationStr, 10);
    const parseTime = (hm: string) => {
      const parts = hm.split(':');
      return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
    };

    const formatMin = (m: number) => {
      const minutes = ((Math.round(m) % 1440) + 1440) % 1440;
      const hr = Math.floor(minutes / 60);
      const min = minutes % 60;
      return `${String(hr).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
    };

    const buffer = 15; // 15 mins safety buffer before expected arrival
    const startM = parseTime(arrival) - buffer;
    const endM = (meet ? parseTime(meet) : parseTime(arrival)) + duration;

    const fromVal = formatMin(startM);
    const toVal = formatMin(endM);

    setFormData(prev => ({ ...prev, from: fromVal, to: toVal }));
    setSmartResult(t('sm_result', lang).replace('{f}', fromVal).replace('{t}', toVal));
  };

  React.useEffect(() => {
    handleSmartWindow(formData.arriveTime, formData.meetTime, formData.durMin);
  }, [formData.arriveTime, formData.meetTime, formData.durMin]);

  // Form Submit Action
  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, boolean> = {};

    // Standard fields validations
    if (!formData.name.trim()) newErrors.name = true;
    if (!formData.date.trim()) newErrors.date = true;
    if (!formData.from.trim()) newErrors.from = true;
    if (!formData.to.trim()) newErrors.to = true;

    if (rf.mobile && !formData.mobile.trim()) newErrors.mobile = true;
    if (rf.dept && !formData.dept.trim()) newErrors.dept = true;
    if (rf.section && !formData.section.trim()) newErrors.section = true;
    if (rf.email && !formData.email.trim()) newErrors.email = true;
    if (rf.entity && !formData.entity.trim()) newErrors.entity = true;
    if (rf.purpose && !formData.purpose.trim()) newErrors.purpose = true;

    if (settings.parkLocEnabled !== false && settings.parkLocReq && !formData.parkloc.trim()) {
      newErrors.parkloc = true;
    }

    // Ensure at least one visitor
    const validGuests = visitors.filter(v => v.visitor.trim() || v.plate.trim());
    if (!validGuests.length) {
      newErrors.visitors = true;
    } else if (rf.plate && validGuests.some(g => !g.plate.trim())) {
      newErrors.plates = true;
    }

    // Custom fields validation
    (settings.customFields || []).forEach(cf => {
      const val = customFields[cf.id];
      if (cf.required && (val === undefined || val === '' || val === false)) {
        newErrors[`cf_${cf.id}`] = true;
      }
    });

    if (!formData.pledge) {
      newErrors.pledge = true;
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      alert(isAr ? 'يرجى استكمال الحقول المطلوبة' : 'Please complete the required fields');
      return;
    }

    // Submits request
    const payload = {
      host: {
        name: formData.name,
        mobile: formData.mobile,
        dept: formData.dept,
        section: formData.section,
        email: formData.email
      },
      visitors: validGuests.map(g => g.visitor.trim() || '—'),
      entity: formData.entity,
      location: formData.parkloc,
      category: formData.category,
      custom: customFields,
      purpose: formData.purpose,
      date: formData.date,
      from: formData.from,
      to: formData.to,
      plates: validGuests.map(g => g.plate.trim() || '—'),
      reasons,
      pledge: true
    };

    try {
      await onSubmit(payload);
    } catch (e: any) {
      alert(e.message || 'Submission failed');
    }
  };

  const presetLocations = React.useMemo(() => {
    return String(settings.parkLocOpts || '')
      .split(/[،,]/)
      .map(s => s.trim())
      .filter(Boolean);
  }, [settings.parkLocOpts]);

  return (
    <div className="bg-white border border-[#E8E1D3] rounded-[18px] p-6 shadow-sm" style={{ direction: isAr ? 'rtl' : 'ltr' }}>
      <form onSubmit={handleFormSubmit} className="space-y-6">
        
        {/* Host official info */}
        <div>
          <div className="section-title"><span className="dot" />{t('sec_host', lang)}</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            <div className={`flex flex-col gap-1.5 ${errors.name ? 'text-red-600' : ''}`}>
              <label className="text-sm font-semibold text-gray-700">{t('f_name', lang)}<span className="text-red-500 mr-1">*</span></label>
              <input 
                name="name" 
                value={formData.name} 
                onChange={handleInputChange} 
                className={`bg-white border rounded-xl px-3.5 py-2 text-sm ${errors.name ? 'border-red-500 focus:ring-red-200' : 'border-gray-200 focus:border-[#B8945A] focus:ring-[#E7DABB]'}`} 
              />
            </div>

            <div className={`flex flex-col gap-1.5 ${errors.mobile ? 'text-red-600' : ''}`}>
              <label className="text-sm font-semibold text-gray-700">{t('f_mobile', lang)}{rf.mobile && <span className="text-red-500 mr-1">*</span>}</label>
              <input 
                name="mobile" 
                value={formData.mobile} 
                onChange={handleInputChange} 
                className={`bg-white border rounded-xl px-3.5 py-2 text-sm ${errors.mobile ? 'border-red-500 focus:ring-red-200' : 'border-gray-200 focus:border-[#B8945A] focus:ring-[#E7DABB]'}`} 
              />
            </div>

            <div className={`flex flex-col gap-1.5 ${errors.dept ? 'text-red-600' : ''}`}>
              <label className="text-sm font-semibold text-gray-700">{t('f_dept', lang)}{rf.dept && <span className="text-red-500 mr-1">*</span>}</label>
              <input 
                name="dept" 
                value={formData.dept} 
                onChange={handleInputChange} 
                className={`bg-white border rounded-xl px-3.5 py-2 text-sm ${errors.dept ? 'border-red-500 focus:ring-red-200' : 'border-gray-200 focus:border-[#B8945A] focus:ring-[#E7DABB]'}`} 
              />
            </div>

            <div className={`flex flex-col gap-1.5 ${errors.section ? 'text-red-600' : ''}`}>
              <label className="text-sm font-semibold text-gray-700">{t('f_section', lang)}{rf.section && <span className="text-red-500 mr-1">*</span>}</label>
              <input 
                name="section" 
                value={formData.section} 
                onChange={handleInputChange} 
                className={`bg-white border rounded-xl px-3.5 py-2 text-sm ${errors.section ? 'border-red-500 focus:ring-red-200' : 'border-gray-200 focus:border-[#B8945A] focus:ring-[#E7DABB]'}`} 
              />
            </div>

            <div className={`flex flex-col gap-1.5 md:col-span-2 ${errors.email ? 'text-red-600' : ''}`}>
              <label className="text-sm font-semibold text-gray-700">{t('f_email', lang)}{rf.email && <span className="text-red-500 mr-1">*</span>}</label>
              <input 
                name="email" 
                type="email" 
                value={formData.email} 
                onChange={handleInputChange} 
                placeholder="example@mol.gov.qa"
                className={`bg-white border rounded-xl px-3.5 py-2 text-sm ${errors.email ? 'border-red-500 focus:ring-red-200' : 'border-gray-200 focus:border-[#B8945A] focus:ring-[#E7DABB]'}`} 
              />
            </div>
          </div>

          {/* Custom Fields in Host section */}
          {(settings.customFields || []).filter(c => c.target === 'host').map(cf => (
            <div key={cf.id} className="mt-4">
              <label className="text-sm font-semibold text-gray-700 block mb-1.5">
                {cf.label}{cf.required && <span className="text-red-500 mr-1">*</span>}
              </label>
              {cf.type === 'select' ? (
                <select
                  value={customFields[cf.id] || ''}
                  onChange={(e) => handleCustomFieldChange(cf.id, e.target.value)}
                  className={`w-full bg-white border border-gray-200 rounded-xl px-3.5 py-2 text-sm ${errors[`cf_${cf.id}`] ? 'border-red-500' : ''}`}
                >
                  <option value="">—</option>
                  {cf.options.map((o, idx) => (
                    <option key={idx} value={o}>{o}</option>
                  ))}
                </select>
              ) : cf.type === 'checkbox' ? (
                <label className="flex items-center gap-2 cursor-pointer mt-2">
                  <input 
                    type="checkbox" 
                    checked={!!customFields[cf.id]}
                    onChange={(e) => handleCustomFieldChange(cf.id, e.target.checked)}
                    className="rounded text-[#8A1538] focus:ring-[#E7DABB]" 
                  />
                  <span className="text-xs text-gray-600">{cf.label}</span>
                </label>
              ) : (
                <input
                  type={cf.type === 'number' ? 'number' : 'text'}
                  value={customFields[cf.id] || ''}
                  onChange={(e) => handleCustomFieldChange(cf.id, e.target.value)}
                  className={`w-full bg-white border border-gray-200 rounded-xl px-3.5 py-2 text-sm ${errors[`cf_${cf.id}`] ? 'border-red-500' : ''}`}
                />
              )}
            </div>
          ))}
        </div>

        {/* Visitor & details info */}
        <div>
          <div className="section-title"><span className="dot" />{t('sec_visitor', lang)}</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            <div className={`flex flex-col gap-1.5 ${errors.entity ? 'text-red-600' : ''}`}>
              <label className="text-sm font-semibold text-gray-700">{t('f_entity', lang)}{rf.entity && <span className="text-red-500 mr-1">*</span>}</label>
              <input 
                name="entity" 
                value={formData.entity} 
                onChange={handleInputChange} 
                className={`bg-white border rounded-xl px-3.5 py-2 text-sm ${errors.entity ? 'border-red-500 focus:ring-red-200' : 'border-gray-200 focus:border-[#B8945A] focus:ring-[#E7DABB]'}`} 
              />
            </div>

            <div className={`flex flex-col gap-1.5 ${errors.date ? 'text-red-600' : ''}`}>
              <label className="text-sm font-semibold text-gray-700">{t('f_date', lang)}<span className="text-red-500 mr-1">*</span></label>
              <input 
                name="date" 
                type="date"
                value={formData.date} 
                onChange={handleInputChange} 
                className={`bg-white border rounded-xl px-3.5 py-2 text-sm font-sans ${errors.date ? 'border-red-500 focus:ring-red-200' : 'border-gray-200 focus:border-[#B8945A] focus:ring-[#E7DABB]'}`} 
              />
            </div>

            {/* Parking Location Display */}
            {settings.parkLocEnabled !== false && (
              <div className={`flex flex-col gap-1.5 md:col-span-2 ${errors.parkloc ? 'text-red-600' : ''}`}>
                <label className="text-sm font-semibold text-gray-700">
                  📍 {settings.parkLocLbl || t('f_parkloc', lang)}{settings.parkLocReq && <span className="text-red-500 mr-1">*</span>}
                </label>
                {presetLocations.length > 0 ? (
                  <select
                    name="parkloc"
                    value={formData.parkloc}
                    onChange={handleInputChange}
                    className={`bg-white border rounded-xl px-3.5 py-2 text-sm ${errors.parkloc ? 'border-red-500 focus:ring-red-200' : 'border-gray-200 focus:border-[#B8945A] focus:ring-[#E7DABB]'}`}
                  >
                    {!settings.parkLocReq && <option value="">—</option>}
                    {presetLocations.map((p, idx) => (
                      <option key={idx} value={p}>{p}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    name="parkloc"
                    value={formData.parkloc}
                    onChange={handleInputChange}
                    placeholder={isAr ? 'مثال: مواقف الزوار — البوابة الرئيسية' : 'e.g. Visitor parking — Main gate'}
                    className={`bg-white border rounded-xl px-3.5 py-2 text-sm ${errors.parkloc ? 'border-red-500 focus:ring-red-200' : 'border-gray-200 focus:border-[#B8945A] focus:ring-[#E7DABB]'}`}
                  />
                )}
              </div>
            )}
          </div>

          <div className={`flex flex-col gap-1.5 mt-4 ${errors.purpose ? 'text-red-600' : ''}`}>
            <label className="text-sm font-semibold text-gray-700">{t('f_purpose', lang)}{rf.purpose && <span className="text-red-500 mr-1">*</span>}</label>
            <textarea 
              name="purpose" 
              value={formData.purpose} 
              onChange={handleInputChange} 
              rows={3}
              className={`bg-white border rounded-xl px-3.5 py-2 text-sm ${errors.purpose ? 'border-red-500 focus:ring-red-200' : 'border-gray-200 focus:border-[#B8945A] focus:ring-[#E7DABB]'}`} 
            />
          </div>

          {/* Visitor Category */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-gray-700">{t('f_category', lang)}</label>
              <select
                name="category"
                value={formData.category}
                onChange={handleInputChange}
                className="bg-white border border-gray-200 rounded-xl px-3.5 py-2 text-sm"
              >
                {CATEGORIES.map(c => (
                  <option key={c.id} value={c.id}>{isAr ? c.ar : c.en}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Custom Fields in Visit section */}
          {(settings.customFields || []).filter(c => c.target === 'visit').map(cf => (
            <div key={cf.id} className="mt-4">
              <label className="text-sm font-semibold text-gray-700 block mb-1.5">
                {cf.label}{cf.required && <span className="text-red-500 mr-1">*</span>}
              </label>
              {cf.type === 'select' ? (
                <select
                  value={customFields[cf.id] || ''}
                  onChange={(e) => handleCustomFieldChange(cf.id, e.target.value)}
                  className={`w-full bg-white border border-gray-200 rounded-xl px-3.5 py-2 text-sm ${errors[`cf_${cf.id}`] ? 'border-red-500' : ''}`}
                >
                  <option value="">—</option>
                  {cf.options.map((o, idx) => (
                    <option key={idx} value={o}>{o}</option>
                  ))}
                </select>
              ) : cf.type === 'checkbox' ? (
                <label className="flex items-center gap-2 cursor-pointer mt-2">
                  <input 
                    type="checkbox" 
                    checked={!!customFields[cf.id]}
                    onChange={(e) => handleCustomFieldChange(cf.id, e.target.checked)}
                    className="rounded text-[#8A1538] focus:ring-[#E7DABB]" 
                  />
                  <span className="text-xs text-gray-600">{cf.label}</span>
                </label>
              ) : (
                <input
                  type={cf.type === 'number' ? 'number' : cf.type === 'date' ? 'date' : cf.type === 'time' ? 'time' : 'text'}
                  value={customFields[cf.id] || ''}
                  onChange={(e) => handleCustomFieldChange(cf.id, e.target.value)}
                  className={`w-full bg-white border border-gray-200 rounded-xl px-3.5 py-2 text-sm font-sans ${errors[`cf_${cf.id}`] ? 'border-red-500' : ''}`}
                />
              )}
            </div>
          ))}
        </div>

        {/* Smart scheduler buffer */}
        <div className="bg-[#f0f7ff] border border-[#cfe3fb] rounded-2xl p-5 space-y-4">
          <div className="font-bold text-sm text-[#2c5a8a] flex items-center gap-1.5">
            <span>⏱️</span> {t('smart_title', lang)}
          </div>
          <p className="text-xs text-gray-500 leading-relaxed">
            {t('smart_hint', lang)}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-gray-600">{t('sm_meet', lang)}</label>
              <input 
                name="meetTime" 
                type="time" 
                value={formData.meetTime} 
                onChange={handleInputChange} 
                className="bg-white border border-gray-200 rounded-lg px-2.5 py-1 text-sm font-sans" 
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-gray-600">{t('sm_arrive', lang)}</label>
              <input 
                name="arriveTime" 
                type="time" 
                value={formData.arriveTime} 
                onChange={handleInputChange} 
                className="bg-white border border-gray-200 rounded-lg px-2.5 py-1 text-sm font-sans" 
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-gray-600">{t('sm_dur', lang)}</label>
              <select 
                name="durMin" 
                value={formData.durMin} 
                onChange={handleInputChange} 
                className="bg-white border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-sans"
              >
                <option value="">—</option>
                <option value="30">30 {t('sm_min', lang)}</option>
                <option value="60">1 {t('sm_hr', lang)}</option>
                <option value="120">2 {t('sm_hr', lang)}</option>
                <option value="180">3 {t('sm_hr', lang)}</option>
                <option value="240">4 {t('sm_hr', lang)}</option>
                <option value="480">8 {t('sm_hr', lang)}</option>
              </select>
            </div>
          </div>

          {smartResult && (
            <div className="text-xs font-bold text-emerald-700 text-center bg-white border border-emerald-200 rounded-xl py-2 px-3 shadow-inner">
              {smartResult}
            </div>
          )}
        </div>

        {/* Regular Reservation Window */}
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-semibold text-gray-700">{t('f_from', lang)}<span className="text-red-500 mr-1">*</span></label>
            <input 
              name="from" 
              type="time" 
              value={formData.from} 
              onChange={handleInputChange} 
              className={`bg-white border rounded-xl px-3.5 py-2 text-sm font-sans ${errors.from ? 'border-red-500 focus:ring-red-200' : 'border-gray-200 focus:border-[#B8945A]'}`} 
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-semibold text-gray-700">{t('f_to', lang)}<span className="text-red-500 mr-1">*</span></label>
            <input 
              name="to" 
              type="time" 
              value={formData.to} 
              onChange={handleInputChange} 
              className={`bg-white border rounded-xl px-3.5 py-2 text-sm font-sans ${errors.to ? 'border-red-500 focus:ring-red-200' : 'border-gray-200 focus:border-[#B8945A]'}`} 
            />
          </div>
        </div>

        {/* Visitors and Vehicles Grid */}
        <div className="space-y-3">
          <div className="section-title"><span className="dot" />{t('sec_vv', lang)}</div>
          <div className="hidden sm:grid grid-cols-2 gap-4 pb-1 text-xs font-bold text-gray-400">
            <span>{t('vv_name', lang)}</span>
            <span>{t('vv_plate', lang)}{rf.plate && <span className="text-red-500 mr-1">*</span>}</span>
          </div>

          <div className="space-y-2.5">
            {visitors.map((item, idx) => (
              <div key={idx} className="flex gap-2 items-center">
                <input 
                  value={item.visitor} 
                  onChange={(e) => updateVisitorRow(idx, 'visitor', e.target.value)}
                  placeholder={t('vv_name', lang)}
                  className="flex-1 bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm" 
                />
                <input 
                  value={item.plate} 
                  onChange={(e) => updateVisitorRow(idx, 'plate', e.target.value)}
                  placeholder={t('vv_plate', lang)}
                  className={`w-32 bg-white border rounded-xl px-3 py-2 text-sm font-sans text-center tracking-widest ${errors.plates && !item.plate.trim() ? 'border-red-500' : 'border-gray-200'}`} 
                />
                {visitors.length > 1 && (
                  <button 
                    type="button" 
                    onClick={() => removeVisitorRow(idx)}
                    className="w-10 h-10 border border-gray-200 bg-white hover:bg-rose-50 text-rose-600 rounded-xl flex items-center justify-center font-bold transition duration-150 cursor-pointer"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>

          {errors.visitors && (
            <div className="text-xs text-red-500 font-bold mt-1">⚠️ {t('vv_err', lang)}</div>
          )}

          <button 
            type="button" 
            onClick={addVisitorRow}
            className="w-full text-center border border-dashed border-[#B8945A] hover:bg-[#F6F3EC] text-[#8A1538] font-bold py-2 rounded-xl text-sm transition cursor-pointer"
          >
            {t('add_vv', lang)}
          </button>
        </div>

        {/* Reasons */}
        <div className="space-y-3">
          <div className="section-title"><span className="dot" />{t('sec_reason', lang)}</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {REASONS.map(r => (
              <label 
                key={r.k} 
                onClick={() => handleReasonChange(r.k)}
                className={`flex gap-3 items-start border rounded-2xl p-4 bg-white cursor-pointer transition-all duration-150 ${reasons[r.k] ? 'border-[#8A1538] bg-[#F6F3EC]/50 shadow-inner' : 'border-gray-100 hover:border-[#B8945A]'}`}
              >
                <input 
                  type="checkbox" 
                  checked={reasons[r.k]} 
                  onChange={() => {}} // handled by click
                  className="rounded text-[#8A1538] focus:ring-[#E7DABB] mt-1" 
                />
                <div className="text-right">
                  <div className="font-bold text-sm text-gray-800">{t(r.t, lang)}</div>
                  <div className="text-xs text-gray-400 mt-0.5">{t(r.d, lang)}</div>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Pledge */}
        <div className="space-y-3">
          <div className="section-title"><span className="dot" />{t('sec_pledge', lang)}</div>
          <label className={`flex gap-3 items-start bg-[#FaF0DA] border border-[#E7DABB] rounded-2xl p-4 cursor-pointer transition-all ${errors.pledge ? 'ring-2 ring-red-300' : ''}`}>
            <input 
              type="checkbox" 
              name="pledge" 
              checked={formData.pledge} 
              onChange={handleCheckboxChange} 
              className="rounded text-[#8A1538] focus:ring-[#E7DABB] mt-1" 
            />
            <div className="text-right">
              <div className="font-bold text-sm text-gray-900">{t('pledge_t', lang)}</div>
              <div className="text-xs text-[#7a5a13] mt-0.5 leading-relaxed">{t('pledge_d', lang)}</div>
            </div>
          </label>
        </div>

        {/* Submit Actions */}
        <div className="flex flex-col sm:flex-row items-stretch gap-3 pt-4 border-t border-gray-100">
          <button 
            type="submit" 
            className="flex-1 bg-[#8A1538] hover:bg-[#5E0E26] text-white font-bold py-3 px-6 rounded-xl transition shadow-md flex items-center justify-center gap-2 cursor-pointer"
          >
            {t('submit_btn', lang)}
          </button>
          <button 
            type="button" 
            onClick={() => onNavigate('dashboard')}
            className="bg-white hover:bg-gray-50 border border-gray-200 text-gray-700 font-bold py-3 px-6 rounded-xl transition cursor-pointer"
          >
            {t('cancel', lang)}
          </button>
        </div>
      </form>
    </div>
  );
};
