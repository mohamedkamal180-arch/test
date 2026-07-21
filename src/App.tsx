import React from 'react';
import { api } from './lib/api';
import { t } from './lib/i18n';
import { VisitorRequest, Settings, User, AuditLog, Notification } from './types';

// Import sub-components
import { SettingsPanel } from './components/SettingsPanel';
import { Dashboard } from './components/Dashboard';
import { ParkingMap } from './components/ParkingMap';
import { SecurityGate } from './components/SecurityGate';
import { RequestForm } from './components/RequestForm';
import { RequestHistory } from './components/RequestHistory';
import { Approvals } from './components/Approvals';
import { Reports } from './components/Reports';
import { PermitCard } from './components/PermitCard';
import {
  sharePermitImage, downloadPermitImage, printPermitImage,
  shareAllPermitImages, downloadAllPermitImages, printAllPermitImages,
} from './lib/permitExport';
import { Profile } from './components/Profile';
import { ShareDialog } from './components/ShareDialog';

// Import Lucide icons
import { 
  LayoutDashboard, 
  PlusCircle, 
  ClipboardList, 
  CheckSquare, 
  Map, 
  ShieldAlert, 
  BarChart3, 
  Settings as SettingsIcon, 
  UserCircle,
  LogOut,
  Bell,
  Sun,
  Moon,
  Globe,
  Lock,
  ChevronLeft,
  ChevronRight,
  Search,
  CheckCircle2,
  AlertTriangle,
  Info,
  Share2,
  Printer,
  ImageDown,
  Loader2,
  Calendar,
  Copy,
  Archive,
  Trash2,
  Check,
  Plus,
  Shield,
  Clock,
  Menu,
  X,
} from 'lucide-react';

export default function App() {
  const [lang, setLang] = React.useState<'ar' | 'en'>('ar');
  const isAr = lang === 'ar';

  // Authentication states
  const [user, setUser] = React.useState<User | null>(null);
  const [authMode, setAuthMode] = React.useState<'open' | 'password'>('password');
  const [isAuthLoading, setIsAuthLoading] = React.useState<boolean>(true);
  const [isRegistering, setIsRegistering] = React.useState<boolean>(false);

  const [loginUsername, setLoginUsername] = React.useState<string>('host');
  const [loginPassword, setLoginPassword] = React.useState<string>('host123');
  const [loginError, setLoginError] = React.useState<string>('');
  
  const [shareDialogReq, setShareDialogReq] = React.useState<{req: VisitorRequest, idx?: number} | null>(null);
  const [permitBusy, setPermitBusy] = React.useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = React.useState<boolean>(false);

  // Self-Registration States
  const [regUsername, setRegUsername] = React.useState<string>('');
  const [regPassword, setRegPassword] = React.useState<string>('');
  const [regName, setRegName] = React.useState<string>('');
  const [regDept, setRegDept] = React.useState<string>('إدارة السلامة والصحة المهنية');
  const [regEmail, setRegEmail] = React.useState<string>('');
  const [regMobile, setRegMobile] = React.useState<string>('');
  const [regError, setRegError] = React.useState<string>('');
  const [regSuccess, setRegSuccess] = React.useState<boolean>(false);

  const [visitorPermitId, setVisitorPermitId] = React.useState<string>('');
  const [visitorPermitRequest, setVisitorPermitRequest] = React.useState<VisitorRequest | null>(null);

  // Core Data States
  const [requests, setRequests] = React.useState<VisitorRequest[]>([]);
  const [settings, setSettings] = React.useState<Settings>({
    orgName: 'وزارة العمل - دولة قطر',
    orgNameEn: 'Ministry of Labour - State of Qatar',
    logoUrl: '/logo.svg',
    approvalActor: 'المدير المعني',
    reservationActor: 'مكتب الأمن والسلامة',
    approvalTerm: 'اعتماد',
    reservationTerm: 'تخصيص موقف',
    autoRelease: true,
    oosSpots: [],
    customFields: []
  });
  const [logs, setLogs] = React.useState<AuditLog[]>([]);
  const [notifications, setNotifications] = React.useState<Notification[]>([]);
  const [userList, setUserList] = React.useState<User[]>([]);

  // Navigation state
  const [activeView, setActiveView] = React.useState<string>('dashboard');
  const [selectedRequestId, setSelectedRequestId] = React.useState<string | null>(null);
  
  // Loading indicators
  const [isLoading, setIsLoading] = React.useState<boolean>(false);

  // Settings Edit fields
  const [newOrgName, setNewOrgName] = React.useState<string>('');
  const [newOrgNameEn, setNewOrgNameEn] = React.useState<string>('');
  const [newApprovalActor, setNewApprovalActor] = React.useState<string>('');
  const [newReservationActor, setNewReservationActor] = React.useState<string>('');

  // Fetch all core system data from Express Backend
  const refreshData = async () => {
    if (!user) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const allRequests = await api.getRequests(user.role, user.username);
      setRequests(allRequests);

      const sysSettings = await api.getSettings();
      setSettings(sysSettings);
      setNewOrgName(sysSettings.orgName || '');
      setNewOrgNameEn(sysSettings.orgNameEn || '');
      setNewApprovalActor(sysSettings.approvalActor || '');
      setNewReservationActor(sysSettings.reservationActor || '');

      if (user.role === 'admin') {
        const sysLogs = await api.getAuditLogs();
        setLogs(sysLogs);
        const sysUsers = await api.getAccounts();
        setUserList(sysUsers);
      }

      const sysNotifs = await api.getNotifications();
      setNotifications(sysNotifs);
    } catch (e: any) {
      console.error('Failed to pull system database updates:', e);
      if (e.message?.includes('Unauthorized') || e.message?.includes('401') || e.message?.includes('403') || e.message?.includes('token')) {
        localStorage.removeItem('gov_parking_token');
        setUser(null);
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Run initial updates and session check on boot
  React.useEffect(() => {
    const initApp = async () => {
      setIsAuthLoading(true);
      try {
        const { mode } = await api.getAuthMode();
        setAuthMode(mode);

        const token = localStorage.getItem('gov_parking_token');
        if (token) {
          const restoredUser = await api.me();
          setUser(restoredUser);
        }
      } catch (err) {
        console.error('Session restoration failed:', err);
        localStorage.removeItem('gov_parking_token');
      } finally {
        setIsAuthLoading(false);
      }
    };

    initApp();
  }, []);

  // Set periodic polling loop for authenticated users
  React.useEffect(() => {
    if (user) {
      refreshData();
      const interval = setInterval(refreshData, 10000);
      return () => clearInterval(interval);
    }
  }, [user]);

  const handleDemoLogin = async (username: string, pass: string) => {
    setLoginUsername(username);
    setLoginPassword(pass);
    setLoginError('');
    try {
      const loggedUser = await api.login(username, pass);
      if (loggedUser) {
        setUser(loggedUser);
        if (loggedUser.role === 'security') {
          setActiveView('gate');
        } else {
          setActiveView('dashboard');
        }
      } else {
        setLoginError(isAr ? 'فشل تسجيل الدخول. يرجى التحقق من بياناتك.' : 'Login failed. Check credentials.');
      }
    } catch (e: any) {
      setLoginError(isAr ? 'حدث خطأ في الاتصال بالخادم. حاول لاحقاً.' : 'Server connection failed.');
    }
  };
  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoginError('');
    try {
      const loggedUser = await api.login(loginUsername, loginPassword);
      if (loggedUser) {
        setUser(loggedUser);
        if (loggedUser.role === 'security') {
          setActiveView('gate');
        } else {
          setActiveView('dashboard');
        }
      } else {
        setLoginError(isAr ? 'بيانات الدخول غير صحيحة' : 'Invalid credentials');
      }
    } catch (err: any) {
      setLoginError(err.message || 'Login connection failed');
    }
  };

  // Handle Passwordless Dev Login
  const handleDevLogin = async (role: 'host' | 'admin' | 'security') => {
    setLoginError('');
    try {
      const loggedUser = await api.devLogin(role);
      if (loggedUser) {
        setUser(loggedUser);
        if (loggedUser.role === 'security') {
          setActiveView('gate');
        } else {
          setActiveView('dashboard');
        }
      }
    } catch (err: any) {
      setLoginError(err.message || 'Dev login failed');
    }
  };

  // Handle Host Self-Registration
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');
    setRegSuccess(false);
    
    if (!regUsername || !regPassword || !regName || !regEmail || !regMobile) {
      setRegError(isAr ? 'الرجاء ملء جميع الحقول المطلوبة' : 'Please fill all required fields');
      return;
    }

    try {
      const profile = {
        name: regName,
        dept: regDept,
        section: 'مستضيف',
        email: regEmail,
        mobile: regMobile
      };
      const newUser = await api.register(regUsername, regPassword, regName, profile);
      if (newUser) {
        setUser(newUser);
        setActiveView('dashboard');
      }
    } catch (err: any) {
      setRegError(err.message || 'Registration failed');
    }
  };

  // Handle direct demo logins for user evaluation convenience
  const handleQuickLogin = async (roleKey: 'host' | 'admin' | 'security') => {
    const u = roleKey;
    const p = roleKey === 'admin' ? 'admin123' : (roleKey === 'security' ? 'sec123' : 'host123');
    setLoginUsername(u);
    setLoginPassword(p);
    try {
      const loggedUser = await api.login(u, p);
      if (loggedUser) {
        setUser(loggedUser);
        if (roleKey === 'security') {
          setActiveView('gate');
        } else {
          setActiveView('dashboard');
        }
      }
    } catch (err) {
      console.error('Demo login failed', err);
    }
  };

  // Visitor permit search overlay
  const handleVisitorPermitSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setVisitorPermitRequest(null);
    const found = requests.find(r => r.id === visitorPermitId.trim().toUpperCase());
    if (found) {
      setVisitorPermitRequest(found);
    } else {
      alert(isAr ? 'لم يتم العثور على تصريح بهذا الرقم' : 'No reservation permit found with this ID');
    }
  };

  // Handles request approvals actions (Stage 1 / Stage 2)
  const handleAction = async (id: string, action: 'endorse' | 'reject' | 'allocate' | 'delete', spots?: string[]) => {
    try {
      const actorName = user?.name || user?.username || 'Admin';
      const actorRole = user?.role || 'admin';

      if (action === 'endorse') {
        await api.decideRequest(id, 'endorse', { actorName, actorRole });
      } else if (action === 'reject') {
        const reason = window.prompt(isAr ? 'أدخل سبب الرفض:' : 'Enter rejection reason:') || '';
        await api.decideRequest(id, 'reject', { note: reason, actorName, actorRole });
      } else if (action === 'allocate') {
        if (!spots || !spots.length) {
          alert(isAr ? 'يرجى تحديد المواقف أولاً' : 'Please allocate spots first');
          return;
        }
        await api.decideRequest(id, 'allocate', { spots, actorName, actorRole });
      } else if (action === 'delete') {
        await api.deleteRequest(id, actorName, actorRole);
      }
      setSelectedRequestId(null);
      await refreshData();
    } catch (e: any) {
      alert(e.message || 'Action failed');
    }
  };

  // Gate Check-in & Checkout recordings
  const handleArchiveRequest = async (id: string, archived: boolean) => {
    try {
      const actorName = user?.name || user?.username || 'Admin';
      const actorRole = user?.role || 'admin';
      await api.archiveRequest(id, archived, actorName, actorRole);
      setSelectedRequestId(null);
      await refreshData();
      alert(isAr ? 'تم تغيير حالة الأرشفة بنجاح' : 'Archive state updated successfully');
    } catch (e: any) {
      alert(e.message || 'Archive failed');
    }
  };

  const handleGateAction = async (id: string, action: 'gate_in' | 'gate_out', index: number) => {
    try {
      const actorName = user?.name || user?.username || 'Security';
      const actorRole = user?.role || 'security';
      await api.decideRequest(id, action === 'gate_in' ? 'gate_in' : 'gate_out', {
        actorName,
        actorRole,
        index
      });
      await refreshData();
    } catch (err: any) {
      alert(err.message || 'Gate log recording failed');
    }
  };

  // Save Settings modifications
  const handleSaveSettings = async (partial: Partial<Settings>) => {
    try {
      const actorName = user?.name || user?.username || 'Admin';
      const actorRole = user?.role || 'admin';
      await api.updateSettings(partial, actorName, actorRole);
      await refreshData();
    } catch (e: any) {
      alert(e.message || 'Failed to update settings');
    }
  };

  const handleUpdateGlobalSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleSaveSettings({
      orgName: newOrgName,
      orgNameEn: newOrgNameEn,
      approvalActor: newApprovalActor,
      reservationActor: newReservationActor
    });
    alert(isAr ? 'تم حفظ الإعدادات العامة بنجاح' : 'Global configurations saved successfully');
  };

  // Add Dynamic Custom field
  const handleAddCustomField = async (field: any) => {
    const list = [...(settings.customFields || []), field];
    await handleSaveSettings({ customFields: list });
  };

  // Remove Dynamic Custom field
  const handleRemoveCustomField = async (id: string) => {
    const list = (settings.customFields || []).filter(c => c.id !== id);
    await handleSaveSettings({ customFields: list });
  };

  // Add Dynamic Spot configuration
  const handleAddSpotGroup = async (prefix: string, from: number, to: number) => {
    const list = [...(settings.spotGroups || []), { prefix, from, to }];
    await handleSaveSettings({ spotGroups: list });
  };

  // Remove Dynamic Spot configuration
  const handleRemoveSpotGroup = async (idx: number) => {
    const list = (settings.spotGroups || []).filter((_, i) => i !== idx);
    await handleSaveSettings({ spotGroups: list });
  };

  // Auto Allocate waiting requests
  const handleAutoAllocate = async (id: string) => {
    try {
      const actorName = user?.name || user?.username || 'Admin';
      const actorRole = user?.role || 'admin';
      const res = await api.decideRequest(id, 'auto_allocate', { actorName, actorRole });
      await refreshData();
      
      if (res && res.status === 'waiting') {
        alert(isAr ? 'لم تتوفر مواقف كافية لهذه الفترة. تم وضع الطلب في قائمة الانتظار.' : 'Not enough spots available for this time. Request placed on waiting list.');
      } else if (res && res.spots) {
        alert(isAr ? `تم تخصيص المواقف بنجاح: ${res.spots.join('، ')}` : `Spots allocated successfully: ${res.spots.join(', ')}`);
      }
    } catch (e: any) {
      alert(e.message || 'Auto assign failed');
    }
  };

  // Bulk actions updates
  const handleBulkAction = async (action: 'endorse' | 'reject' | 'delete', ids: string[]) => {
    try {
      const actorName = user?.name || user?.username || 'Admin';
      const actorRole = user?.role || 'admin';
      await Promise.all(ids.map(id => {
        if (action === 'delete') {
          return api.deleteRequest(id, actorName, actorRole);
        } else {
          return api.decideRequest(id, action, { actorName, actorRole });
        }
      }));
      await refreshData();
    } catch (e: any) {
      alert(e.message || 'Bulk execution error');
    }
  };

  // Dynamic Spot configuration generators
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

  // Request Submission Handler
  const handleRequestSubmit = async (payload: any) => {
    try {
      const request = await api.createRequest(payload);
      if (request && request.id) {
        // Automatically open the submission success permit popup
        setSelectedRequestId(request.id);
        setActiveView('requests');
        await refreshData();
        alert(isAr ? `تم تقديم الطلب بنجاح. رقم المرجعية: ${request.id}` : `Request submitted successfully. Reference: ${request.id}`);
      }
    } catch (e: any) {
      alert(e.message || 'Failed to submit request');
    }
  };

  // Simple spreadsheet exporters
  const handleExportCSV = (list: VisitorRequest[]) => {
    let csvContent = 'data:text/csv;charset=utf-8,\uFEFF';
    csvContent += 'رقم المرجع,الجهة الزائرة,الزوار,التاريخ,الوقت,رقم اللوحة,الموقف,الحالة\n';
    list.forEach(r => {
      const row = [
        r.id,
        r.entity,
        r.visitors.join(' | '),
        r.date,
        `${r.from}-${r.to}`,
        r.plates.join(' | '),
        r.spots.join(' | '),
        r.status
      ].map(f => `"${String(f).replace(/"/g, '""')}"`).join(',');
      csvContent += row + '\n';
    });
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `visitor_parking_report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportExcel = (list: VisitorRequest[]) => {
    // Basic Excel-friendly HTML table format
    let table = '<table border="1" style="border-collapse:collapse; font-family:sans-serif;">';
    table += '<tr style="background-color:#8A1538; color:white; font-weight:bold;">';
    table += '<td>رقم المرجع</td><td>الجهة الزائرة</td><td>الزوار</td><td>التاريخ</td><td>الوقت</td><td>رقم اللوحة</td><td>الموقف</td><td>الحالة</td>';
    table += '</tr>';
    list.forEach(r => {
      table += '<tr>';
      table += `<td>${r.id}</td><td>${r.entity}</td><td>${r.visitors.join(', ')}</td><td>${r.date}</td><td>${r.from} - ${r.to}</td><td>${r.plates.join(', ')}</td><td>${r.spots.join(', ')}</td><td>${r.status}</td>`;
      table += '</tr>';
    });
    table += '</table>';

    const blob = new Blob([table], { type: 'application/vnd.ms-excel' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `visitor_parking_report_${new Date().toISOString().slice(0, 10)}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Inspect specific single request (details popup modal)
  const currentInspectRequest = selectedRequestId ? requests.find(r => r.id === selectedRequestId) : null;

  // Selected spots list state for manual allocation
  const [allocatedSpotsInput, setAllocatedSpotsInput] = React.useState<string[]>([]);
  const [inspectPairingIndex, setInspectPairingIndex] = React.useState<number>(0);
  const [clonedRequest, setClonedRequest] = React.useState<VisitorRequest | null>(null);
  const [newNoteText, setNewNoteText] = React.useState<string>('');
  const [isSavingNote, setIsSavingNote] = React.useState<boolean>(false);

  React.useEffect(() => {
    if (currentInspectRequest) {
      setAllocatedSpotsInput(currentInspectRequest.spots || []);
      setInspectPairingIndex(0);
      setNewNoteText('');
    }
  }, [currentInspectRequest]);

  if (isAuthLoading) {
    return (
      <div className="h-screen bg-[#FAF8F5] flex items-center justify-center font-sans">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-full border-4 border-[#8A1538]/10 border-t-[#8A1538] animate-spin"></div>
          <span className="text-sm font-semibold text-[#50061C] font-sans">
            {isAr ? 'جاري تحميل النظام وتحقق الجلسة...' : 'Initializing system & verifying session...'}
          </span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex flex-col justify-between p-4 md:p-8 font-sans" style={{ direction: isAr ? 'rtl' : 'ltr' }}>
        {/* Top Header Row */}
        <header className="max-w-7xl w-full mx-auto flex items-center justify-between pb-6 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <svg className="w-12 h-12 text-[#8A1538]" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="50" cy="50" r="48" stroke="#B8945A" strokeWidth="2" fill="#FAF8F5" />
              <path d="M25 65 C 35 62, 40 68, 50 65 C 60 62, 65 68, 75 65 L 75 75 L 25 75 Z" fill="#B8945A" opacity="0.3" />
              <path d="M22 69 C 32 67, 38 72, 48 69 C 58 67, 63 72, 78 69 L 78 78 L 22 78 Z" fill="#8A1538" opacity="0.8" />
              <path d="M 45 64 L 62 64 L 59 69 L 47 69 Z" fill="#8A1538" />
              <path d="M 57 64 L 57 45 C 57 45, 66 52, 57 60 Z" fill="#B8945A" />
              <path d="M 38 65 L 40 45 L 42 65 Z" fill="#8A1538" />
              <path d="M 40 45 Q 32 40, 28 44" stroke="#B8945A" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M 40 45 Q 34 35, 33 39" stroke="#B8945A" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M 40 45 Q 40 32, 40 36" stroke="#B8945A" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <div className="text-right">
              <div className="text-[#8A1538] font-extrabold text-[13px] leading-tight tracking-wide">
                {isAr ? 'دولة قطر · وزارة العمل' : 'State of Qatar · Ministry of Labour'}
              </div>
              <div className="text-gray-500 text-[10px] font-bold font-sans uppercase tracking-wider">
                {isAr ? 'نظام إدارة حجز مواقف كبار الشخصيات' : 'VIP Visitor Parking Management System'}
              </div>
            </div>
          </div>

          <button 
            onClick={() => setLang(l => l === 'ar' ? 'en' : 'ar')}
            className="bg-white hover:bg-gray-50 border border-[#E8E1D3] text-gray-700 text-xs font-bold py-2 px-4 rounded-xl transition cursor-pointer flex items-center gap-1.5 shadow-3xs"
          >
            <Globe className="w-3.5 h-3.5 text-[#B8945A]" />
            <span>{isAr ? 'English' : 'العربية'}</span>
          </button>
        </header>

        {/* Centered Form Wrapper */}
        <main className="flex-1 flex items-center justify-center py-10 px-2">
          <div className="bg-white rounded-[32px] border border-[#E8E1D3] shadow-2xl max-w-4xl w-full overflow-hidden flex flex-col md:flex-row min-h-[550px]">
            
            {/* Left/Right Branding Banner (depends on layout) */}
            <div className="w-full md:w-2/5 bg-[#50061C] p-8 flex flex-col justify-between text-white border-b md:border-b-0 md:border-l border-[#400414]">
              <div className="space-y-4">
                <span className="text-[10px] bg-[#B8945A]/25 text-[#D9C39E] border border-[#B8945A]/30 px-3 py-1 rounded-full font-bold uppercase tracking-wider inline-block">
                  {isAr ? 'منصة الخدمات الرقمية' : 'Digital Services Platform'}
                </span>
                <h2 className="text-2xl font-extrabold leading-tight">
                  {isAr ? 'مرحباً بكم في نظام مواقف وزارة العمل' : 'Welcome to MOL Parking System'}
                </h2>
                <p className="text-xs text-[#FAF8F5]/80 leading-relaxed">
                  {isAr 
                    ? 'نظام ذكي متكامل لتسهيل عملية طلب وحجز مواقف زوار الوزارة من كبار الشخصيات وتنسيق الموافقات والتصاريح الذكية بالتكامل المباشر مع مكتب الأمن والسلامة.' 
                    : 'A smart unified system to request, endorse, allocate, and manage VIP visitor parking permits in seamless coordination with the Safety and Security Office.'}
                </p>
              </div>

              <div className="pt-8 border-t border-[#630b24] text-[10px] text-[#C5A880] font-sans font-medium space-y-1">
                <div>{isAr ? 'نسخة النظام: v2.5 (الإنتاجية)' : 'System Version: v2.5 (Production-Ready)'}</div>
                <div>{isAr ? '© وزارة العمل، دولة قطر. جميع الحقوق محفوظة.' : '© Ministry of Labour, State of Qatar. All rights reserved.'}</div>
              </div>
            </div>

            {/* Right/Left Interactive Form Container */}
            <div className="w-full md:w-3/5 p-8 md:p-12 flex flex-col justify-center bg-[#FAF9F6]">
              {authMode === 'open' ? (
                // PASSWORDLESS OPEN MODE
                <div className="space-y-6">
                  <div className="space-y-2 text-right">
                    <h3 className="text-xl font-extrabold text-[#50061C]">
                      {isAr ? 'تسجيل الدخول للتطوير' : 'Developer Fast Sign-In'}
                    </h3>
                    <p className="text-xs text-gray-500">
                      {isAr 
                        ? 'الرجاء اختيار أحد الأدوار المحددة أدناه لولوج النظام فوراً دون الحاجة لكلمة مرور:' 
                        : 'Select any of the system roles below to log in instantly without a password:'}
                    </p>
                  </div>

                  {/* Development Warning Banner */}
                  <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3 text-right">
                    <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <span className="font-extrabold text-amber-800 text-xs block">
                        {isAr ? 'بيئة تجريبية نشطة (AUTH_MODE=open)' : 'Active Testing Mode'}
                      </span>
                      <p className="text-[11px] text-amber-700 mt-1 leading-relaxed">
                        {isAr 
                          ? 'هذا الوضع مخصص للتجربة وفحص الميزات فقط. يتم إلغاء تفعيل هذا الوضع برمجياً تلقائياً في البيئات الإنتاجية لضمان سرية وحماية البيانات.' 
                          : 'This mode is for evaluation and developer testing only. It is strictly disabled in production environments to maintain maximum security.'}
                      </p>
                    </div>
                  </div>

                  {/* Three Big Role Cards */}
                  <div className="grid grid-cols-1 gap-3">
                    <button
                      onClick={() => handleDevLogin('host')}
                      className="w-full flex items-center justify-between p-4 bg-white hover:bg-[#FAF8F5] border border-gray-100 hover:border-[#B8945A] rounded-2xl cursor-pointer text-right transition shadow-xs hover:shadow-md group"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-11 h-11 rounded-xl bg-[#50061C]/5 flex items-center justify-center text-[#8A1538] group-hover:bg-[#8A1538] group-hover:text-white transition">
                          <UserCircle className="w-6 h-6" />
                        </div>
                        <div>
                          <span className="font-extrabold text-sm text-gray-900 block">{isAr ? '👤 موظف مستضيف' : 'Host Official'}</span>
                          <span className="text-[11px] text-gray-400 font-sans block mt-0.5">username: dev_host</span>
                        </div>
                      </div>
                      <ChevronLeft className="w-4 h-4 text-gray-400 group-hover:text-[#8A1538] group-hover:translate-x-1 transition rtl:group-hover:-translate-x-1" />
                    </button>

                    <button
                      onClick={() => handleDevLogin('admin')}
                      className="w-full flex items-center justify-between p-4 bg-white hover:bg-[#FAF8F5] border border-gray-100 hover:border-[#B8945A] rounded-2xl cursor-pointer text-right transition shadow-xs hover:shadow-md group"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-11 h-11 rounded-xl bg-[#50061C]/5 flex items-center justify-center text-[#8A1538] group-hover:bg-[#8A1538] group-hover:text-white transition">
                          <SettingsIcon className="w-5 h-5" />
                        </div>
                        <div>
                          <span className="font-extrabold text-sm text-gray-900 block">{isAr ? '🏛️ إدارة النظم (Admin)' : 'System Administrator'}</span>
                          <span className="text-[11px] text-gray-400 font-sans block mt-0.5">username: dev_admin</span>
                        </div>
                      </div>
                      <ChevronLeft className="w-4 h-4 text-gray-400 group-hover:text-[#8A1538] group-hover:translate-x-1 transition rtl:group-hover:-translate-x-1" />
                    </button>

                    <button
                      onClick={() => handleDevLogin('security')}
                      className="w-full flex items-center justify-between p-4 bg-white hover:bg-[#FAF8F5] border border-gray-100 hover:border-[#B8945A] rounded-2xl cursor-pointer text-right transition shadow-xs hover:shadow-md group"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-11 h-11 rounded-xl bg-[#50061C]/5 flex items-center justify-center text-[#8A1538] group-hover:bg-[#8A1538] group-hover:text-white transition">
                          <ShieldAlert className="w-5 h-5" />
                        </div>
                        <div>
                          <span className="font-extrabold text-sm text-gray-900 block">{isAr ? '👮 مكتب الأمن والسلامة' : 'Security Desk'}</span>
                          <span className="text-[11px] text-gray-400 font-sans block mt-0.5">username: dev_security</span>
                        </div>
                      </div>
                      <ChevronLeft className="w-4 h-4 text-gray-400 group-hover:text-[#8A1538] group-hover:translate-x-1 transition rtl:group-hover:-translate-x-1" />
                    </button>
                  </div>
                </div>
              ) : (
                // SECURE CREDENTIALS MODE
                <div className="space-y-6">
                  {isRegistering ? (
                    // Self-Registration Form
                    <form onSubmit={handleRegister} className="space-y-4">
                      <div className="text-right">
                        <h3 className="text-xl font-extrabold text-[#50061C]">{isAr ? 'إنشاء حساب مستضيف جديد' : 'Register Host Account'}</h3>
                        <p className="text-xs text-gray-400 mt-1">{isAr ? 'الرجاء ملء بياناتك لإنشاء حساب مستضيف للتقديم الفوري' : 'Create an official host account to submit visitor parking permits.'}</p>
                      </div>

                      {regError && (
                        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl text-right">
                          ⚠️ {regError}
                        </div>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-right">
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-gray-600 block">{isAr ? 'اسم المستخدم المطلوب *' : 'Desired Username *'}</label>
                          <input 
                            type="text" 
                            required 
                            placeholder="e.g. j.smith"
                            value={regUsername}
                            onChange={(e) => setRegUsername(e.target.value.toLowerCase().trim())}
                            className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs focus:border-[#8A1538] focus:ring-1 focus:ring-[#8A1538] outline-none text-right font-sans"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-gray-600 block">{isAr ? 'كلمة المرور *' : 'Password *'}</label>
                          <input 
                            type="password" 
                            required 
                            placeholder="••••••••"
                            value={regPassword}
                            onChange={(e) => setRegPassword(e.target.value)}
                            className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs focus:border-[#8A1538] focus:ring-1 focus:ring-[#8A1538] outline-none text-right font-sans"
                          />
                        </div>
                      </div>

                      <div className="space-y-1 text-right">
                        <label className="text-xs font-bold text-gray-600 block">{isAr ? 'الاسم الثلاثي الكامل *' : 'Full Three-Part Name *'}</label>
                        <input 
                          type="text" 
                          required 
                          placeholder={isAr ? 'مثال: أحمد محمد الكواري' : 'e.g. Ahmad Al-Kuwari'}
                          value={regName}
                          onChange={(e) => setRegName(e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs focus:border-[#8A1538] focus:ring-1 focus:ring-[#8A1538] outline-none text-right"
                        />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-right">
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-gray-600 block">{isAr ? 'البريد الإلكتروني للوزارة *' : 'Official MOL Email *'}</label>
                          <input 
                            type="email" 
                            required 
                            placeholder="username@mol.gov.qa"
                            value={regEmail}
                            onChange={(e) => setRegEmail(e.target.value.trim())}
                            className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs focus:border-[#8A1538] focus:ring-1 focus:ring-[#8A1538] outline-none text-right font-sans"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-gray-600 block">{isAr ? 'رقم الهاتف الجوال القطري *' : 'Qatar Mobile Number *'}</label>
                          <input 
                            type="text" 
                            required 
                            placeholder="e.g. 55667788"
                            value={regMobile}
                            onChange={(e) => setRegMobile(e.target.value.trim())}
                            className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs focus:border-[#8A1538] focus:ring-1 focus:ring-[#8A1538] outline-none text-right font-sans"
                          />
                        </div>
                      </div>

                      <div className="space-y-1 text-right">
                        <label className="text-xs font-bold text-gray-600 block">{isAr ? 'الإدارة المعنية المنتسب إليها' : 'Assigned Department'}</label>
                        <select 
                          value={regDept}
                          onChange={(e) => setRegDept(e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs focus:border-[#8A1538] focus:ring-1 focus:ring-[#8A1538] outline-none text-right"
                        >
                          <option value="إدارة السلامة والصحة المهنية">{isAr ? 'إدارة السلامة والصحة المهنية' : 'Occupational Safety Department'}</option>
                          <option value="إدارة الأمن والسلامة">{isAr ? 'إدارة الأمن والسلامة' : 'Safety and Security Department'}</option>
                          <option value="إدارة النظم والمعلومات">{isAr ? 'إدارة النظم والمعلومات' : 'Systems and Information Department'}</option>
                          <option value="قسم الخدمات الإدارية">{isAr ? 'قسم الخدمات الإدارية' : 'Administrative Services Section'}</option>
                        </select>
                      </div>

                      <button 
                        type="submit" 
                        className="w-full bg-[#8A1538] hover:bg-[#5E0E26] text-white text-xs font-bold py-2.5 rounded-xl cursor-pointer transition shadow-md"
                      >
                        ✅ {isAr ? 'تأكيد وإنشاء الحساب' : 'Create Host Account'}
                      </button>

                      <div className="text-center pt-2">
                        <button 
                          type="button"
                          onClick={() => { setIsRegistering(false); setRegError(''); }}
                          className="text-[#8A1538] hover:underline text-xs font-bold"
                        >
                          {isAr ? '⬅️ العودة لتسجيل الدخول كمسؤول أو أمن' : 'Back to standard Sign In'}
                        </button>
                      </div>
                    </form>
                  ) : (
                    // Standard Login Form
                    <form onSubmit={handleLogin} className="space-y-4">
                      <div className="text-right">
                        <h3 className="text-xl font-extrabold text-[#50061C]">{isAr ? 'تسجيل الدخول' : 'Sign In'}</h3>
                        <p className="text-xs text-gray-400 mt-1">{isAr ? 'الرجاء إدخال بيانات حسابك المعتمد لولوج النظام' : 'Sign in using your certified Ministry credentials.'}</p>
                      </div>

                      {loginError && (
                        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl text-right">
                          ⚠️ {loginError}
                        </div>
                      )}

                      <div className="space-y-1 text-right">
                        <label className="text-xs font-bold text-gray-600 block">{isAr ? 'اسم المستخدم' : 'Username'}</label>
                        <div className="relative">
                          <input 
                            type="text" 
                            required 
                            placeholder="e.g. manager"
                            value={loginUsername}
                            onChange={(e) => setLoginUsername(e.target.value.toLowerCase().trim())}
                            className="w-full bg-white border border-gray-200 rounded-xl pr-10 pl-3 py-2.5 text-xs focus:border-[#8A1538] focus:ring-1 focus:ring-[#8A1538] outline-none text-right font-sans"
                          />
                          <UserCircle className="w-4 h-4 text-gray-400 absolute top-3 right-3" />
                        </div>
                      </div>

                      <div className="space-y-1 text-right">
                        <label className="text-xs font-bold text-gray-600 block">{isAr ? 'كلمة المرور' : 'Password'}</label>
                        <div className="relative">
                          <input 
                            type="password" 
                            required 
                            placeholder="••••••••"
                            value={loginPassword}
                            onChange={(e) => setLoginPassword(e.target.value)}
                            className="w-full bg-white border border-gray-200 rounded-xl pr-10 pl-3 py-2.5 text-xs focus:border-[#8A1538] focus:ring-1 focus:ring-[#8A1538] outline-none text-right font-sans"
                          />
                          <Lock className="w-4 h-4 text-gray-400 absolute top-3 right-3" />
                        </div>
                      </div>

                      <button 
                        type="submit" 
                        className="w-full bg-[#8A1538] hover:bg-[#5E0E26] text-white text-xs font-bold py-2.5 rounded-xl cursor-pointer transition shadow-md"
                      >
                        🔑 {isAr ? 'تسجيل الدخول الآمن' : 'Secure Sign In'}
                      </button>

                      {/* Evaluators Helper Chips */}
                      <div className="pt-4 border-t border-gray-100 flex flex-wrap gap-2 justify-center">
                        <span className="text-[10px] text-gray-400 w-full text-center block mb-1">
                          {isAr ? 'نقرة سريعة لدخول المقيمين (للتجربة):' : 'Demo evaluation accounts:'}
                        </span>
                        <button type="button" onClick={() => handleDemoLogin('admin', 'admin123')} className="px-3 py-1.5 bg-gray-50 border border-gray-200 text-gray-600 rounded-lg text-[10px] font-bold hover:bg-gray-100 transition shadow-sm">👑 Admin</button>
                        <button type="button" onClick={() => handleDemoLogin('security', 'sec123')} className="px-3 py-1.5 bg-gray-50 border border-gray-200 text-gray-600 rounded-lg text-[10px] font-bold hover:bg-gray-100 transition shadow-sm">🛡️ Security</button>
                        <button type="button" onClick={() => handleDemoLogin('host', 'host123')} className="px-3 py-1.5 bg-gray-50 border border-gray-200 text-gray-600 rounded-lg text-[10px] font-bold hover:bg-gray-100 transition shadow-sm">👨‍💼 Host/Employee</button>
                      </div>

                      <div className="text-center pt-2">
                        <button 
                          type="button"
                          onClick={() => { setIsRegistering(true); setLoginError(''); }}
                          className="text-[#8A1538] hover:underline text-xs font-bold"
                        >
                          {isAr ? '✨ مستخدم مستضيف جديد؟ أنشئ حسابك هنا' : 'New host employee? Create an account'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          </div>
        </main>

        {/* Footer info */}
        <footer className="max-w-7xl w-full mx-auto pt-6 border-t border-gray-100 flex flex-col md:flex-row items-center justify-between text-gray-400 text-[11px] font-medium font-sans">
          <span>{isAr ? 'بوابة تصاريح مواقف وزارة العمل - دولة قطر' : 'Ministry of Labour VIP Parking Gate - Doha, Qatar'}</span>
          <span>{isAr ? 'جميع المعاملات والعمليات مشفرة وخاضعة لرقابة وتدقيق الأمن الرقمي.' : 'All connections and transactions are audited and encrypted.'}</span>
        </footer>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col overflow-hidden font-sans antialiased bg-[#FAF8F5] print:hidden" style={{ direction: isAr ? 'rtl' : 'ltr' }}>
      
      {/* Main App Content Area */}
      <div className="flex-1 flex overflow-hidden relative">
        
        {/* Mobile Sidebar Backdrop */}
        {isSidebarOpen && (
          <div 
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-30 lg:hidden"
            onClick={() => setIsSidebarOpen(false)}
          />
        )}

        {/* 1. GOVERNMENT SIDEBAR */}
        <aside className={`w-64 bg-[#700B2B] text-white flex flex-col flex-shrink-0 select-none z-40 h-full border-l border-[#5C0924] shadow-xl absolute lg:relative transition-transform duration-300 ${isSidebarOpen ? 'translate-x-0' : (isAr ? 'translate-x-full lg:translate-x-0' : '-translate-x-full lg:translate-x-0')}`}>

          
          {/* Top Qatar Identity Logo & Crest */}
          <div className="p-4 flex flex-col items-center border-b border-[#5C0924]">
            <div className="bg-white rounded-[20px] p-4 w-full flex flex-col items-center justify-center text-center shadow-lg border border-[#E8D9BB]/40">
              <div className="flex items-center justify-center">
                {settings.logo ? (
                  <img 
                    src={settings.logo} 
                    alt="Custom Logo" 
                    className="max-h-[100px] w-auto max-w-full object-contain block" 
                    referrerPolicy="no-referrer" 
                  />
                ) : (
                  <svg className="w-16 h-16 text-[#8A1538]" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="50" cy="50" r="48" stroke="#B8945A" strokeWidth="2" fill="#FAF8F5" />
                    <circle cx="50" cy="50" r="44" stroke="#8A1538" strokeWidth="0.75" fill="none" strokeDasharray="3 2" />
                    
                    <path d="M25 65 C 35 62, 40 68, 50 65 C 60 62, 65 68, 75 65 L 75 75 L 25 75 Z" fill="#B8945A" opacity="0.3" />
                    <path d="M22 69 C 32 67, 38 72, 48 69 C 58 67, 63 72, 78 69 L 78 78 L 22 78 Z" fill="#8A1538" opacity="0.8" />
                    
                    <path d="M 45 64 L 62 64 L 59 69 L 47 69 Z" fill="#8A1538" />
                    <path d="M 57 64 L 57 45 C 57 45, 66 52, 57 60 Z" fill="#B8945A" />
                    
                    <path d="M 38 65 L 40 45 L 42 65 Z" fill="#8A1538" />
                    <path d="M 40 45 Q 32 40, 28 44" stroke="#B8945A" strokeWidth="2" strokeLinecap="round" />
                    <path d="M 40 45 Q 34 35, 33 39" stroke="#B8945A" strokeWidth="2" strokeLinecap="round" />
                    <path d="M 40 45 Q 40 32, 40 36" stroke="#B8945A" strokeWidth="2" strokeLinecap="round" />
                    <path d="M 40 45 Q 46 35, 47 39" stroke="#B8945A" strokeWidth="2" strokeLinecap="round" />
                    <path d="M 40 45 Q 48 40, 52 44" stroke="#B8945A" strokeWidth="2" strokeLinecap="round" />

                    <path d="M 33 60 C 40 50, 48 48, 55 52 L 53 55 C 47 52, 41 53, 35 62 Z" fill="#8A1538" />
                    <path d="M 67 60 C 60 50, 52 48, 45 52 L 47 55 C 53 52, 59 53, 65 62 Z" fill="#8A1538" />
                    <circle cx="32" cy="61" r="2" fill="#B8945A" />
                    <rect x="31" y="58" width="2" height="5" transform="rotate(45 32 61)" fill="#B8945A" />
                    <circle cx="68" cy="61" r="2" fill="#B8945A" />
                    <rect x="67" y="58" width="2" height="5" transform="rotate(-45 68 61)" fill="#B8945A" />
                  </svg>
                )}
              </div>
              {!settings.logo && (
                <>
                  <div className="text-[#8A1538] font-sans font-extrabold text-[12px] uppercase tracking-wide leading-tight mt-1">
                    {settings.orgName || (isAr ? 'وزارة العمل' : 'Ministry of Labour')}
                  </div>
                  <div className="text-gray-400 font-sans text-[9px] uppercase tracking-wider mt-0.5 font-bold">
                    {settings.orgNameEn || 'Ministry of Labour'}
                  </div>
                </>
              )}
            </div>
            
            <div className="text-center mt-3">
              <div className="text-white font-sans font-extrabold text-[15px] leading-tight tracking-wide">
                {isAr 
                  ? (settings.orgName ? `مواقف ${settings.orgName}` : 'مواقف وزارة العمل')
                  : (settings.orgNameEn ? `${settings.orgNameEn} Parking` : 'MOL Visitor Parking')
                }
              </div>
              <div className="text-[#D9C39E] font-sans text-[11px] mt-0.5 font-medium opacity-90">
                {settings.orgSub || (isAr ? 'بوابة إدارة وحجز المواقف' : 'Parking Portal')}
              </div>
            </div>
          </div>

          {/* Navigation items scrolling container */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
            
            {/* Category: MAIN */}
            <div className="space-y-1.5">
              <span className="text-[10px] text-[#E6C6D0]/70 font-bold block px-3 mb-2 uppercase tracking-widest text-right">
                {isAr ? 'الرئيسية' : 'MAIN'}
              </span>
              
              {/* Dashboard */}
              {user?.role !== 'host' && (
                <button 
                  onClick={() => { setIsSidebarOpen(false); setActiveView('dashboard'); setSelectedRequestId(null); setClonedRequest(null); }}
                  className={`w-full flex items-center justify-between px-4 py-2.5 rounded-2xl text-[13px] font-bold transition duration-150 cursor-pointer select-none ${
                    activeView === 'dashboard' 
                      ? 'bg-white text-[#700B2B] shadow-md shadow-black/10' 
                      : 'text-white/90 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <LayoutDashboard className={`w-4 h-4 flex-shrink-0 ${activeView === 'dashboard' ? 'text-[#700B2B]' : 'text-sky-300'}`} />
                    <span>{isAr ? 'لوحة التحكم' : 'Dashboard'}</span>
                  </div>
                  <div /> {/* Placeholder for badge spacing */}
                </button>
              )}

              {/* New Request */}
              <button 
                onClick={() => { setIsSidebarOpen(false); setActiveView('new'); setSelectedRequestId(null); setClonedRequest(null); }}
                className={`w-full flex items-center justify-between px-4 py-2.5 rounded-2xl text-[13px] font-bold transition duration-150 cursor-pointer select-none ${
                  activeView === 'new' 
                    ? 'bg-white text-[#700B2B] shadow-md shadow-black/10' 
                    : 'text-white/90 hover:bg-white/5 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Plus className={`w-4 h-4 flex-shrink-0 ${activeView === 'new' ? 'text-[#700B2B]' : 'text-purple-300'}`} />
                  <span>{isAr ? 'طلب حجز جديد' : 'New Request'}</span>
                </div>
                <div /> {/* Placeholder for badge spacing */}
              </button>
            </div>

            {/* Category: OPERATIONS */}
            <div className="space-y-1.5">
              <span className="text-[10px] text-[#E6C6D0]/70 font-bold block px-3 mb-2 uppercase tracking-widest text-right">
                {isAr ? 'العمليات' : 'OPERATIONS'}
              </span>

              {/* Requests Log */}
              <button 
                onClick={() => { setIsSidebarOpen(false); setActiveView('requests'); setSelectedRequestId(null); }}
                className={`w-full flex items-center justify-between px-4 py-2.5 rounded-2xl text-[13px] font-bold transition duration-150 cursor-pointer select-none ${
                  activeView === 'requests' 
                    ? 'bg-white text-[#700B2B] shadow-md shadow-black/10' 
                    : 'text-white/90 hover:bg-white/5 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3">
                  <ClipboardList className={`w-4 h-4 flex-shrink-0 ${activeView === 'requests' ? 'text-[#700B2B]' : 'text-pink-300'}`} />
                  <span>{user?.role === 'host' ? (isAr ? 'سجل طلباتي' : 'My Requests Log') : (isAr ? 'سجل الطلبات' : 'Requests Log')}</span>
                </div>
                <span className={`font-sans rounded-full text-[10px] w-5 h-5 flex items-center justify-center font-bold shadow-xs ${activeView === 'requests' ? 'bg-[#700B2B] text-white' : 'bg-[#B8945A] text-[#700B2B]'}`}>
                  {user?.role === 'host' ? requests.filter(r => r.ownerUsername === user?.username).length : requests.length}
                </span>
              </button>

              {/* Approvals */}
              {(user?.role === 'admin' || user?.role === 'security') && (
                <button 
                  onClick={() => { setIsSidebarOpen(false); setActiveView('approvals'); setSelectedRequestId(null); }}
                  className={`w-full flex items-center justify-between px-4 py-2.5 rounded-2xl text-[13px] font-bold transition duration-150 cursor-pointer select-none ${
                    activeView === 'approvals' 
                      ? 'bg-white text-[#700B2B] shadow-md shadow-black/10' 
                      : 'text-white/90 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <CheckSquare className={`w-4 h-4 flex-shrink-0 ${activeView === 'approvals' ? 'text-[#700B2B]' : 'text-emerald-300'}`} />
                    <span>{isAr ? 'الموافقات' : 'Approvals'}</span>
                  </div>
                  <span className={`font-sans rounded-full text-[10px] w-5 h-5 flex items-center justify-center font-bold shadow-xs ${activeView === 'approvals' ? 'bg-[#700B2B] text-white' : 'bg-[#B8945A] text-[#700B2B]'}`}>
                    {requests.filter(r => r.status === 'submitted' || r.status === 'endorsed').length}
                  </span>
                </button>
              )}

              {/* Parking Map */}
              {user?.role !== 'host' && (
                <button 
                  onClick={() => { setIsSidebarOpen(false); setActiveView('map'); setSelectedRequestId(null); }}
                  className={`w-full flex items-center justify-between px-4 py-2.5 rounded-2xl text-[13px] font-bold transition duration-150 cursor-pointer select-none ${
                    activeView === 'map' 
                      ? 'bg-white text-[#700B2B] shadow-md shadow-black/10' 
                      : 'text-white/90 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Map className={`w-4 h-4 flex-shrink-0 ${activeView === 'map' ? 'text-[#700B2B]' : 'text-amber-300'}`} />
                    <span>{isAr ? 'مخطط المواقف' : 'Parking Map'}</span>
                  </div>
                  <div />
                </button>
              )}

              {/* Gate Security */}
              {(user?.role === 'admin' || user?.role === 'security') && (
                <button 
                  onClick={() => { setIsSidebarOpen(false); setActiveView('gate'); setSelectedRequestId(null); }}
                  className={`w-full flex items-center justify-between px-4 py-2.5 rounded-2xl text-[13px] font-bold transition duration-150 cursor-pointer select-none ${
                    activeView === 'gate' 
                      ? 'bg-white text-[#700B2B] shadow-md shadow-black/10' 
                      : 'text-white/90 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Shield className={`w-4 h-4 flex-shrink-0 ${activeView === 'gate' ? 'text-[#700B2B]' : 'text-cyan-300'}`} />
                    <span>{isAr ? 'بوابة الأمن' : 'Security Gate'}</span>
                  </div>
                  <div />
                </button>
              )}

              {/* Reports */}
              {user?.role !== 'host' && (
                <button 
                  onClick={() => { setIsSidebarOpen(false); setActiveView('reports'); setSelectedRequestId(null); }}
                  className={`w-full flex items-center justify-between px-4 py-2.5 rounded-2xl text-[13px] font-bold transition duration-150 cursor-pointer select-none ${
                    activeView === 'reports' 
                      ? 'bg-white text-[#700B2B] shadow-md shadow-black/10' 
                      : 'text-white/90 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <BarChart3 className={`w-4 h-4 flex-shrink-0 ${activeView === 'reports' ? 'text-[#700B2B]' : 'text-rose-300'}`} />
                    <span>{isAr ? 'التقارير' : 'Reports'}</span>
                  </div>
                  <div />
                </button>
              )}
            </div>

            {/* Category: ADMINISTRATION */}
            {user?.role !== 'host' && (
              <div className="space-y-1.5">
                <span className="text-[10px] text-[#E6C6D0]/70 font-bold block px-3 mb-2 uppercase tracking-widest text-right">
                  {isAr ? 'الإدارة' : 'ADMINISTRATION'}
                </span>

                {/* Settings */}
                {user?.role === 'admin' && (
                  <button 
                    onClick={() => { setIsSidebarOpen(false); setActiveView('settings'); setSelectedRequestId(null); }}
                    className={`w-full flex items-center justify-between px-4 py-2.5 rounded-2xl text-[13px] font-bold transition duration-150 cursor-pointer select-none ${
                      activeView === 'settings' 
                        ? 'bg-white text-[#700B2B] shadow-md shadow-black/10' 
                        : 'text-white/90 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <SettingsIcon className={`w-4 h-4 flex-shrink-0 ${activeView === 'settings' ? 'text-[#700B2B]' : 'text-slate-300'}`} />
                      <span>{isAr ? 'الإعدادات' : 'Settings'}</span>
                    </div>
                    <div />
                  </button>
                )}
              </div>
            )}

            {/* Profile */}
            {user && (
              <div className="space-y-1.5 pt-1">
                <button 
                  onClick={() => { setIsSidebarOpen(false); setActiveView('profile'); setSelectedRequestId(null); }}
                  className={`w-full flex items-center justify-between px-4 py-2.5 rounded-2xl text-[13px] font-bold transition duration-150 cursor-pointer select-none ${
                    activeView === 'profile' 
                      ? 'bg-white text-[#700B2B] shadow-md shadow-black/10' 
                      : 'text-white/90 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <UserCircle className={`w-4 h-4 flex-shrink-0 ${activeView === 'profile' ? 'text-[#700B2B]' : 'text-purple-300'}`} />
                    <span>{isAr ? 'ملفي الشخصي' : 'My Profile'}</span>
                  </div>
                  <div />
                </button>
              </div>
            )}

            {/* Quick Demo Switcher Panel */}
            {!user && (
              <div className="pt-4 border-t border-[#801435]/60 space-y-2">
                <span className="text-[9.5px] text-[#D9C39E] font-bold block text-center uppercase tracking-wider opacity-90">
                  💡 {isAr ? 'مبدل الأدوار التجريبي' : 'EVALUATION SWITCHER'}
                </span>
                <div className="grid grid-cols-1 gap-1.5">
                  <button 
                    onClick={() => handleQuickLogin('host')}
                    className="bg-white/10 hover:bg-white/15 text-white text-[11px] font-bold py-2 px-3 rounded-xl cursor-pointer transition text-center"
                  >
                    {isAr ? '👤 موظف مستضيف' : 'Host Official'}
                  </button>
                  <button 
                    onClick={() => handleQuickLogin('admin')}
                    className="bg-[#B8945A]/20 hover:bg-[#B8945A]/35 text-[#D9C39E] text-[11px] font-bold py-2 px-3 rounded-xl cursor-pointer transition text-center"
                  >
                    {isAr ? '🏛️ رئيس قسم الخدمات' : 'General Admin'}
                  </button>
                  <button 
                    onClick={() => handleQuickLogin('security')}
                    className="bg-emerald-500/10 hover:bg-emerald-500/15 text-emerald-300 text-[11px] font-bold py-2 px-3 rounded-xl cursor-pointer transition text-center"
                  >
                    {isAr ? '👮 ضابط الأمن' : 'Security Officer'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Sidebar Footer with system versions and user actions */}
          <div className="p-4 border-t border-[#801435]/60 bg-[#5C0924] flex flex-col gap-2">
            {user ? (
              <button 
                onClick={() => { api.logout(); setUser(null); setIsSidebarOpen(false); setActiveView('dashboard'); }}
                className="w-full flex items-center justify-center gap-2 bg-rose-950/40 hover:bg-rose-950/60 text-rose-200 hover:text-white rounded-xl text-xs font-bold py-2.5 px-3 transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t('logout', lang)}</span>
              </button>
            ) : (
              <div className="text-center py-1">
                <span className="text-[10px] text-[#C5A880] font-semibold block">{isAr ? 'الاستعراض العام' : 'Public Browsing'}</span>
              </div>
            )}
            <span className="text-[9.5px] text-[#C5A880]/60 text-center font-sans">
              {t('footer_ver', lang)}
            </span>
          </div>
        </aside>

      {/* 2. MAIN COLUMN AREA */}
      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0">
        
        {/* Dynamic Navigation Top Header */}
        <header className="bg-white border-b border-[#E8E1D3] px-4 md:px-8 py-4 flex items-center justify-between flex-shrink-0 shadow-xs z-20">
          
          {/* Breadcrumbs and titles */}
          <div className="flex items-center gap-3 text-right min-w-0">
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className="lg:hidden p-2 -ms-2 text-[#50061C] flex-shrink-0 hover:bg-gray-100 rounded-lg"
            >
              <Menu className="w-6 h-6" />
            </button>
            <div className="min-w-0">
              <h1 className="font-sans font-extrabold text-lg sm:text-xl text-[#50061C] truncate">
              {activeView === 'dashboard' && t('t_dashboard', lang)}
              {activeView === 'new' && t('t_new', lang)}
              {activeView === 'requests' && t('t_requests', lang)}
              {activeView === 'approvals' && t('t_approvals', lang)}
              {activeView === 'map' && t('t_map', lang)}
              {activeView === 'gate' && t('t_security', lang)}
              {activeView === 'reports' && t('t_reports', lang)}
              {activeView === 'settings' && t('t_settings', lang)}
              {activeView === 'profile' && t('prof_title', lang)}
            </h1>
            <p className="text-[11px] text-gray-400 mt-0.5 font-sans truncate hidden sm:block">
              {activeView === 'dashboard' && t('s_dashboard', lang)}
              {activeView === 'new' && t('s_new', lang)}
              {activeView === 'requests' && t('s_requests', lang)}
              {activeView === 'approvals' && t('s_approvals', lang)}
              {activeView === 'map' && t('s_map', lang)}
              {activeView === 'gate' && t('s_security', lang)}
              {activeView === 'reports' && t('s_reports', lang)}
              {activeView === 'settings' && t('s_settings', lang)}
              {activeView === 'profile' && (isAr ? 'إدارة تفاصيل الحساب وكلمات المرور الخاصة بك' : 'Manage your MOL account credentials')}
            </p>
            </div>
          </div>

          {/* Quick Access Utility Actions */}
          <div className="flex items-center gap-2 md:gap-4">
            
            {/* Dev Mode Role Switcher */}
            {authMode === 'open' && user && (
              <div className="hidden lg:flex items-center gap-1.5 bg-[#50061C]/5 border border-[#50061C]/10 p-1 rounded-xl">
                <span className="text-[10px] text-[#50061C] font-extrabold px-2">
                  {isAr ? 'التبديل السريع:' : 'Quick Switch:'}
                </span>
                <button
                  onClick={() => handleDevLogin('host')}
                  className={`text-[10px] font-bold py-1 px-2 rounded-lg transition cursor-pointer ${user.role === 'host' ? 'bg-[#8A1538] text-white shadow-2xs' : 'text-gray-600 hover:bg-gray-100'}`}
                >
                  {isAr ? '👤 مستضيف' : 'Host'}
                </button>
                <button
                  onClick={() => handleDevLogin('admin')}
                  className={`text-[10px] font-bold py-1 px-2 rounded-lg transition cursor-pointer ${user.role === 'admin' ? 'bg-[#8A1538] text-white shadow-2xs' : 'text-gray-600 hover:bg-gray-100'}`}
                >
                  {isAr ? '🏛️ إدارة' : 'Admin'}
                </button>
                <button
                  onClick={() => handleDevLogin('security')}
                  className={`text-[10px] font-bold py-1 px-2 rounded-lg transition cursor-pointer ${user.role === 'security' ? 'bg-[#8A1538] text-white shadow-2xs' : 'text-gray-600 hover:bg-gray-100'}`}
                >
                  {isAr ? '👮 أمن' : 'Security'}
                </button>
              </div>
            )}

            {/* Language Switch Button */}
            <button 
              onClick={() => setLang(l => l === 'ar' ? 'en' : 'ar')}
              className="bg-[#FAF8F5] hover:bg-[#E8E1D3]/40 border border-[#E8E1D3] text-gray-700 text-xs font-extrabold py-2 px-3 rounded-xl transition cursor-pointer flex items-center gap-1.5 shadow-3xs"
            >
              <Globe className="w-3.5 h-3.5 text-[#B8945A]" />
              <span>{isAr ? 'English' : 'العربية'}</span>
            </button>

            {/* Notification Bell with Badge dropdown placeholder */}
            <div className="relative group">
              <button className="p-2.5 bg-[#FAF8F5] hover:bg-[#E8E1D3]/40 rounded-xl border border-[#E8E1D3] transition text-gray-600 cursor-pointer shadow-3xs relative">
                <Bell className="w-4 h-4 text-gray-600" />
                {notifications.filter(n => !n.read).length > 0 && (
                  <span className="absolute -top-1 -right-1 bg-rose-600 w-2.5 h-2.5 rounded-full border border-white animate-pulse" />
                )}
              </button>
              
              {/* Notification hover dropdown panel */}
              <div className="hidden group-hover:block absolute left-0 rtl:right-0 mt-2 w-72 bg-white border border-[#E8E1D3] rounded-[18px] shadow-xl p-4 z-50 text-right">
                <div className="flex items-center justify-between border-b border-gray-100 pb-2 mb-2">
                  <span className="text-xs font-bold text-gray-800">{t('notif_title', lang)}</span>
                  {notifications.filter(n => !n.read).length > 0 && (
                    <button 
                      onClick={async () => {
                        await api.markNotificationsRead(notifications.map(n => n.id));
                        await refreshData();
                      }}
                      className="text-[10px] text-[#8A1538] font-bold hover:underline"
                    >
                      {t('notif_mark', lang)}
                    </button>
                  )}
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {notifications.length > 0 ? (
                    notifications.slice(0, 5).map(n => (
                      <div key={n.id} className={`text-[11px] p-2 rounded-lg border leading-tight ${n.read ? 'bg-gray-50 border-gray-100 text-gray-500' : 'bg-amber-50/50 border-amber-100 text-gray-800'}`}>
                        {n.message}
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-4 text-xs text-gray-400">{t('notif_empty', lang)}</div>
                  )}
                </div>
              </div>
            </div>

            {/* Logged in User Pill Profile Panel */}
            {user ? (
              <button 
                onClick={() => setActiveView('profile')}
                className="flex items-center gap-2.5 bg-[#50061C]/5 hover:bg-[#50061C]/10 border border-[#50061C]/15 py-1.5 px-3 rounded-xl transition cursor-pointer shadow-3xs text-right"
              >
                <div className="hidden md:block">
                  <div className="text-xs font-extrabold text-gray-900 leading-none">{user.name}</div>
                  <div className="text-[9.5px] text-[#B8945A] font-bold mt-1 leading-none uppercase tracking-wide">
                    {user.role === 'admin' ? t('roleAdminName', lang) || 'مسؤول النظام' : t('role_' + user.role, lang)}
                  </div>
                </div>
                <div className="w-8 h-8 rounded-xl bg-[#50061C] text-white flex items-center justify-center font-bold text-xs shadow-xs font-sans">
                  {user.name ? user.name.split(' ')[0].charAt(0) : user.username.charAt(0).toUpperCase()}
                </div>
              </button>
            ) : (
              <span className="text-xs text-gray-500 font-bold bg-[#FAF8F5] border border-gray-200 px-3 py-2 rounded-xl flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-gray-400" />
                <span>{isAr ? 'وضع الاستعراض العام' : 'Public Access'}</span>
              </span>
            )}
          </div>

        </header>

        {/* 3. SCROLLABLE VIEWPORT CONTAINER */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-8">
          
          {/* Main content rendering */}
          {activeView === 'dashboard' && (
            <Dashboard 
              requests={requests}
              settings={settings}
              role={user?.role || 'public'}
              username={user?.username || ''}
              lang={lang}
              onNavigate={setActiveView}
              onSelectRequest={setSelectedRequestId}
              spotGroups={settings.spotGroups || []}
            />
          )}

          {activeView === 'new' && (
            <RequestForm 
              settings={settings}
              profile={user}
              lang={lang}
              onSubmit={handleRequestSubmit}
              onNavigate={setActiveView}
              spotGroups={settings.spotGroups || []}
              initialData={clonedRequest}
            />
          )}

          {activeView === 'requests' && (
            <RequestHistory 
              requests={requests}
              settings={settings}
              role={user?.role || 'public'}
              username={user?.username || ''}
              lang={lang}
              onSelectRequest={setSelectedRequestId}
              onNavigate={setActiveView}
              onBulkAction={handleBulkAction}
              onExportExcel={handleExportExcel}
              onExportCSV={handleExportCSV}
            />
          )}

          {activeView === 'map' && (
            <ParkingMap 
              requests={requests}
              settings={settings}
              role={user?.role || 'public'}
              lang={lang}
              onUpdateSettings={handleSaveSettings}
              onSelectRequest={setSelectedRequestId}
              onAutoAssign={handleAutoAllocate}
              spotGroups={settings.spotGroups || []}
            />
          )}

          {activeView === 'gate' && (
            <SecurityGate 
              requests={requests}
              settings={settings}
              lang={lang}
              onSelectRequest={setSelectedRequestId}
              onGateAction={handleGateAction}
              spotGroups={settings.spotGroups || []}
            />
          )}

          {activeView === 'approvals' && (
            <Approvals 
              requests={requests}
              settings={settings}
              role={user?.role || 'public'}
              username={user?.username || ''}
              lang={lang}
              onSelectRequest={setSelectedRequestId}
            />
          )}

          {activeView === 'reports' && (
            <Reports 
              requests={requests}
              settings={settings}
              lang={lang}
            />
          )}

          {activeView === 'settings' && user?.role === 'admin' && (
            <SettingsPanel 
              settings={settings}
              logs={logs}
              userList={userList}
              lang={lang}
              onSaveSettings={handleSaveSettings}
              onResetSystem={async () => {
                try {
                  const actorName = user?.name || user?.username || 'Admin';
                  await api.resetSystem(actorName);
                  await refreshData();
                  alert(isAr ? 'تمت إعادة ضبط النظام بالكامل بنجاح' : 'System successfully reset to default parameters.');
                } catch (e: any) {
                  alert(isAr ? `فشل إعادة ضبط النظام: ${e.message}` : `Failed to reset system: ${e.message}`);
                }
              }}
              refreshData={refreshData}
            />
          )}

          {activeView === 'profile' && user && (
            <Profile
              user={user}
              lang={lang}
              onUpdateUser={setUser}
            />
          )}
        </main>
      </div>

      {/* Detail Request Inspector Modal (Permit details, quick decision gates, allocations) */}
      {currentInspectRequest && (() => {
        const getStatusBadge = (status: string) => {
          switch (status) {
            case 'submitted':
              return (
                <span className="bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-full px-3 py-1 font-bold text-xs font-sans">
                  {isAr ? 'قيد المراجعة' : 'Pending Review'}
                </span>
              );
            case 'endorsed':
              return (
                <span className="bg-blue-500/20 text-blue-300 border border-blue-500/30 rounded-full px-3 py-1 font-bold text-xs font-sans">
                  {isAr ? 'معتمد - بانتظار الموقف' : 'Endorsed - Pending Spot'}
                </span>
              );
            case 'reserved':
              return (
                <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-full px-3 py-1 font-bold text-xs font-sans">
                  {isAr ? 'مسموح بالدخول' : 'Permitted Entry'}
                </span>
              );
            case 'rejected':
              return (
                <span className="bg-rose-500/20 text-rose-300 border border-rose-500/30 rounded-full px-3 py-1 font-bold text-xs font-sans">
                  {isAr ? 'مرفوض' : 'Rejected'}
                </span>
              );
            default:
              return (
                <span className="bg-gray-500/20 text-gray-300 border border-gray-500/30 rounded-full px-3 py-1 font-bold text-xs font-sans">
                  {status}
                </span>
              );
          }
        };

        const handleAddToCalendar = (req: VisitorRequest) => {
          const title = `زيارة - ${req.entity}`;
          const description = `موقف محجوز: ${req.spots.join(', ') || req.spot || '—'}. مستضيف: ${req.host.name}`;
          const location = req.location || 'مبنى الوزارة';
          
          const dateStr = req.date.replace(/-/g, ''); // YYYYMMDD
          const start = `${dateStr}T${req.from.replace(/:/g, '')}00`;
          const end = `${dateStr}T${req.to.replace(/:/g, '')}00`;

          const icsContent = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//MOL Qatar//Visitor Parking//AR',
            'BEGIN:VEVENT',
            `UID:${req.id}-${Date.now()}@mol.gov.qa`,
            `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`,
            `DTSTART:${start}`,
            `DTEND:${end}`,
            `SUMMARY:${title}`,
            `DESCRIPTION:${description}`,
            `LOCATION:${location}`,
            'END:VEVENT',
            'END:VCALENDAR'
          ].join('\r\n');

          const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8;' });
          const link = document.createElement('a');
          link.href = URL.createObjectURL(blob);
          link.setAttribute('download', `visit_permit_${req.id}.ics`);
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        };

        const handleShare = async (req: VisitorRequest, idx?: number) => {
          const key = `share-${idx ?? 'all'}`;
          setPermitBusy(key);
          try {
            const shareText =
              `تصريح موقف زوّار رسمي — ${settings.orgName || 'وزارة العمل'}\n` +
              `الجهة: ${req.entity} · التاريخ: ${req.date} (${req.from}-${req.to})`;
            if (typeof idx === 'number') {
              await sharePermitImage({ request: req, settings, lang, pairingIndex: idx, text: shareText });
            } else {
              await shareAllPermitImages({ request: req, settings, lang, text: shareText });
            }
          } catch (e: any) {
            alert(e?.message || (isAr ? 'تعذّرت المشاركة' : 'Share failed'));
          } finally { setPermitBusy(null); }
        };

        const handleSaveImage = async (req: VisitorRequest, idx?: number) => {
          const key = `save-${idx ?? 'all'}`;
          setPermitBusy(key);
          try {
            if (typeof idx === 'number') {
              await downloadPermitImage({ request: req, settings, lang, pairingIndex: idx });
            } else {
              await downloadAllPermitImages({ request: req, settings, lang });
            }
          } catch (e: any) {
            alert(e?.message || (isAr ? 'تعذّر حفظ الصورة' : 'Save failed'));
          } finally { setPermitBusy(null); }
        };

        const handlePrint = async (req: VisitorRequest, idx?: number) => {
          const key = `print-${idx ?? 'all'}`;
          setPermitBusy(key);
          try {
            if (typeof idx === 'number') {
              await printPermitImage({ request: req, settings, lang, pairingIndex: idx });
            } else {
              await printAllPermitImages({ request: req, settings, lang });
            }
          } catch (e: any) {
            alert(e?.message || (isAr ? 'تعذّرت الطباعة' : 'Print failed'));
          } finally { setPermitBusy(null); }
        };

        return (
          <div className="fixed inset-0 bg-black/75 backdrop-blur-md z-50 flex items-center justify-center p-4">
            <div 
              className="bg-[#FAF9F6] rounded-[24px] border border-[#E8D9BB] shadow-2xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden" 
              style={{ direction: isAr ? 'rtl' : 'ltr' }}
            >
              {/* Maroon Header */}
              <div className="bg-[#50061C] text-white px-6 py-4 flex items-center justify-between border-b border-[#400414] shadow-md">
                {/* Close Button on left */}
                <button 
                  onClick={() => setSelectedRequestId(null)}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center font-bold text-sm cursor-pointer transition"
                >
                  ✕
                </button>
                
                {/* Status Badge in middle */}
                <div className="flex-1 flex justify-center">
                  {getStatusBadge(currentInspectRequest.status)}
                </div>

                {/* Request ID on right */}
                <span className="font-bold text-lg font-sans text-white tracking-wide">
                  {currentInspectRequest.id}
                </span>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                
                {((currentInspectRequest.status === 'reserved' || currentInspectRequest.status === 'completed') || user?.role !== 'host') ? (
                  <>
                    {/* 1. Permit Card Representation */}
                    <div className="flex flex-col items-center justify-center bg-white border border-[#E8D9BB]/50 rounded-[22px] p-5 shadow-sm space-y-4">
                      <div className="w-full max-w-full overflow-x-auto overflow-y-hidden py-2 ltr:text-left rtl:text-right" style={{ WebkitOverflowScrolling: "touch" }}>
                        <div id="inspect-permit-card" className="min-w-[720px]">
                          <PermitCard 
                            request={currentInspectRequest} 
                            settings={settings}
                            pairingIndex={inspectPairingIndex}
                            lang={lang} 
                          />
                        </div>
                      </div>
                      
                      {/* Vehicle Switcher Tabs */}
                      {currentInspectRequest.plates.length > 1 && (
                        <div className="flex items-center justify-center gap-2 flex-wrap bg-gray-50 p-1.5 rounded-xl border border-gray-100 w-full max-w-lg">
                          {currentInspectRequest.plates.map((p, idx) => (
                            <button
                              key={idx}
                              onClick={() => setInspectPairingIndex(idx)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${inspectPairingIndex === idx ? 'bg-[#8A1538] text-white shadow-sm' : 'text-gray-600 hover:bg-gray-100'}`}
                            >
                              🚗 {currentInspectRequest.visitors[idx] || (isAr ? 'زائر' : 'Visitor')} ({p})
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* 2. Multiple Permits Section */}
                    <div className="bg-white border border-[#E8D9BB]/40 rounded-[22px] p-5 shadow-sm space-y-4">
                      <h3 className="font-bold text-sm text-[#8A1538] border-b border-gray-100 pb-2 flex items-center gap-2">
                        🎫 {isAr ? 'تصاريح متعددة - أرسل تصريح كل مركبة لصاحبها' : 'Multiple Permits - Send each vehicle permit to owner'}
                      </h3>
                      
                      <div className="space-y-3">
                        {currentInspectRequest.plates.map((plate, idx) => {
                          const visitorName = currentInspectRequest.visitors[idx] || currentInspectRequest.visitors[0] || '—';
                          const spot = currentInspectRequest.spots[idx] || currentInspectRequest.spot || '—';
                          return (
                            <div key={idx} className="bg-gray-50/50 border border-gray-100 hover:border-[#8A1538]/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition duration-150">
                              <div className="flex items-center gap-3">
                                <span className="w-7 h-7 rounded-full bg-[#8A1538] text-white flex items-center justify-center font-bold text-xs flex-shrink-0 font-sans">
                                  {idx + 1}
                                </span>
                                <div>
                                  <div className="font-bold text-gray-900 text-sm">{visitorName}</div>
                                  <div className="flex items-center gap-2 mt-1">
                                    <div className="bg-white border border-gray-300 rounded-md px-2 py-0.5 font-mono text-xs font-bold shadow-xs text-gray-800">
                                      {plate}
                                    </div>
                                    <span className="bg-pink-50 text-[#8A1538] border border-pink-100/80 rounded-md px-2 py-0.5 text-xs font-bold font-sans">
                                      {spot}
                                    </span>
                                  </div>
                                </div>
                              </div>
                              
                              <div className="flex items-center gap-2 justify-end">
                                <button onClick={() => handleShare(currentInspectRequest, idx)} disabled={permitBusy !== null}
                                  className="flex items-center gap-1 bg-white hover:bg-[#8A1538]/5 border border-gray-200 text-gray-700 hover:text-[#8A1538] hover:border-[#8A1538]/40 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer disabled:opacity-50 disabled:cursor-wait">
                                  {permitBusy === `share-${idx}` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Share2 className="w-3.5 h-3.5" />}
                                  <span>{isAr ? 'مشاركة' : 'Share'}</span>
                                </button>
                                <button onClick={() => handleSaveImage(currentInspectRequest, idx)} disabled={permitBusy !== null}
                                  className="flex items-center gap-1 bg-white hover:bg-[#8A1538]/5 border border-gray-200 text-gray-700 hover:text-[#8A1538] hover:border-[#8A1538]/40 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer disabled:opacity-50 disabled:cursor-wait">
                                  {permitBusy === `save-${idx}` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageDown className="w-3.5 h-3.5" />}
                                  <span>{isAr ? 'حفظ الصورة' : 'Save Image'}</span>
                                </button>
                                <button onClick={() => handlePrint(currentInspectRequest, idx)} disabled={permitBusy !== null}
                                  className="flex items-center gap-1 bg-white hover:bg-slate-50 border border-gray-200 text-gray-700 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer disabled:opacity-50 disabled:cursor-wait">
                                  {permitBusy === `print-${idx}` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Printer className="w-3.5 h-3.5" />}
                                  <span>{isAr ? 'طباعة' : 'Print'}</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
                        <button onClick={() => handleShare(currentInspectRequest)} disabled={permitBusy !== null}
                          className="flex items-center justify-center gap-1.5 bg-white hover:bg-slate-50 border border-gray-200 text-gray-700 py-2.5 px-3 rounded-xl text-xs font-bold transition cursor-pointer disabled:opacity-50 disabled:cursor-wait">
                          {permitBusy === 'share-all' ? <Loader2 className="w-4 h-4 animate-spin text-[#8A1538]" /> : <Share2 className="w-4 h-4 text-[#8A1538]" />}
                          <span>{isAr ? 'مشاركة الكل' : 'Share All'}</span>
                        </button>
                        <button onClick={() => handleSaveImage(currentInspectRequest)} disabled={permitBusy !== null}
                          className="flex items-center justify-center gap-1.5 bg-white hover:bg-slate-50 border border-gray-200 text-gray-700 py-2.5 px-3 rounded-xl text-xs font-bold transition cursor-pointer disabled:opacity-50 disabled:cursor-wait">
                          {permitBusy === 'save-all' ? <Loader2 className="w-4 h-4 animate-spin text-[#8A1538]" /> : <ImageDown className="w-4 h-4 text-[#8A1538]" />}
                          <span>{isAr ? 'حفظ الكل' : 'Save All'}</span>
                        </button>
                        <button onClick={() => handlePrint(currentInspectRequest)} disabled={permitBusy !== null}
                          className="flex items-center justify-center gap-1.5 bg-white hover:bg-slate-50 border border-gray-200 text-gray-700 py-2.5 px-3 rounded-xl text-xs font-bold transition cursor-pointer disabled:opacity-50 disabled:cursor-wait">
                          {permitBusy === 'print-all' ? <Loader2 className="w-4 h-4 animate-spin text-[#8A1538]" /> : <Printer className="w-4 h-4 text-[#8A1538]" />}
                          <span>{isAr ? 'طباعة الكل' : 'Print All'}</span>
                        </button>
                        <button onClick={() => handleAddToCalendar(currentInspectRequest)}
                          className="flex items-center justify-center gap-1.5 bg-white hover:bg-slate-50 border border-gray-200 text-gray-700 py-2.5 px-3 rounded-xl text-xs font-bold transition cursor-pointer">
                          <Calendar className="w-4 h-4 text-[#8A1538]" />
                          <span>{isAr ? 'التقويم' : 'Calendar'}</span>
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center bg-white border border-gray-200 rounded-[22px] p-10 text-center space-y-4 shadow-sm">
                    <div className="w-16 h-16 rounded-full bg-gray-50 flex items-center justify-center text-gray-400">
                      <Clock className="w-8 h-8" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-gray-900">
                        {isAr ? 'التصريح غير متاح بعد' : 'Permit Not Available Yet'}
                      </h3>
                      <p className="text-sm text-gray-500 mt-1 max-w-sm mx-auto">
                        {isAr 
                          ? 'لا يمكنك رؤية أو طباعة أو مشاركة التصريح حتى يتم اعتماد الطلب وتخصيص الموقف للزيارة.' 
                          : 'You cannot view, print, or share the permit until the request is approved and a parking spot is assigned.'}
                      </p>
                    </div>
                  </div>
                )}

                {/* 3. Progress / Path Workflow Stepper */}
                <div className="bg-white border border-[#E8D9BB]/40 rounded-[22px] p-5 shadow-sm space-y-4">
                  <h3 className="font-bold text-sm text-[#8A1538] border-b border-gray-100 pb-2 flex items-center gap-2">
                    🧭 {isAr ? 'مسار الطلب والاعتمادات' : 'Request Flow & Approvals'}
                  </h3>
                  
                  <div className="relative py-4">
                    <div className="absolute top-1/2 left-4 right-4 sm:left-12 sm:right-12 h-0.5 bg-gray-200 -translate-y-1/2 z-0" />
                    <div 
                      className="absolute top-1/2 left-4 sm:left-12 h-0.5 bg-emerald-500 -translate-y-1/2 z-0 transition-all duration-300"
                      style={{
                        width: currentInspectRequest.status === 'reserved' 
                          ? '100%' 
                          : currentInspectRequest.status === 'endorsed' 
                            ? '50%' 
                            : '0%'
                      }}
                    />

                    <div className="relative grid grid-cols-3 gap-2 z-10">
                      <div className="flex flex-col items-center text-center">
                        <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-xs border-2 border-white shadow-md">
                          <Check className="w-4 h-4" />
                        </div>
                        <span className="text-[11px] font-bold text-gray-800 mt-2">{isAr ? 'تقديم الموظف' : 'Submitted'}</span>
                        <span className="text-[9.5px] text-emerald-600 font-medium mt-0.5">{isAr ? 'مستضيف' : 'Host'}</span>
                      </div>

                      <div className="flex flex-col items-center text-center">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs border-2 border-white shadow-md transition-all duration-300 ${['endorsed', 'reserved'].includes(currentInspectRequest.status) ? 'bg-emerald-500 text-white' : 'bg-gray-200 text-gray-400'}`}>
                          {['endorsed', 'reserved'].includes(currentInspectRequest.status) ? <Check className="w-4 h-4" /> : '2'}
                        </div>
                        <span className="text-[11px] font-bold text-gray-800 mt-2">
                          {isAr ? 'الاعتماد (إدارة النظم والمعلومات)' : 'Endorsed (IT Dept)'}
                        </span>
                        <span className="text-[9.5px] text-gray-500 mt-0.5">
                          {['endorsed', 'reserved'].includes(currentInspectRequest.status) ? (isAr ? 'تم الاعتماد' : 'Approved') : (isAr ? 'قيد الانتظار' : 'Pending')}
                        </span>
                      </div>

                      <div className="flex flex-col items-center text-center">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs border-2 border-white shadow-md transition-all duration-300 ${currentInspectRequest.status === 'reserved' ? 'bg-emerald-500 text-white' : 'bg-gray-200 text-gray-400'}`}>
                          {currentInspectRequest.status === 'reserved' ? <Check className="w-4 h-4" /> : '3'}
                        </div>
                        <span className="text-[11px] font-bold text-gray-800 mt-2">
                          {isAr ? 'حجز الموقف وإصدار التصريح' : 'Stall Reserved & Issued'}
                        </span>
                        <span className="text-[9.5px] text-gray-500 mt-0.5">
                          {currentInspectRequest.status === 'reserved' ? (isAr ? 'تم حجز الموقف' : 'Stall Allocated') : (isAr ? 'بانتظار الحجز' : 'Awaiting Stall')}
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="text-center text-[11px] text-gray-500 bg-gray-50 py-1.5 rounded-lg border border-gray-100 font-medium">
                    {isAr ? 'تم عبر المستضيف وإصدار التصريح بنجاح' : 'Processed successfully via Host & Safety Officer'}
                  </div>
                </div>

                {/* 4. Host Employee Card */}
                <div className="bg-white border border-[#E8D9BB]/40 rounded-[22px] p-5 shadow-sm space-y-4">
                  <h3 className="font-bold text-sm text-[#8A1538] border-b border-gray-100 pb-2 flex items-center gap-2">
                    👤 {isAr ? 'الموظف المستضيف' : 'Host Employee Details'}
                  </h3>
                  
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="space-y-1">
                      <span className="text-xs text-gray-400 block">{isAr ? 'الاسم' : 'Name'}</span>
                      <span className="font-bold text-gray-800">{currentInspectRequest.host.name}</span>
                    </div>
                    <div className="space-y-1">
                      <span className="text-xs text-gray-400 block">{isAr ? 'الإدارة' : 'Department'}</span>
                      <span className="font-bold text-gray-800">{currentInspectRequest.host.dept}</span>
                    </div>
                    <div className="space-y-1">
                      <span className="text-xs text-gray-400 block">{isAr ? 'القسم' : 'Section'}</span>
                      <span className="font-bold text-gray-800">{currentInspectRequest.host.section || 'إدارة النظم والمعلومات'}</span>
                    </div>
                    <div className="space-y-1">
                      <span className="text-xs text-gray-400 block">{isAr ? 'الجوال' : 'Mobile'}</span>
                      <span className="font-bold text-gray-800 font-sans">{currentInspectRequest.host.mobile}</span>
                    </div>
                    <div className="col-span-2 space-y-1">
                      <span className="text-xs text-gray-400 block">{isAr ? 'البريد الإلكتروني' : 'Email'}</span>
                      <span className="font-bold text-gray-800 font-sans break-all">{currentInspectRequest.host.email}</span>
                    </div>
                  </div>
                </div>

                {/* 5. Visitor & Visit Details Card */}
                <div className="bg-white border border-[#E8D9BB]/40 rounded-[22px] p-5 shadow-sm space-y-4">
                  <h3 className="font-bold text-sm text-[#8A1538] border-b border-gray-100 pb-2 flex items-center gap-2">
                    🏢 {isAr ? 'الزائر والزيارة' : 'Visitor & Visit Details'}
                  </h3>
                  
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="col-span-2 space-y-1">
                      <span className="text-xs text-gray-400 block">{isAr ? 'الزوار' : 'Visitors'}</span>
                      <span className="font-bold text-gray-800">{currentInspectRequest.visitors.join('، ')}</span>
                    </div>
                    <div className="space-y-1">
                      <span className="text-xs text-gray-400 block">{isAr ? 'الجهة' : 'Entity'}</span>
                      <span className="font-bold text-gray-800">{currentInspectRequest.entity}</span>
                    </div>
                    <div className="space-y-1">
                      <span className="text-xs text-gray-400 block">{isAr ? 'فئة الزائر' : 'Visitor Category'}</span>
                      <span className="inline-flex bg-amber-50 text-[#8A1538] border border-amber-200/50 rounded-lg px-2.5 py-1 text-xs font-bold">
                        {currentInspectRequest.category === 'vip' 
                          ? (isAr ? 'كبار الشخصيات VIP' : 'VIP') 
                          : currentInspectRequest.category === 'senior'
                            ? (isAr ? 'الإدارة العليا' : 'Senior Management')
                            : (isAr ? 'زائر رسمي' : 'Official Visitor')}
                      </span>
                    </div>
                    <div className="col-span-2 space-y-1">
                      <span className="text-xs text-gray-400 block">{isAr ? 'الغرض من الزيارة' : 'Purpose'}</span>
                      <p className="text-xs text-gray-600 bg-gray-50 p-2.5 rounded-xl border border-gray-100 leading-relaxed text-right">
                        {currentInspectRequest.purpose || '—'}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <span className="text-xs text-gray-400 block">{isAr ? 'التاريخ' : 'Date'}</span>
                      <span className="font-bold text-gray-800 font-sans">{currentInspectRequest.date}</span>
                    </div>
                    <div className="space-y-1">
                      <span className="text-xs text-gray-400 block">{isAr ? 'الوقت' : 'Time'}</span>
                      <span className="font-bold text-gray-800 font-sans">{currentInspectRequest.from} – {currentInspectRequest.to}</span>
                    </div>
                    <div className="col-span-2 space-y-1">
                      <span className="text-xs text-gray-400 block">{isAr ? 'المركبات' : 'Vehicles'}</span>
                      <span className="font-bold text-gray-800 font-sans">{currentInspectRequest.plates.join('، ')}</span>
                    </div>
                    <div className="space-y-1">
                      <span className="text-xs text-gray-400 block">{isAr ? 'الأسباب' : 'Duration Mode'}</span>
                      <span className="font-bold text-gray-800 text-xs">
                        {currentInspectRequest.reasons?.fullday ? (isAr ? 'يوم كامل' : 'Full Day') : (isAr ? 'زيارة قصيرة' : 'Short Visit')}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 6. Gate / Stall Management */}
                {currentInspectRequest.status === 'reserved' && (
                  <div className="bg-white border border-[#E8D9BB]/40 rounded-[22px] p-5 shadow-sm space-y-4">
                    <h3 className="font-bold text-sm text-[#8A1538] border-b border-gray-100 pb-2 flex items-center gap-2">
                      🛡️ {isAr ? 'إدارة الموقف' : 'Stall Management & Gate Actions'}
                    </h3>
                    
                    <div className="space-y-3">
                      <div className="text-xs font-semibold text-gray-600 block bg-pink-50/50 p-2.5 rounded-xl border border-pink-100 text-right">
                        📍 {isAr ? `المواقف المحجوزة: ${currentInspectRequest.spots.join('، ') || currentInspectRequest.spot}` : `Reserved Stalls: ${currentInspectRequest.spots.join(', ') || currentInspectRequest.spot}`}
                      </div>
                      
                      <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-gray-700">
                            🚗 {isAr ? `المركبة الحالية: ${currentInspectRequest.plates[inspectPairingIndex] || currentInspectRequest.plates[0]}` : `Active Plate: ${currentInspectRequest.plates[inspectPairingIndex] || currentInspectRequest.plates[0]}`}
                          </span>
                          <span className="text-[10px] font-sans bg-gray-200 text-gray-700 rounded-md px-1.5 py-0.5">
                            Index {inspectPairingIndex + 1}/{currentInspectRequest.plates.length}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <button
                            onClick={() => handleGateAction(currentInspectRequest.id, 'gate_in', inspectPairingIndex)}
                            disabled={!!currentInspectRequest.gate?.[inspectPairingIndex]?.in}
                            className="flex items-center justify-center gap-2 bg-[#10b981] hover:bg-[#059669] disabled:opacity-55 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition shadow-sm cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>{isAr ? 'تسجيل دخول الزائر' : 'Register Check-In'}</span>
                          </button>
                          <button
                            onClick={() => handleGateAction(currentInspectRequest.id, 'gate_out', inspectPairingIndex)}
                            disabled={!currentInspectRequest.gate?.[inspectPairingIndex]?.in || !!currentInspectRequest.gate?.[inspectPairingIndex]?.out}
                            className="flex items-center justify-center gap-2 bg-white hover:bg-rose-50 border border-rose-200 text-rose-600 disabled:opacity-55 font-bold py-2.5 px-4 rounded-xl text-xs transition cursor-pointer"
                          >
                            <LogOut className="w-4 h-4" />
                            <span>{isAr ? 'إخلاء الموقف بعد المغادرة' : 'Release Stall'}</span>
                          </button>
                        </div>
                        
                        <div className="text-[10px] text-gray-500 flex justify-between font-mono pt-1">
                          <span>
                            In: {currentInspectRequest.gate?.[inspectPairingIndex]?.in 
                              ? new Date(currentInspectRequest.gate[inspectPairingIndex].in!).toLocaleTimeString(isAr ? 'ar-QA' : 'en-US', { hour: '2-digit', minute: '2-digit' }) 
                              : '—'}
                          </span>
                          <span>
                            Out: {currentInspectRequest.gate?.[inspectPairingIndex]?.out 
                              ? new Date(currentInspectRequest.gate[inspectPairingIndex].out!).toLocaleTimeString(isAr ? 'ar-QA' : 'en-US', { hour: '2-digit', minute: '2-digit' }) 
                              : '—'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 7. Decision Making & Actions Controls Section */}
                {(user?.role === 'admin' || user?.role === 'security') && (
                  <div className="bg-white border border-[#E8D9BB]/40 rounded-[22px] p-5 shadow-sm space-y-3 animate-fade-in">
                    {currentInspectRequest.status === 'submitted' && (
                      <div className="space-y-3">
                        <div className="text-xs text-gray-400 font-bold">{t('act_action', lang)} (Stage 1)</div>
                        <div className="flex items-center gap-2">
                          <button 
                            onClick={() => handleAction(currentInspectRequest.id, 'endorse')}
                            className="bg-[#8A1538] hover:bg-[#5E0E26] text-white text-xs font-bold py-2.5 px-5 rounded-xl transition cursor-pointer flex-1"
                          >
                            ✅ {t('act_endorse', lang)}
                          </button>
                          <button 
                            onClick={() => handleAction(currentInspectRequest.id, 'reject')}
                            className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold py-2.5 px-5 rounded-xl transition cursor-pointer"
                          >
                            ✕ {t('act_reject', lang)}
                          </button>
                        </div>
                      </div>
                    )}

                    {currentInspectRequest.status === 'endorsed' && (
                      <div className="space-y-3">
                        <div className="text-xs text-gray-400 font-bold">{t('act_action', lang)} (Stage 2)</div>
                        
                        <div className="space-y-2">
                          <label className="text-xs font-semibold text-gray-700 block">{t('hdr_spot', lang)} ({currentInspectRequest.plates.length} {t('sec_cars', lang)})</label>
                          <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5 max-h-40 overflow-y-auto bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                            {SPOTS.filter(s => !(settings.oosSpots || []).includes(s)).map(s => {
                              const isAllocated = allocatedSpotsInput.includes(s);
                              return (
                                <button
                                  key={s}
                                  onClick={() => {
                                    const next = [...allocatedSpotsInput];
                                    const idx = next.indexOf(s);
                                    if (idx !== -1) {
                                      next.splice(idx, 1);
                                    } else if (next.length < currentInspectRequest.plates.length) {
                                      next.push(s);
                                    }
                                    setAllocatedSpotsInput(next);
                                  }}
                                  className={`py-1 px-2 rounded-lg font-mono text-xs border transition cursor-pointer ${isAllocated ? 'bg-[#8A1538] text-white border-[#8A1538]' : 'bg-white hover:bg-gray-50 text-gray-700 border-gray-200'}`}
                                >
                                  {s}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-2">
                          <button 
                            onClick={() => handleAction(currentInspectRequest.id, 'allocate', allocatedSpotsInput)}
                            disabled={allocatedSpotsInput.length < currentInspectRequest.plates.length}
                            className="bg-[#10b981] hover:bg-[#059669] disabled:opacity-40 text-white text-xs font-bold py-2.5 px-5 rounded-xl transition cursor-pointer flex-1"
                          >
                            ✅ {t('act_reserve', lang)} ({allocatedSpotsInput.length}/{currentInspectRequest.plates.length})
                          </button>
                          <button 
                            onClick={() => handleAutoAllocate(currentInspectRequest.id)}
                            className="bg-[#B8945A] hover:bg-[#9E7B44] text-white text-xs font-bold py-2.5 px-5 rounded-xl transition cursor-pointer"
                          >
                            ⚡ {t('wait_assign', lang)}
                          </button>
                          <button 
                            onClick={() => handleAction(currentInspectRequest.id, 'reject')}
                            className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold py-2.5 px-5 rounded-xl transition cursor-pointer"
                          >
                            ✕ {t('act_reject', lang)}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* 8. Utility Request Controls Row */}
                <div className="bg-white border border-[#E8D9BB]/40 rounded-[22px] p-4 shadow-sm flex items-center justify-between gap-2">
                  <button
                    onClick={() => {
                      setClonedRequest(currentInspectRequest);
                      setActiveView('new');
                      setSelectedRequestId(null);
                    }}
                    className="flex items-center justify-center gap-1.5 bg-[#FAF8F5] hover:bg-slate-100 border border-gray-200 text-gray-700 py-2 px-4 rounded-xl text-xs font-bold transition cursor-pointer flex-1"
                  >
                    <Copy className="w-4 h-4 text-[#8A1538]" />
                    <span>{isAr ? 'نسخ طلب جديد' : 'Copy New Request'}</span>
                  </button>
                  
                  <button
                    onClick={() => handleArchiveRequest(currentInspectRequest.id, !currentInspectRequest.archived)}
                    className="flex items-center justify-center gap-1.5 bg-[#FAF8F5] hover:bg-slate-100 border border-gray-200 text-gray-700 py-2 px-4 rounded-xl text-xs font-bold transition cursor-pointer flex-1"
                  >
                    <Archive className="w-4 h-4 text-[#8A1538]" />
                    <span>{currentInspectRequest.archived ? (isAr ? 'إلغاء الأرشفة' : 'Unarchive') : (isAr ? 'أرشفة' : 'Archive')}</span>
                  </button>

                  {user?.role === 'admin' && (
                    <button
                      onClick={() => {
                        if (confirm(isAr ? 'هل أنت متأكد من حذف هذا الحجز نهائياً؟' : 'Are you sure you want to delete this request permanently?')) {
                          handleAction(currentInspectRequest.id, 'delete');
                        }
                      }}
                      className="flex items-center justify-center gap-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 py-2 px-4 rounded-xl text-xs font-bold transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>{isAr ? 'حذف الطلب' : 'Delete'}</span>
                    </button>
                  )}
                </div>

                {/* 9. Add Internal Note Textarea Section */}
                <div className="bg-white border border-[#E8D9BB]/40 rounded-[22px] p-5 shadow-sm space-y-3">
                  <h3 className="font-bold text-sm text-[#8A1538] border-b border-gray-100 pb-2 flex items-center gap-2">
                    📝 {isAr ? 'إضافة ملاحظة داخلية' : 'Add Internal Note'}
                  </h3>
                  
                  <div className="space-y-3">
                    <textarea
                      value={newNoteText}
                      onChange={(e) => setNewNoteText(e.target.value)}
                      placeholder={isAr ? 'اكتب ملاحظة للفريق الداخلي...' : 'Write an internal note for the team...'}
                      className="w-full h-24 p-3 rounded-xl border border-gray-200 focus:border-[#8A1538] focus:ring-1 focus:ring-[#8A1538] text-xs text-gray-800 outline-none resize-none bg-gray-50/30 text-right"
                    />
                    <div className="flex justify-end">
                      <button
                        onClick={async () => {
                          if (!newNoteText.trim()) return;
                          setIsSavingNote(true);
                          try {
                            const actorName = user?.name || user?.username || 'System';
                            const actorRole = user?.role || 'host';
                            await api.addRequestNote(currentInspectRequest.id, newNoteText, actorName, actorRole);
                            setNewNoteText('');
                            await refreshData();
                            alert(isAr ? 'تم حفظ الملاحظة بنجاح' : 'Note saved successfully');
                          } catch (e: any) {
                            alert(e.message || 'Failed to save note');
                          } finally {
                            setIsSavingNote(false);
                          }
                        }}
                        disabled={isSavingNote || !newNoteText.trim()}
                        className="bg-[#8A1538] hover:bg-[#5E0E26] disabled:opacity-40 text-white font-bold py-2 px-6 rounded-xl text-xs transition duration-150 cursor-pointer shadow-sm"
                      >
                        {isSavingNote ? (isAr ? 'جاري الإرسال...' : 'Sending...') : (isAr ? 'إرسال' : 'Send')}
                      </button>
                    </div>
                  </div>
                </div>

                {/* 10. Audit logs timeline */}
                <div className="bg-white border border-[#E8D9BB]/40 rounded-[22px] p-5 shadow-sm space-y-4">
                  <h3 className="font-bold text-sm text-[#8A1538] border-b border-gray-100 pb-2 flex items-center gap-2">
                    📜 {isAr ? 'سجل الإجراءات' : 'Action History Log'}
                  </h3>
                  
                  <div className="space-y-4 max-h-60 overflow-y-auto pr-1">
                    {currentInspectRequest.log && currentInspectRequest.log.length > 0 ? (
                      currentInspectRequest.log.slice().reverse().map((entry, idx) => {
                        const logDate = entry.t ? new Date(entry.t).toLocaleString(isAr ? 'ar-QA' : 'en-US', { dateStyle: 'short', timeStyle: 'short' }) : '—';
                        return (
                          <div key={idx} className="flex gap-3 text-xs leading-relaxed text-right">
                            <div className="relative flex flex-col items-center flex-shrink-0">
                              <div className={`w-3 h-3 rounded-full border-2 border-white shadow-sm flex-shrink-0 ${entry.type === 'done' ? 'bg-emerald-500' : entry.type === 'bad' ? 'bg-rose-500' : entry.type === 'note' ? 'bg-amber-500' : 'bg-blue-500'}`} />
                              {idx !== currentInspectRequest.log.length - 1 && (
                                <div className="w-0.5 h-full bg-gray-100 mt-1" />
                              )}
                            </div>
                            <div className="flex-1 pb-1">
                              <div className="font-bold text-gray-800">{entry.w}</div>
                              {entry.text && (
                                <div className="text-gray-600 bg-gray-50/50 p-2 rounded-lg border border-gray-100/50 mt-1 text-[11px] text-right">
                                  {entry.text}
                                </div>
                              )}
                              <div className="text-[10px] text-gray-400 mt-0.5 flex items-center gap-2">
                                <span>{logDate}</span>
                                {entry.who && (
                                  <>
                                    <span>•</span>
                                    <span className="font-medium text-gray-500">{entry.who}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="text-center text-xs text-gray-400 py-4">
                        {isAr ? 'لا توجد إجراءات مسجلة بعد' : 'No recorded actions yet'}
                      </div>
                    )}
                  </div>
                </div>

              </div>
            </div>
          </div>
        );
      })()}

      </div>

      {/* Persistent warning banner in open mode */}
      {authMode === 'open' && (
        <div className="bg-amber-50 border-t border-amber-200 px-6 py-2.5 flex items-center justify-between text-right text-xs font-bold text-amber-800 z-50 shadow-md">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 animate-pulse flex-shrink-0" />
            <span>
              {isAr 
                ? 'تنبيه أمني: النظام يعمل حالياً بوضع التطوير المفتوح الكاشف للصلاحيات (Passwordless Dev Mode). يرجى عدم استخدامه في البيئات الإنتاجية.' 
                : 'Security Alert: System is currently running in Open Development Mode (Passwordless Role Selection). Do not use this in production.'}
            </span>
          </div>
          <span className="text-[9px] bg-amber-200/50 text-amber-900 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider font-sans">
            {isAr ? 'بيئة تطوير نشطة' : 'Dev Environment'}
          </span>
        </div>
      )}
    </div>
  );
}
