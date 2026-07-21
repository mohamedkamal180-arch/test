import React from 'react';
import { motion } from 'motion/react';
import { Settings, User, AuditLog, CustomField } from '../types';
import { t } from '../lib/i18n';
import { api } from '../lib/api';
import { 
  Settings as SettingsIcon, 
  Trash2, 
  Plus, 
  Download, 
  Upload, 
  UserPlus, 
  FileText, 
  Users, 
  ToggleLeft, 
  ShieldAlert, 
  AlertTriangle,
  RotateCcw,
  Check,
  Search,
  Eye,
  FileDown
} from 'lucide-react';

interface SettingsPanelProps {
  settings: Settings;
  logs: AuditLog[];
  userList: User[];
  lang: 'ar' | 'en';
  onSaveSettings: (partial: Partial<Settings>) => Promise<void>;
  onResetSystem: () => Promise<void>;
  refreshData: () => Promise<void>;
}

type TabType = 'interface' | 'labels' | 'form' | 'spots' | 'notifications' | 'accounts' | 'backup' | 'system';

export function SettingsPanel({
  settings,
  logs,
  userList,
  lang,
  onSaveSettings,
  onResetSystem,
  refreshData
}: SettingsPanelProps) {
  const isAr = lang === 'ar';
  const [activeTab, setActiveTab] = React.useState<TabType>('interface');

  // --- Temporary Editing States for each configuration tab ---
  // Tab 1: Interface
  const [orgName, setOrgName] = React.useState(settings.orgName || '');
  const [orgNameEn, setOrgNameEn] = React.useState(settings.orgNameEn || '');
  const [orgSub, setOrgSub] = React.useState(settings.orgSub || '');
  const [logoBase64, setLogoBase64] = React.useState(settings.logo || '');

  // Tab 2: Labels
  const [approvalTerm, setApprovalTerm] = React.useState(settings.approvalTerm || '');
  const [approvalActor, setApprovalActor] = React.useState(settings.approvalActor || '');
  const [reservationTerm, setReservationTerm] = React.useState(settings.reservationTerm || '');
  const [reservationActor, setReservationActor] = React.useState(settings.reservationActor || '');
  const [roleAdminName, setRoleAdminName] = React.useState(settings.roleAdminName || '');
  const [roleSecurityName, setRoleSecurityName] = React.useState(settings.roleSecurityName || '');
  const [adminPerson, setAdminPerson] = React.useState(settings.adminPerson || '');
  const [securityPerson, setSecurityPerson] = React.useState(settings.securityPerson || '');

  // Tab 3: Form Fields
  const [reqFields, setReqFields] = React.useState<Record<string, boolean>>(settings.reqFields || {});
  const [maxCapacity, setMaxCapacity] = React.useState(settings.reqFields?.maxCapacity || 10);
  const [parkLocEnabled, setParkLocEnabled] = React.useState(settings.parkLocEnabled ?? true);
  const [parkLocReq, setParkLocReq] = React.useState(settings.parkLocReq ?? false);
  const [parkLocLbl, setParkLocLbl] = React.useState(settings.parkLocLbl || '');
  const [parkLocDef, setParkLocDef] = React.useState(settings.parkLocDef || '');
  const [parkLocOpts, setParkLocOpts] = React.useState(settings.parkLocOpts || '');

  // Tab 4: Spots Configuration (SpotGroups is stored directly, but OOS spots are toggled in temporary state)
  const [oosSpots, setOosSpots] = React.useState<string[]>(settings.oosSpots || []);
  
  // Tab 5: Notifications Configuration
  const [notifyEmail, setNotifyEmail] = React.useState(settings.notifyEmail ?? true);
  const [notifySMS, setNotifySMS] = React.useState(settings.notifySMS ?? true);
  const [autoSendPermit, setAutoSendPermit] = React.useState(settings.autoSendPermit ?? true);

  // Tab 8: System settings
  const [encrypt, setEncrypt] = React.useState(settings.encrypt ?? false);
  const [autoRelease, setAutoRelease] = React.useState(settings.autoRelease ?? false);
  const [noShowGrace, setNoShowGrace] = React.useState(settings.noShowGrace ?? 30);

  // Account Tab Specific states
  const [newUsername, setNewUsername] = React.useState('');
  const [newPass, setNewPass] = React.useState('');
  const [newName, setNewName] = React.useState('');
  const [newNameEn, setNewNameEn] = React.useState('');
  const [newRole, setNewRole] = React.useState<'host' | 'admin' | 'security'>('host');
  const [accDept, setAccDept] = React.useState('');
  const [accMobile, setAccMobile] = React.useState('');
  const [accEmail, setAccEmail] = React.useState('');
  const [isAddingAcc, setIsAddingAcc] = React.useState(false);

  // Backup Tab states
  const [backupFile, setBackupFile] = React.useState<File | null>(null);
  const [importStatus, setImportStatus] = React.useState<{ type: 'success' | 'error' | ''; message: string }>({ type: '', message: '' });

  // System Logs Tab Search state
  const [logSearch, setLogSearch] = React.useState('');

  // Sync edits state with settings updates when settings updates from external polling
  React.useEffect(() => {
    setOrgName(settings.orgName || '');
    setOrgNameEn(settings.orgNameEn || '');
    setOrgSub(settings.orgSub || '');
    setLogoBase64(settings.logo || '');
    setApprovalTerm(settings.approvalTerm || '');
    setApprovalActor(settings.approvalActor || '');
    setReservationTerm(settings.reservationTerm || '');
    setReservationActor(settings.reservationActor || '');
    setRoleAdminName(settings.roleAdminName || '');
    setRoleSecurityName(settings.roleSecurityName || '');
    setAdminPerson(settings.adminPerson || '');
    setSecurityPerson(settings.securityPerson || '');
    setReqFields(settings.reqFields || {});
    setMaxCapacity(settings.reqFields?.maxCapacity || 10);
    setParkLocEnabled(settings.parkLocEnabled ?? true);
    setParkLocReq(settings.parkLocReq ?? false);
    setParkLocLbl(settings.parkLocLbl || '');
    setParkLocDef(settings.parkLocDef || '');
    setParkLocOpts(settings.parkLocOpts || '');
    setOosSpots(settings.oosSpots || []);
    setNotifyEmail(settings.notifyEmail ?? true);
    setNotifySMS(settings.notifySMS ?? true);
    setAutoSendPermit(settings.autoSendPermit ?? true);
    setEncrypt(settings.encrypt ?? false);
    setAutoRelease(settings.autoRelease ?? false);
    setNoShowGrace(settings.noShowGrace ?? 30);
  }, [settings]);

  // Compute list of all available spots to select OOS
  const generatedSpotsList = React.useMemo(() => {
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

  // Handle logo file upload conversion
  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 700000) {
        alert(isAr ? 'حجم الشعار كبير جداً، يرجى اختيار شعار أقل من 700 كيلوبايت' : 'Logo file size exceeds 700KB limit.');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogoBase64(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Save Settings Trigger (Aggregates all temporary states and uploads)
  const handleSaveAll = async () => {
    try {
      const mergedReqFields = { ...reqFields, maxCapacity };
      await onSaveSettings({
        orgName,
        orgNameEn,
        orgSub,
        logo: logoBase64,
        approvalTerm,
        approvalActor,
        reservationTerm,
        reservationActor,
        roleAdminName,
        roleSecurityName,
        adminPerson,
        securityPerson,
        reqFields: mergedReqFields,
        parkLocEnabled,
        parkLocReq,
        parkLocLbl,
        parkLocDef,
        parkLocOpts,
        oosSpots,
        notifyEmail,
        notifySMS,
        autoSendPermit,
        encrypt,
        autoRelease,
        noShowGrace: Number(noShowGrace)
      });
      alert(isAr ? 'تم حفظ كافة الإعدادات وتحديث قواعد بيانات النظام الإداري بنجاح' : 'All settings and database updates saved successfully.');
    } catch (e: any) {
      alert(isAr ? `فشل تحديث الإعدادات: ${e.message}` : `Failed to save: ${e.message}`);
    }
  };

  // Create User Account helper
  const handleAddUserAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsername || !newPass || !newName) {
      alert(isAr ? 'الرجاء ملء الحقول الإلزامية لتأسيس الحساب' : 'Please fill all required fields.');
      return;
    }
    try {
      const userPayload: User = {
        username: newUsername.toLowerCase().trim(),
        pass: newPass,
        role: newRole,
        name: newName,
        name_en: newNameEn || newName,
        profile: {
          name: newName,
          dept: accDept || 'غير محدد',
          section: 'موظف',
          mobile: accMobile || '—',
          email: accEmail || '—'
        }
      };
      await api.addAccount(userPayload, 'Admin');
      setNewUsername('');
      setNewPass('');
      setNewName('');
      setNewNameEn('');
      setAccDept('');
      setAccMobile('');
      setAccEmail('');
      setIsAddingAcc(false);
      await refreshData();
      alert(isAr ? 'تم إنشاء وتأسيس حساب المستخدم الجديد بنجاح' : 'New user account created successfully.');
    } catch (e: any) {
      alert(e.message || 'Failed to create user account');
    }
  };

  // Delete User Account
  const handleDeleteUserAccount = async (username: string) => {
    if (!window.confirm(isAr ? `هل أنت متأكد من حذف الحساب @${username} نهائياً؟` : `Are you sure you want to purge @${username}?`)) {
      return;
    }
    try {
      await api.deleteAccount(username, 'Admin');
      await refreshData();
      alert(isAr ? 'تم حذف حساب المستخدم وتطهير بيانات صلاحياته بنجاح' : 'User account purged successfully.');
    } catch (e: any) {
      alert(e.message || 'Failed to purge account');
    }
  };

  // Export JSON Database Backup
  const handleExportBackup = async () => {
    try {
      const backup = await api.exportBackup();
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `visitor_parking_backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (e: any) {
      alert(isAr ? `فشل تصدير النسخة الاحتياطية: ${e.message}` : `Failed to export: ${e.message}`);
    }
  };

  // Import JSON Database Backup
  const handleImportBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!backupFile) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const rawData = event.target?.result as string;
        const backupData = JSON.parse(rawData);
        
        await api.importBackup(backupData);
        setImportStatus({
          type: 'success',
          message: isAr 
            ? 'تمت استعادة وتطبيق ملف النسخة الاحتياطية وتحديث النظام الإداري بنجاح!' 
            : 'Database successfully restored from backup file.'
        });
        setBackupFile(null);
        await refreshData();
      } catch (err: any) {
        setImportStatus({
          type: 'error',
          message: isAr 
            ? `فشل استيراد النسخة الاحتياطية. صيغة الملف غير صحيحة أو تالفة: ${err.message}` 
            : `Failed to restore backup: ${err.message}`
        });
      }
    };
    reader.readAsText(backupFile);
  };

  // Spot Groups helper functions
  const handleAddSpotGroupLocal = async (prefix: string, from: number, to: number) => {
    const list = [...(settings.spotGroups || []), { prefix, from, to }];
    await onSaveSettings({ spotGroups: list });
    await refreshData();
  };

  const handleRemoveSpotGroupLocal = async (idx: number) => {
    const list = (settings.spotGroups || []).filter((_, i) => i !== idx);
    await onSaveSettings({ spotGroups: list });
    await refreshData();
  };

  // Dynamic fields helper functions
  const handleAddCustomFieldLocal = async (field: any) => {
    const list = [...(settings.customFields || []), field];
    await onSaveSettings({ customFields: list });
    await refreshData();
  };

  const handleRemoveCustomFieldLocal = async (id: string) => {
    const list = (settings.customFields || []).filter(c => c.id !== id);
    await onSaveSettings({ customFields: list });
    await refreshData();
  };

  return (
    <div className="flex flex-col gap-6" id="settings-panel-container">
      {/* 8 TABS NAVIGATION BAR */}
      <div className="bg-white border border-[#E8E1D3] rounded-2xl p-2 shadow-xs overflow-x-auto">
        <nav className="flex items-center gap-1 min-w-[800px] justify-between text-xs font-bold text-gray-500">
          {[
            { id: 'interface', label: t('set_tab_interface', lang) || 'الواجهة', icon: SettingsIcon },
            { id: 'labels', label: t('set_tab_labels', lang) || 'المسميات', icon: FileText },
            { id: 'form', label: t('set_tab_form', lang) || 'النموذج', icon: ToggleLeft },
            { id: 'spots', label: t('set_tab_spots', lang) || 'المواقف', icon: ShieldAlert },
            { id: 'notifications', label: t('set_tab_notif', lang) || 'الإشعارات', icon: Eye },
            { id: 'accounts', label: t('set_tab_accounts', lang) || 'الحسابات والصلاحيات', icon: Users },
            { id: 'backup', label: t('set_tab_backup', lang) || 'النسخ الاحتياطي', icon: FileDown },
            { id: 'system', label: t('set_tab_system', lang) || 'النظام', icon: AlertTriangle }
          ].map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as TabType)}
                className={`flex-1 flex items-center justify-center gap-2 py-3 px-1 rounded-xl transition-all cursor-pointer ${
                  active 
                    ? 'bg-[#8A1538] text-white shadow-md font-extrabold' 
                    : 'hover:bg-gray-50 text-gray-600'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* ACTIVE TAB CONTENT BOX */}
      <div className="bg-white border border-[#E8E1D3] rounded-3xl p-6 md:p-8 shadow-xs text-right">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.15 }}
          className="space-y-6"
        >
          {/* TAB 1: INTERFACE & BRANDING */}
          {activeTab === 'interface' && (
            <div className="space-y-6">
              <div className="border-b border-gray-100 pb-3">
                <h3 className="text-base font-extrabold text-gray-900 flex items-center gap-2 justify-end">
                  <span>{t('set_identity', lang)}</span>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#B8945A]" />
                </h3>
                <p className="text-xs text-gray-400 mt-1">تهيئة مظهر النظام وتسميات الجهة الحاضنة للشعار المطبوع والمستندات</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-gray-700">{t('set_orgName', lang)}</label>
                  <input
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder="مثال: مواقف الزوار — البوابة الرئيسية"
                    className="bg-[#FAF8F5] border border-[#E8E1D3] rounded-xl px-4 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#8A1538]"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-gray-700">اسم النظام بالإنجليزية (App System Name EN)</label>
                  <input
                    value={orgNameEn}
                    onChange={(e) => setOrgNameEn(e.target.value)}
                    placeholder="e.g. Visitor Parking Portal"
                    className="bg-[#FAF8F5] border border-[#E8E1D3] rounded-xl px-4 py-2.5 text-sm font-sans font-semibold focus:outline-none focus:ring-2 focus:ring-[#8A1538] text-left"
                  />
                </div>
                <div className="flex flex-col md:col-span-2 gap-1.5">
                  <label className="text-xs font-bold text-gray-700">{t('set_orgSub', lang)}</label>
                  <input
                    value={orgSub}
                    onChange={(e) => setOrgSub(e.target.value)}
                    placeholder="مثال: وزارة العمل · دولة قطر"
                    className="bg-[#FAF8F5] border border-[#E8E1D3] rounded-xl px-4 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#8A1538]"
                  />
                </div>
              </div>

              {/* Logo Manager */}
              <div className="bg-gray-50/50 rounded-2xl p-6 border border-gray-100 flex flex-col md:flex-row-reverse items-center gap-6 justify-between">
                <div className="flex-1 space-y-2">
                  <h4 className="text-sm font-extrabold text-gray-800">شعار الجهة الرسمية المعتمد</h4>
                  <p className="text-xs text-gray-500 leading-relaxed">
                    يمكنك رفع شعار وزارة أو جهة أخرى ليظهر في واجهة نظام الدخول، سجلات التتبع، والتصاريح الأمنية الرقمية الصادرة (صيغة PNG أو JPG، الموصى به أقل من 700 كيلوبايت)
                  </p>
                  <div className="flex items-center gap-2 pt-2 justify-end">
                    <label className="bg-white hover:bg-gray-50 border border-[#E8E1D3] text-gray-700 font-bold px-4 py-2 rounded-xl text-xs cursor-pointer flex items-center gap-1.5">
                      <Upload className="w-3.5 h-3.5 text-[#B8945A]" />
                      <span>اختيار ملف شعار جديد</span>
                      <input type="file" accept="image/*" onChange={handleLogoChange} className="hidden" />
                    </label>
                    {logoBase64 && (
                      <button
                        onClick={() => setLogoBase64('')}
                        className="bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold px-4 py-2 rounded-xl text-xs cursor-pointer flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>الشعار الافتراضي</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="w-24 h-24 rounded-2xl bg-white border border-gray-100 flex items-center justify-center p-2 shadow-inner">
                  {logoBase64 ? (
                    <img src={logoBase64} alt="Custom Logo" className="max-w-full max-h-full object-contain" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="text-gray-300 flex flex-col items-center gap-1">
                      <SettingsIcon className="w-8 h-8 animate-spin-slow" />
                      <span className="text-[10px] font-bold">وزارة العمل</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: TERMINOLOGY & LABELS */}
          {activeTab === 'labels' && (
            <div className="space-y-6">
              <div className="border-b border-gray-100 pb-3">
                <h3 className="text-base font-extrabold text-gray-900 flex items-center gap-2 justify-end">
                  <span>تعديل مسميات وهيكلية مسار الحجز والاعتماد</span>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#B8945A]" />
                </h3>
                <p className="text-xs text-gray-400 mt-1">تعديل التسميات الوظيفية والمصطلحات القانونية لتطابق هيكل الإدارات المعتمد بالوزارة</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-gray-700">مسمى إجراء الإمضاء الأول (المرحلة الأولى)</label>
                  <input
                    value={approvalTerm}
                    onChange={(e) => setApprovalTerm(e.target.value)}
                    placeholder="مثال: اعتماد / تمرير"
                    className="bg-[#FAF8F5] border border-[#E8E1D3] rounded-xl px-4 py-2.5 text-sm font-semibold"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-gray-700">المسمّى الوظيفي للجهة المعنية بالاعتماد الأول</label>
                  <input
                    value={approvalActor}
                    onChange={(e) => setApprovalActor(e.target.value)}
                    placeholder="مثال: قسم الخدمات الإدارية / المدير المعني"
                    className="bg-[#FAF8F5] border border-[#E8E1D3] rounded-xl px-4 py-2.5 text-sm font-semibold"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-gray-700">مسمى إجراء تخصيص المواقف (المرحلة الثانية)</label>
                  <input
                    value={reservationTerm}
                    onChange={(e) => setReservationTerm(e.target.value)}
                    placeholder="مثال: حجز الموقف / تخصيص كشك"
                    className="bg-[#FAF8F5] border border-[#E8E1D3] rounded-xl px-4 py-2.5 text-sm font-semibold"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-gray-700">المسمّى الوظيفي للجهة المنفّذة للحجز والتخصيص</label>
                  <input
                    value={reservationActor}
                    onChange={(e) => setReservationActor(e.target.value)}
                    placeholder="مثال: شركة الأمن / مكتب الأمن والسلامة"
                    className="bg-[#FAF8F5] border border-[#E8E1D3] rounded-xl px-4 py-2.5 text-sm font-semibold"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-gray-700">مسمى دور مدير النظام الرئيسي</label>
                  <input
                    value={roleAdminName}
                    onChange={(e) => setRoleAdminName(e.target.value)}
                    placeholder="مثال: رئيس قسم الخدمات الإدارية"
                    className="bg-[#FAF8F5] border border-[#E8E1D3] rounded-xl px-4 py-2.5 text-sm font-semibold"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-gray-700">مسمى دور موظف الأمن والسلامة</label>
                  <input
                    value={roleSecurityName}
                    onChange={(e) => setRoleSecurityName(e.target.value)}
                    placeholder="مثال: شركة الأمن (المواقف)"
                    className="bg-[#FAF8F5] border border-[#E8E1D3] rounded-xl px-4 py-2.5 text-sm font-semibold"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-gray-700">اسم الشخص المعتمد للتمرير (يظهر في التصريح)</label>
                  <input
                    value={adminPerson}
                    onChange={(e) => setAdminPerson(e.target.value)}
                    placeholder="مثال: م. عبدالعزيز الدوسري"
                    className="bg-[#FAF8F5] border border-[#E8E1D3] rounded-xl px-4 py-2.5 text-sm font-semibold"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-gray-700">اسم منفّذ الحجز الأمني (يظهر في التصريح)</label>
                  <input
                    value={securityPerson}
                    onChange={(e) => setSecurityPerson(e.target.value)}
                    placeholder="مثال: مشغّل مواقف — شركة الأمن"
                    className="bg-[#FAF8F5] border border-[#E8E1D3] rounded-xl px-4 py-2.5 text-sm font-semibold"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: FORM CONFIG & SCHEMA */}
          {activeTab === 'form' && (
            <div className="space-y-6">
              <div className="border-b border-gray-100 pb-3">
                <h3 className="text-base font-extrabold text-gray-900 flex items-center gap-2 justify-end">
                  <span>إعدادات نموذج الطلب والحقول الديناميكية</span>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#B8945A]" />
                </h3>
                <p className="text-xs text-gray-400 mt-1">تفعيل أو إلغاء حقول الإدخال في نموذج تقديم طلب الموظف وتحديد الحد الأقصى للقدرة الاستيعابية</p>
              </div>

              {/* Requirement checkboxes list */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { key: 'mobile', label: 'رقم جوال المستضيف إلزامياً' },
                  { key: 'dept', label: 'الإدارة التابع لها' },
                  { key: 'section', label: 'قسم الموظف المستضيف' },
                  { key: 'email', label: 'البريد الإلكتروني الرسمي للموظف' },
                  { key: 'entity', label: 'جهة الزائر الخارجية إلزامياً' },
                  { key: 'purpose', label: 'سبب ومبرر الزيارة بالتفصيل' },
                  { key: 'plate', label: 'رقم لوحة السيارة إلزامي' }
                ].map(field => (
                  <label key={field.key} className="flex items-center gap-3 bg-[#FAF8F5] border border-gray-100 rounded-xl p-3 cursor-pointer hover:bg-gray-50 transition">
                    <input
                      type="checkbox"
                      checked={!!reqFields[field.key]}
                      onChange={(e) => setReqFields({ ...reqFields, [field.key]: e.target.checked })}
                      className="w-4.5 h-4.5 text-[#8A1538] border-gray-300 rounded focus:ring-[#8A1538]"
                    />
                    <span className="text-xs font-bold text-gray-700 select-none">{field.label}</span>
                  </label>
                ))}
              </div>

              {/* Capacity and Location Custom fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-gray-700">الحد الأقصى للمركبات / الزوار في المعاملة الواحدة</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={maxCapacity}
                    onChange={(e) => setMaxCapacity(Math.max(1, Number(e.target.value)))}
                    className="bg-[#FAF8F5] border border-[#E8E1D3] rounded-xl px-4 py-2.5 text-sm font-semibold"
                  />
                  <span className="text-[10px] text-gray-400 font-bold">أقصى عدد من الزوار وتصاريح اللوحات التي يمكن للموظف المستضيف تقديمها دفعة واحدة</span>
                </div>

                <div className="bg-[#FAF8F5] border border-gray-100 rounded-2xl p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <input
                      type="checkbox"
                      checked={parkLocEnabled}
                      onChange={(e) => setParkLocEnabled(e.target.checked)}
                      className="w-4.5 h-4.5 text-[#8A1538]"
                    />
                    <span className="text-xs font-extrabold text-gray-800">تفعيل حقل موقع الموقف المخصص في نموذج الطلب</span>
                  </div>
                  {parkLocEnabled && (
                    <div className="space-y-3 pt-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={parkLocReq}
                          onChange={(e) => setParkLocReq(e.target.checked)}
                          className="w-4 h-4 text-[#8A1538]"
                        />
                        <span className="text-[11px] font-semibold text-gray-700">الموقع حقل إلزامي لتقديم المعاملة</span>
                      </div>
                      <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-gray-600">تسمية وتسمية حقل الموقع (مثال: موقع البوابة)</label>
                        <input
                          value={parkLocLbl}
                          onChange={(e) => setParkLocLbl(e.target.value)}
                          placeholder="موقع المقابلة / المبنى"
                          className="bg-white border border-gray-200 rounded-lg px-2.5 py-1 text-xs"
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-gray-600">القيمة الافتراضية</label>
                        <input
                          value={parkLocDef}
                          onChange={(e) => setParkLocDef(e.target.value)}
                          placeholder="مثال: البوابة الرئيسية"
                          className="bg-white border border-gray-200 rounded-lg px-2.5 py-1 text-xs"
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-gray-600">خيارات القائمة المنسدلة المتاحة (افصل بينها بفاصلة)</label>
                        <input
                          value={parkLocOpts}
                          onChange={(e) => setParkLocOpts(e.target.value)}
                          placeholder="الدور الأول, البوابة الغربية, موقف قاعة الاجتماعات"
                          className="bg-white border border-gray-200 rounded-lg px-2.5 py-1 text-xs"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Dynamic custom fields manager inline component */}
              <div className="border-t border-gray-100 pt-6 space-y-4">
                <h4 className="text-sm font-extrabold text-gray-800 flex items-center gap-1.5 justify-end">
                  <span>إدارة الحقول الديناميكية الإضافية المخصصة (Custom Fields)</span>
                  <Plus className="w-4 h-4 text-[#B8945A]" />
                </h4>
                
                {settings.customFields && settings.customFields.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {settings.customFields.map((cf) => (
                      <div key={cf.id} className="flex items-center justify-between bg-gray-50/50 p-3 rounded-xl border border-gray-100">
                        <button
                          onClick={() => handleRemoveCustomFieldLocal(cf.id)}
                          className="text-rose-600 hover:text-rose-700 p-1.5 bg-white hover:bg-rose-50 rounded-lg border border-rose-100 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <div className="text-right">
                          <span className="font-bold text-gray-800 text-xs block">{cf.label} ({cf.type})</span>
                          <span className="text-[9.5px] text-gray-400 block font-semibold">
                            {cf.target === 'host' ? 'قسم المستضيف' : 'تفاصيل الزيارة'} · {cf.required ? 'إلزامي' : 'اختياري'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-gray-400 bg-gray-50/50 p-4 rounded-xl text-center">
                    لا توجد حقول ديناميكية إضافية مهيأة حالياً بنموذج الطلب
                  </div>
                )}

                {/* Add new custom field inline form */}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    const id = 'cf_' + Math.random().toString(36).substring(2, 7);
                    const label = String(f.get('label') || '').trim();
                    const type = String(f.get('type') || 'text');
                    const target = String(f.get('target') || 'visit') as 'host' | 'visit';
                    const required = f.get('required') === 'true';
                    const optionsStr = String(f.get('options') || '');

                    if (label) {
                      const options = optionsStr.split(',').map(o => o.trim()).filter(Boolean);
                      await handleAddCustomFieldLocal({ id, label, type, target, required, options });
                      e.currentTarget.reset();
                    }
                  }}
                  className="flex flex-wrap items-end gap-3 bg-gray-50/30 p-4 rounded-2xl border border-gray-100"
                >
                  <div className="flex-1 min-w-[150px] flex flex-col gap-1 text-right">
                    <label className="text-[10px] font-bold text-gray-600">تسمية الحقل الجديد</label>
                    <input name="label" required placeholder="مثال: رقم بطاقة الموظف" className="bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs text-right" />
                  </div>
                  <div className="flex flex-col gap-1 text-right">
                    <label className="text-[10px] font-bold text-gray-600">نوع البيانات</label>
                    <select name="type" className="bg-white border border-gray-200 rounded-lg px-2 py-1.5 text-xs">
                      <option value="text">نص قصير (Text)</option>
                      <option value="number">أرقام فقط (Number)</option>
                      <option value="select">قائمة منسدلة (Dropdown)</option>
                      <option value="checkbox">مربع خيار (Checkbox)</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-1 text-right">
                    <label className="text-[10px] font-bold text-gray-600">مكان الظهور</label>
                    <select name="target" className="bg-white border border-gray-200 rounded-lg px-2 py-1.5 text-xs">
                      <option value="visit">قسم تفاصيل الزائر</option>
                      <option value="host">قسم المستضيف الداخلي</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-1 text-right">
                    <label className="text-[10px] font-bold text-gray-600">الحالة</label>
                    <select name="required" className="bg-white border border-gray-200 rounded-lg px-2 py-1.5 text-xs">
                      <option value="false">اختياري</option>
                      <option value="true">إلزامي</option>
                    </select>
                  </div>
                  <div className="flex-1 min-w-[180px] flex flex-col gap-1 text-right">
                    <label className="text-[10px] font-bold text-gray-600">خيارات القائمة المنسدلة (افصل بينها بفاصلة)</label>
                    <input name="options" placeholder="خيار 1, خيار 2, خيار 3" className="bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs text-right" />
                  </div>
                  <button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-1.5 px-4 rounded-lg text-xs cursor-pointer flex items-center gap-1">
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة حقل</span>
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* TAB 4: PARKING SPOTS & COCKPIT */}
          {activeTab === 'spots' && (
            <div className="space-y-6">
              <div className="border-b border-gray-100 pb-3">
                <h3 className="text-base font-extrabold text-gray-900 flex items-center gap-2 justify-end">
                  <span>تهيئة وتوزيع مواقف كبار الشخصيات والزوار</span>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#B8945A]" />
                </h3>
                <p className="text-xs text-gray-400 mt-1">إضافة وإزالة مجموعات المواقف المتاحة وتعيين المواقف الخارجة عن الخدمة للصيانة (Out of Service)</p>
              </div>

              {/* Group Distribution manager */}
              <div className="space-y-4">
                <h4 className="text-sm font-extrabold text-gray-800 flex items-center gap-1.5 justify-end">
                  <span>توزيع مجموعات المواقف الحالية</span>
                </h4>
                {settings.spotGroups && settings.spotGroups.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {settings.spotGroups.map((g, idx) => (
                      <div key={idx} className="flex items-center justify-between bg-[#FAF8F5] p-3 rounded-xl border border-gray-100">
                        <button
                          onClick={() => handleRemoveSpotGroupLocal(idx)}
                          className="text-rose-600 hover:text-rose-700 p-1.5 bg-white rounded-lg border border-rose-100 cursor-pointer shadow-3xs"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <span className="font-extrabold text-gray-800 text-xs font-sans">
                          {isAr ? 'المجموعة:' : 'Group:'} <b className="text-[#8A1538] font-sans">{g.prefix}</b> ({g.from} – {g.to})
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-gray-400 bg-gray-50/50 p-4 rounded-xl text-center">
                    لا توجد مجموعات مخصصة. يتم استخدام التهيئة الافتراضية V01 - V14
                  </div>
                )}

                {/* Add dynamic spot group inline form */}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    const prefix = String(f.get('prefix') || '').trim().toUpperCase();
                    const from = parseInt(String(f.get('from') || '1'), 10);
                    const to = parseInt(String(f.get('to') || '14'), 10);
                    if (prefix && from && to && to >= from) {
                      await handleAddSpotGroupLocal(prefix, from, to);
                      e.currentTarget.reset();
                    }
                  }}
                  className="flex flex-wrap items-end gap-3 bg-gray-50/30 p-4 rounded-2xl border border-gray-100"
                >
                  <div className="flex-1 min-w-[120px] flex flex-col gap-1 text-right">
                    <label className="text-[10px] font-bold text-gray-600">البادئة المرجعية (Prefix)</label>
                    <input name="prefix" maxLength={5} required placeholder="مثال: V" className="bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs text-center font-sans font-bold uppercase" />
                  </div>
                  <div className="flex flex-col gap-1 text-right">
                    <label className="text-[10px] font-bold text-gray-600">من رقم موقف</label>
                    <input name="from" type="number" required placeholder="1" className="bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs text-center font-sans w-20" />
                  </div>
                  <div className="flex flex-col gap-1 text-right">
                    <label className="text-[10px] font-bold text-gray-600">إلى رقم موقف</label>
                    <input name="to" type="number" required placeholder="14" className="bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs text-center font-sans w-20" />
                  </div>
                  <button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-1.5 px-4 rounded-lg text-xs cursor-pointer flex items-center gap-1">
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة مجموعة</span>
                  </button>
                </form>
              </div>

              {/* OUT OF SERVICE CHECKBOX GRID */}
              <div className="border-t border-gray-100 pt-6 space-y-4">
                <h4 className="text-sm font-extrabold text-gray-800 flex items-center gap-1.5 justify-end">
                  <span>تعيين المواقف الخارجة عن الخدمة مؤقتاً (Out of Service)</span>
                </h4>
                <p className="text-xs text-gray-400">حدد المواقف المتأثرة بأعمال الصيانة أو الإشغال الخاص لكي يمنع النظام الأمن من حجزها للزوار تلقائياً</p>
                
                <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 gap-2">
                  {generatedSpotsList.map((spot) => {
                    const isOOS = oosSpots.includes(spot);
                    return (
                      <button
                        key={spot}
                        type="button"
                        onClick={() => {
                          const next = [...oosSpots];
                          const idx = next.indexOf(spot);
                          if (idx !== -1) {
                            next.splice(idx, 1);
                          } else {
                            next.push(spot);
                          }
                          setOosSpots(next);
                        }}
                        className={`py-2 px-3 rounded-xl border text-xs font-bold font-sans transition cursor-pointer text-center ${
                          isOOS 
                            ? 'bg-rose-50 border-rose-300 text-rose-700 shadow-3xs' 
                            : 'bg-white border-gray-200 hover:border-gray-300 text-gray-700'
                        }`}
                      >
                        <span className="block">{spot}</span>
                        <span className={`text-[8.5px] block font-sans mt-0.5 ${isOOS ? 'text-rose-500 font-extrabold' : 'text-gray-400'}`}>
                          {isOOS ? 'OOS صيانة' : 'متاح'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: ALERTS & NOTIFICATIONS */}
          {activeTab === 'notifications' && (
            <div className="space-y-6">
              <div className="border-b border-gray-100 pb-3">
                <h3 className="text-base font-extrabold text-gray-900 flex items-center gap-2 justify-end">
                  <span>تفعيل وإيقاف قنوات الإشعارات والتنبيهات</span>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#B8945A]" />
                </h3>
                <p className="text-xs text-gray-400 mt-1">تحديد قنوات التنبيه الرسمية لإعلام الموظفين والزوار بتغيرات حالات الحجوزات وإصدار التصاريح</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <label className="flex items-center justify-between bg-[#FAF8F5] border border-gray-100 rounded-2xl p-4 cursor-pointer hover:bg-gray-50 transition">
                  <input
                    type="checkbox"
                    checked={notifyEmail}
                    onChange={(e) => setNotifyEmail(e.target.checked)}
                    className="w-5 h-5 text-[#8A1538] border-gray-300 rounded focus:ring-[#8A1538]"
                  />
                  <div className="text-right">
                    <span className="text-xs font-extrabold text-gray-800 block">إشعارات البريد الإلكتروني (E-mail)</span>
                    <span className="text-[10px] text-gray-400 mt-0.5 block">إرسال تفاصيل التصريح عبر البريد الرسمي للموظف</span>
                  </div>
                </label>

                <label className="flex items-center justify-between bg-[#FAF8F5] border border-gray-100 rounded-2xl p-4 cursor-pointer hover:bg-gray-50 transition">
                  <input
                    type="checkbox"
                    checked={notifySMS}
                    onChange={(e) => setNotifySMS(e.target.checked)}
                    className="w-5 h-5 text-[#8A1538] border-gray-300 rounded focus:ring-[#8A1538]"
                  />
                  <div className="text-right">
                    <span className="text-xs font-extrabold text-gray-800 block">رسائل الجوال النصية القصير (SMS)</span>
                    <span className="text-[10px] text-gray-400 mt-0.5 block">إرسال رابط التصريح ورقم الموقف إلى جوال الزائر فور الحجز</span>
                  </div>
                </label>

                <label className="flex items-center justify-between bg-[#FAF8F5] border border-gray-100 rounded-2xl p-4 cursor-pointer hover:bg-gray-50 transition">
                  <input
                    type="checkbox"
                    checked={autoSendPermit}
                    onChange={(e) => setAutoSendPermit(e.target.checked)}
                    className="w-5 h-5 text-[#8A1538] border-gray-300 rounded focus:ring-[#8A1538]"
                  />
                  <div className="text-right">
                    <span className="text-xs font-extrabold text-gray-800 block">إرسال فوري وتلقائي للتصريح</span>
                    <span className="text-[10px] text-gray-400 mt-0.5 block">إرسال التصريح الرقمي تلقائياً عند موافقة الأمن</span>
                  </div>
                </label>
              </div>
            </div>
          )}

          {/* TAB 6: USER ACCOUNTS & PRIVILEGES */}
          {activeTab === 'accounts' && (
            <div className="space-y-6">
              <div className="border-b border-gray-100 pb-3 flex items-center justify-between">
                <button
                  onClick={() => setIsAddingAcc(!isAddingAcc)}
                  className="bg-[#8A1538] hover:bg-[#5E0E26] text-white font-bold py-2 px-4 rounded-xl text-xs flex items-center gap-1 transition"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{isAddingAcc ? 'إلغاء' : 'إضافة مستخدم جديد'}</span>
                </button>
                <div className="text-right">
                  <h3 className="text-base font-extrabold text-gray-900 flex items-center gap-2 justify-end">
                    <span>إدارة مستخدمي النظام والصلاحيات</span>
                    <span className="w-2.5 h-2.5 rounded-full bg-[#B8945A]" />
                  </h3>
                  <p className="text-xs text-gray-400 mt-1">تأسيس حسابات موظفي الاستقبال المستضيفين، الأمن، والمدراء المعنيين بالاعتماد</p>
                </div>
              </div>

              {/* Add User account form panel */}
              {isAddingAcc && (
                <motion.form
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  onSubmit={handleAddUserAccount}
                  className="bg-gray-50/50 rounded-2xl p-6 border border-gray-100 space-y-4"
                >
                  <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wider block text-right">إنشاء وتأسيس حساب أمني أو إداري جديد</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    <div className="flex flex-col gap-1.5 text-right">
                      <label className="text-[10px] font-bold text-gray-700">اسم المستخدم (المعرّف باللاتينية) *</label>
                      <input value={newUsername} onChange={(e) => setNewUsername(e.target.value)} required placeholder="e.g. j.almerri" className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-sans text-left" />
                    </div>
                    <div className="flex flex-col gap-1.5 text-right">
                      <label className="text-[10px] font-bold text-gray-700">كلمة المرور المؤقتة للحساب *</label>
                      <input value={newPass} type="password" onChange={(e) => setNewPass(e.target.value)} required placeholder="••••••••" className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-sans text-left" />
                    </div>
                    <div className="flex flex-col gap-1.5 text-right">
                      <label className="text-[10px] font-bold text-gray-700">الاسم الكامل للموظف (بالعربية) *</label>
                      <input value={newName} onChange={(e) => setNewName(e.target.value)} required placeholder="مثال: جاسم راشد المري" className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs text-right" />
                    </div>
                    <div className="flex flex-col gap-1.5 text-right">
                      <label className="text-[10px] font-bold text-gray-700">الاسم الكامل (بالإنجليزية)</label>
                      <input value={newNameEn} onChange={(e) => setNewNameEn(e.target.value)} placeholder="e.g. Jassem R. Al-Marri" className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-sans text-left" />
                    </div>
                    <div className="flex flex-col gap-1.5 text-right">
                      <label className="text-[10px] font-bold text-gray-700">صلاحية الحساب والدور الأمنية *</label>
                      <select value={newRole} onChange={(e) => setNewRole(e.target.value as any)} className="bg-white border border-gray-200 rounded-xl px-2 py-2 text-xs font-bold">
                        <option value="host">موظف مستضيف (Host Employee)</option>
                        <option value="security">أمن وسلامة البوابات (Security)</option>
                        <option value="admin">مدير النظام بالكامل (Admin)</option>
                      </select>
                    </div>
                    <div className="flex flex-col gap-1.5 text-right">
                      <label className="text-[10px] font-bold text-gray-700">الإدارة العامة التابع لها</label>
                      <input value={accDept} onChange={(e) => setAccDept(e.target.value)} placeholder="مثال: إدارة الموارد البشرية" className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs text-right" />
                    </div>
                    <div className="flex flex-col gap-1.5 text-right">
                      <label className="text-[10px] font-bold text-gray-700">رقم الهاتف الجوال</label>
                      <input value={accMobile} onChange={(e) => setAccMobile(e.target.value)} placeholder="مثال: 55667788" className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-sans" />
                    </div>
                    <div className="flex flex-col gap-1.5 text-right">
                      <label className="text-[10px] font-bold text-gray-700">البريد الإلكتروني الرسمي</label>
                      <input value={accEmail} type="email" onChange={(e) => setAccEmail(e.target.value)} placeholder="e.g. jalmerri@mol.gov.qa" className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-sans text-left" />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 justify-end pt-2">
                    <button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 px-6 rounded-xl text-xs cursor-pointer flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      <span>تأكيد الحفظ والتأسيس</span>
                    </button>
                  </div>
                </motion.form>
              )}

              {/* Accounts table listing */}
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs leading-normal">
                  <thead>
                    <tr className="bg-[#FAF8F5] text-gray-500 font-bold border-b border-gray-100">
                      <th className="py-3 px-4">اسم الموظف</th>
                      <th className="py-3 px-4">اسم المستخدم</th>
                      <th className="py-3 px-4">صلاحية الحساب</th>
                      <th className="py-3 px-4">الإدارة / القسم</th>
                      <th className="py-3 px-4">معلومات الاتصال</th>
                      <th className="py-3 px-4 text-center">الإجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {userList.map((usr) => (
                      <tr key={usr.username} className="hover:bg-gray-50/50 transition">
                        <td className="py-3.5 px-4 font-bold text-gray-900">{usr.name}</td>
                        <td className="py-3.5 px-4 font-mono font-bold text-gray-400">@{usr.username}</td>
                        <td className="py-3.5 px-4">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            usr.role === 'admin' 
                              ? 'bg-amber-100 text-amber-800' 
                              : usr.role === 'security' 
                                ? 'bg-[#50061C]/10 text-[#50061C]' 
                                : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            {usr.role === 'admin' ? 'مدير نظام' : usr.role === 'security' ? 'أمن البوابات' : 'مستضيف'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-gray-500">{usr.profile?.dept || '—'}</td>
                        <td className="py-3.5 px-4 text-gray-400 font-sans leading-tight">
                          <div className="font-bold text-gray-600">{usr.profile?.mobile || '—'}</div>
                          <div>{usr.profile?.email || '—'}</div>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            onClick={() => handleDeleteUserAccount(usr.username)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg border border-transparent hover:border-rose-100 cursor-pointer transition inline-block"
                            disabled={usr.username === 'manager'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 7: BACKUP & RECOVERY */}
          {activeTab === 'backup' && (
            <div className="space-y-6">
              <div className="border-b border-gray-100 pb-3">
                <h3 className="text-base font-extrabold text-gray-900 flex items-center gap-2 justify-end">
                  <span>النسخ الاحتياطي واستعادة البيانات الكلية</span>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#B8945A]" />
                </h3>
                <p className="text-xs text-gray-400 mt-1">تصدير قاعدة بيانات المعاملات والتهيئات بالكامل وحفظها محلياً، أو استيراد ملف خارجي لاستعادة الجلسة</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-2">
                {/* Export Side */}
                <div className="bg-[#FAF8F5] border border-gray-100 rounded-3xl p-6 flex flex-col items-center text-center justify-between gap-6">
                  <div className="w-16 h-16 rounded-2xl bg-[#50061C]/5 flex items-center justify-center text-[#8A1538]">
                    <Download className="w-8 h-8" />
                  </div>
                  <div className="space-y-2">
                    <h4 className="text-sm font-extrabold text-gray-800">تحميل نسخة احتياطية مشفرة (.JSON)</h4>
                    <p className="text-xs text-gray-400 leading-relaxed max-w-sm mx-auto">
                      يقوم النظام فوراً بتصدير كافة سجلات الزوار، الطلبات والاعتمادات، سجل التدقيق الأمني، الإعدادات العامة وحسابات الموظفين الحالية في ملف متناسق سهل الحفظ والتحميل
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportBackup}
                    className="bg-[#8A1538] hover:bg-[#5E0E26] text-white font-bold py-2.5 px-6 rounded-xl text-xs cursor-pointer flex items-center gap-1.5 shadow-sm transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>تحميل ملف النسخة الاحتياطية</span>
                  </button>
                </div>

                {/* Import Side */}
                <form
                  onSubmit={handleImportBackup}
                  className="bg-[#FAF8F5] border border-gray-100 rounded-3xl p-6 flex flex-col items-center text-center justify-between gap-6"
                >
                  <div className="w-16 h-16 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                    <Upload className="w-8 h-8" />
                  </div>
                  <div className="space-y-2">
                    <h4 className="text-sm font-extrabold text-gray-800">استعادة النظام من ملف نسخة احتياطية</h4>
                    <p className="text-xs text-gray-400 leading-relaxed max-w-sm mx-auto">
                      قم باختيار أو إسقاط ملف النسخة الاحتياطية من جهازك. تنبيه: ستؤدي هذه الاستعادة إلى استبدال قاعدة البيانات الإدارية الحالية بالكامل
                    </p>
                  </div>

                  {/* Drag and Drop Zone */}
                  <div className="w-full">
                    <label className="border-2 border-dashed border-gray-200 hover:border-[#8A1538] rounded-2xl p-4 bg-white block cursor-pointer transition text-xs font-bold text-gray-500">
                      <div className="flex flex-col items-center gap-2">
                        <Upload className="w-6 h-6 text-gray-400" />
                        <span>{backupFile ? backupFile.name : 'اسحب أو حدد ملف النسخة الاحتياطية'}</span>
                      </div>
                      <input
                        type="file"
                        accept=".json"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) setBackupFile(file);
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={!backupFile}
                    className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold py-2.5 px-6 rounded-xl text-xs cursor-pointer flex items-center gap-1.5 shadow-sm transition"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>تأكيد استيراد وتطبيق النسخة</span>
                  </button>
                </form>
              </div>

              {importStatus.message && (
                <div className={`p-4 rounded-xl border text-xs font-bold flex items-center gap-2 justify-end ${
                  importStatus.type === 'success' 
                    ? 'bg-emerald-50 border-emerald-100 text-emerald-800' 
                    : 'bg-rose-50 border-rose-100 text-rose-800'
                }`}>
                  <span>{importStatus.message}</span>
                  <AlertTriangle className="w-4 h-4" />
                </div>
              )}
            </div>
          )}

          {/* TAB 8: SECURITY & SYSTEM SETTINGS */}
          {activeTab === 'system' && (
            <div className="space-y-6">
              <div className="border-b border-gray-100 pb-3">
                <h3 className="text-base font-extrabold text-gray-900 flex items-center gap-2 justify-end">
                  <span>إعدادات النظام والتدقيق الأمني العام</span>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#B8945A]" />
                </h3>
                <p className="text-xs text-gray-400 mt-1">تفعيل معايير التشفير الرقمي والتحقق الأمني الآمن وتعديل فترات الانتظار وسجل العمليات الكامل</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h4 className="text-sm font-extrabold text-gray-800 flex items-center gap-1 justify-end">تفضيلات المعايير الأمنية الآمنة</h4>
                  
                  <label className="flex items-center justify-between bg-[#FAF8F5] border border-gray-100 rounded-2xl p-4 cursor-pointer hover:bg-gray-50 transition">
                    <input
                      type="checkbox"
                      checked={encrypt}
                      onChange={(e) => setEncrypt(e.target.checked)}
                      className="w-5 h-5 text-[#8A1538]"
                    />
                    <div className="text-right">
                      <span className="text-xs font-extrabold text-gray-800 block">توقيع رقمي آمن (HMAC-SHA256) للتصاريح</span>
                      <span className="text-[10px] text-gray-400 mt-0.5 block">تشفير وتشفير رمز الاستجابة QR لمنع تزوير بطاقات المواقف</span>
                    </div>
                  </label>

                  <label className="flex items-center justify-between bg-[#FAF8F5] border border-gray-100 rounded-2xl p-4 cursor-pointer hover:bg-gray-50 transition">
                    <input
                      type="checkbox"
                      checked={autoRelease}
                      onChange={(e) => setAutoRelease(e.target.checked)}
                      className="w-5 h-5 text-[#8A1538]"
                    />
                    <div className="text-right">
                      <span className="text-xs font-extrabold text-gray-800 block">التنظيف والتحرير التلقائي للمواقف</span>
                      <span className="text-[10px] text-gray-400 mt-0.5 block">تحرير وإخلاء الموقف تلقائياً عند انتهاء وقت الحجز (يمكن لموظف الأمن تحريره يدوياً عند الخروج)</span>
                    </div>
                  </label>
                </div>

                <div className="space-y-4">
                  <h4 className="text-sm font-extrabold text-gray-800 flex items-center gap-1 justify-end">فترات الانتظار والإخلاء التلقائي</h4>

                  <div className="bg-[#FAF8F5] border border-gray-100 rounded-2xl p-4 flex flex-col gap-2">
                    <label className="text-xs font-bold text-gray-700">مهلة عدم الحضور للطلب (No-Show Grace) بالدقائق</label>
                    <input
                      type="number"
                      min={5}
                      max={180}
                      value={noShowGrace}
                      onChange={(e) => setNoShowGrace(Math.max(5, Number(e.target.value)))}
                      className="bg-white border border-[#E8E1D3] rounded-xl px-4 py-2 text-xs font-semibold"
                    />
                    <span className="text-[9.5px] text-gray-400 leading-relaxed font-semibold">
                      عدد الدقائق التي ينتظرها النظام بعد وقت المغادرة المحدد قبل إلغاء الحجز تلقائياً وتحرير الموقف لعدم حضور الزائر
                    </span>
                  </div>
                </div>
              </div>

              {/* AUDIT LOGS IN TAB SYSTEM */}
              <div className="border-t border-gray-100 pt-6 space-y-4">
                <div className="flex flex-col sm:flex-row-reverse sm:items-center justify-between gap-4">
                  <h4 className="text-sm font-extrabold text-gray-800">سجل تدقيق ومراقبة أحداث النظام المعتمد (Immutable Security Audit Trail)</h4>
                  <div className="relative w-full sm:w-64">
                    <input
                      type="text"
                      value={logSearch}
                      onChange={(e) => setLogSearch(e.target.value)}
                      placeholder="ابحث بالاسم، المعرّف، الإجراء..."
                      className="bg-[#FAF8F5] border border-[#E8E1D3] rounded-xl pl-3 pr-8 py-1.5 text-xs text-right w-full"
                    />
                    <Search className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-2.5" />
                  </div>
                </div>

                <div className="overflow-y-auto max-h-60 bg-gray-900 rounded-2xl p-4 font-mono text-[11px] text-emerald-400 space-y-1.5 leading-relaxed text-right" style={{ direction: 'rtl' }}>
                  {logs.length > 0 ? (
                    logs
                      .filter(log => {
                        if (!logSearch) return true;
                        const term = logSearch.toLowerCase();
                        return (
                          log.who.toLowerCase().includes(term) ||
                          log.action.toLowerCase().includes(term) ||
                          log.detail.toLowerCase().includes(term)
                        );
                      })
                      .map(log => (
                        <div key={log.id} className="border-b border-gray-800 pb-1.5 last:border-0">
                          <span className="text-gray-500 font-sans">[{new Date(log.at || Date.now()).toLocaleString()}]</span>{' '}
                          <span className="text-[#B8945A] font-bold font-sans">@{log.who}</span>{' '}
                          <span className="text-emerald-300 font-sans">({log.action})</span> :{' '}
                          <span className="text-white">{log.detail}</span>
                        </div>
                      ))
                  ) : (
                    <div className="text-center text-gray-500 py-6">
                      — لا توجد سجلات عمليات مسجلة متوافقة مع البحث —
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </div>

      {/* STICKY BOTTOM ACTIONS BAR */}
      <div className="bg-[#FAF8F5] border border-[#E8E1D3] rounded-2xl p-4 flex flex-row items-center justify-between gap-4">
        <button
          onClick={async () => {
            if (window.confirm(isAr ? 'تنبيه: سيتم إعادة تعيين وضبط كافة المعلمات وحذف الطلبات بالقيم الافتراضية لوزارة العمل. هل تريد المتابعة؟' : 'Tension: This will wipe all orders and reset MOL standard parameters. Do you want to proceed?')) {
              await onResetSystem();
            }
          }}
          className="bg-white hover:bg-gray-50 border border-gray-300 text-rose-600 font-bold px-6 py-2.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-3xs transition"
        >
          <RotateCcw className="w-3.5 h-3.5 text-rose-500" />
          <span>استعادة الضبط الافتراضي</span>
        </button>

        <button
          onClick={handleSaveAll}
          className="bg-[#8A1538] hover:bg-[#5E0E26] text-white font-extrabold px-8 py-2.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-md border border-[#7A0F2E] transition"
        >
          <Check className="w-3.5 h-3.5 text-[#B8945A]" />
          <span>حفظ كافة الإعدادات الحالية</span>
        </button>
      </div>
    </div>
  );
}
