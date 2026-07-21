import { readFileSync, writeFileSync } from 'fs';
let content = readFileSync('src/App.tsx', 'utf8');

const missingCode = `
  // ==========================================
  // Render
  // ==========================================

  if (isAuthLoading) {
    return <div className="min-h-screen flex items-center justify-center bg-gray-50"><div className="animate-spin w-8 h-8 border-4 border-[#8A1538] border-t-transparent rounded-full" /></div>;
  }

  // 1. Unauthenticated Login View
  if (!user && !visitorPermitRequest) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8" style={{ direction: isAr ? 'rtl' : 'ltr' }}>
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
           <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
             <div className="mb-6 flex justify-center">
               <div className="w-16 h-16 bg-[#8A1538] rounded-full flex items-center justify-center">
                 <ShieldAlert className="w-8 h-8 text-white" />
               </div>
             </div>
             <h2 className="text-center text-xl font-bold text-gray-900 mb-6">{isAr ? 'نظام المواقف' : 'Parking System'}</h2>
             
             {loginError && <div className="mb-4 text-red-600 text-sm font-bold text-center">{loginError}</div>}
             
             <div className="space-y-4">
               <input type="text" value={loginUsername} onChange={e => setLoginUsername(e.target.value)} className="w-full border rounded-xl p-3 text-sm focus:border-[#8A1538] outline-none" placeholder={isAr ? 'اسم المستخدم' : 'Username'} />
               <input type="password" value={loginPassword} onChange={e => setLoginPassword(e.target.value)} className="w-full border rounded-xl p-3 text-sm focus:border-[#8A1538] outline-none" placeholder={isAr ? 'كلمة المرور' : 'Password'} />
               <button onClick={handleLogin} className="w-full bg-[#8A1538] hover:bg-[#5e0a24] text-white p-3 rounded-xl font-bold transition">{isAr ? 'تسجيل الدخول' : 'Login'}</button>
             </div>

             <div className="mt-6 flex flex-col gap-2">
                <button onClick={() => handleDemoLogin('host', 'host123')} className="w-full bg-gray-100 text-gray-700 p-2 rounded-xl text-sm hover:bg-gray-200 transition">Demo Host</button>
                <button onClick={() => handleDemoLogin('admin', 'admin123')} className="w-full bg-gray-100 text-gray-700 p-2 rounded-xl text-sm hover:bg-gray-200 transition">Demo Admin</button>
                <button onClick={() => handleDemoLogin('security', 'sec123')} className="w-full bg-gray-100 text-gray-700 p-2 rounded-xl text-sm hover:bg-gray-200 transition">Demo Security</button>
             </div>
           </div>
        </div>
      </div>
    );
  }

  // 2. Authenticated Main Layout
  return (
    <div className="min-h-screen bg-[#FAF9F6] flex" style={{ direction: isAr ? 'rtl' : 'ltr' }}>
      
      {/* Sidebar */}
      <div className="w-64 bg-[#700B2B] text-white flex flex-col flex-shrink-0 shadow-lg z-10">
        <div className="p-6 border-b border-[#5e0a24]">
          <h1 className="font-bold text-lg">{settings.orgName}</h1>
          <div className="text-xs text-pink-200 mt-1">{user?.name}</div>
        </div>

        <div className="flex-1 overflow-y-auto py-6 space-y-2 px-3">
          <button onClick={() => setActiveView('dashboard')} className={\`w-full text-start px-4 py-3 rounded-xl transition \${activeView === 'dashboard' ? 'bg-white/10 font-bold' : 'hover:bg-white/5'}\`}>{isAr ? 'لوحة القيادة' : 'Dashboard'}</button>
          
          {user?.role === 'host' && (
            <button onClick={() => setActiveView('new')} className={\`w-full text-start px-4 py-3 rounded-xl transition \${activeView === 'new' ? 'bg-white/10 font-bold' : 'hover:bg-white/5'}\`}>{isAr ? 'طلب جديد' : 'New Request'}</button>
          )}

          {user?.role === 'admin' && (
            <button onClick={() => setActiveView('approvals')} className={\`w-full text-start px-4 py-3 rounded-xl transition \${activeView === 'approvals' ? 'bg-white/10 font-bold' : 'hover:bg-white/5'}\`}>{isAr ? 'الاعتمادات' : 'Approvals'}</button>
          )}

          {user?.role === 'security' && (
            <button onClick={() => setActiveView('gate')} className={\`w-full text-start px-4 py-3 rounded-xl transition \${activeView === 'gate' ? 'bg-white/10 font-bold' : 'hover:bg-white/5'}\`}>{isAr ? 'بوابة الأمن' : 'Security Gate'}</button>
          )}

          <button onClick={() => setActiveView('map')} className={\`w-full text-start px-4 py-3 rounded-xl transition \${activeView === 'map' ? 'bg-white/10 font-bold' : 'hover:bg-white/5'}\`}>{isAr ? 'خريطة المواقف' : 'Parking Map'}</button>
          
          {user?.role === 'admin' && (
            <button onClick={() => setActiveView('reports')} className={\`w-full text-start px-4 py-3 rounded-xl transition \${activeView === 'reports' ? 'bg-white/10 font-bold' : 'hover:bg-white/5'}\`}>{isAr ? 'التقارير' : 'Reports'}</button>
          )}

          {user?.role === 'admin' && (
            <button onClick={() => setActiveView('settings')} className={\`w-full text-start px-4 py-3 rounded-xl transition \${activeView === 'settings' ? 'bg-white/10 font-bold' : 'hover:bg-white/5'}\`}>{isAr ? 'الإعدادات' : 'Settings'}</button>
          )}

          <button onClick={() => setActiveView('profile')} className={\`w-full text-start px-4 py-3 rounded-xl transition \${activeView === 'profile' ? 'bg-white/10 font-bold' : 'hover:bg-white/5'}\`}>{isAr ? 'ملفي الشخصي' : 'Profile'}</button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto relative">
        <div className="p-8">
          {activeView === 'dashboard' && (
            <Dashboard 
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

          {activeView === 'new' && (
            <RequestForm 
              settings={settings}
              profile={user}
              lang={lang}
              onSubmit={async (data) => {
                await api.createRequest(data);
                refreshData();
                setActiveView('dashboard');
              }}
              onNavigate={setActiveView}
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
              lang={lang}
              onSelectRequest={setSelectedRequestId}
              onAction={handleAction}
            />
          )}

          {activeView === 'map' && (
            <ParkingMap 
              requests={requests}
              settings={settings}
              lang={lang}
              onSelectRequest={setSelectedRequestId}
              onAutoAssign={handleAutoAllocate}
            />
          )}

          {activeView === 'reports' && (
            <Reports 
              requests={requests}
              logs={logs}
              settings={settings}
              lang={lang}
            />
          )}

          {activeView === 'settings' && (
            <SettingsPanel 
              settings={settings}
              lang={lang}
              users={userList}
              onUpdate={handleUpdateGlobalSettings}
            />
          )}

          {activeView === 'profile' && (
            <Profile 
              profile={user}
              lang={lang}
              onUpdate={async () => refreshData()}
              onLogout={() => {
                localStorage.removeItem('gov_parking_token');
                setUser(null);
              }}
            />
          )}
        </div>

        {/* Modal for Request Inspector */}
        {selectedRequestId && (() => {
          const currentInspectRequest = requests.find(r => r.id === selectedRequestId);
          if (!currentInspectRequest) return null;
          
`;

content = content.replace(/  const handleAddToCalendar = \(req: VisitorRequest\) => \{/, missingCode + '  const handleAddToCalendar = (req: VisitorRequest) => {');

writeFileSync('src/App.tsx', content, 'utf8');
