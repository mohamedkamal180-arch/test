import { readFileSync, writeFileSync } from 'fs';

let content = readFileSync('src/App.tsx', 'utf8');

const replacement = `  // ==========================================
  // Main Application Layout
  // ==========================================

  return (
    <div className="min-h-screen bg-[#FAF9F6] font-sans flex overflow-hidden" style={{ direction: isAr ? 'rtl' : 'ltr' }}>
      
      {/* Sidebar Navigation */}
      <div className="w-64 bg-[#50061C] flex flex-col shadow-2xl relative z-20 flex-shrink-0">
        {/* Header / Logo */}
        <div className="p-6 border-b border-[#801435]/40 flex flex-col items-center justify-center">
           <div className="w-14 h-14 bg-gradient-to-br from-[#8A1538] to-[#50061C] rounded-full mb-3 shadow-lg flex items-center justify-center border border-[#801435]">
             <ShieldAlert className="w-7 h-7 text-white opacity-95" />
           </div>
           <h1 className="text-white font-bold text-center text-sm leading-snug tracking-wide">{settings.orgName}</h1>
           <p className="text-[9px] text-[#D9C39E] mt-1 text-center font-bold tracking-widest uppercase">{settings.orgNameEn}</p>
        </div>

        {/* Navigation Links */}
        <div className="flex-1 overflow-y-auto px-4 py-5 space-y-6">
           
           {/* CATEGORY: GENERAL */}
           <div className="space-y-1.5">
             <span className="text-[10px] text-[#E6C6D0]/70 font-bold block px-3 mb-2 uppercase tracking-widest text-right">
               {isAr ? 'العامة' : 'GENERAL'}
             </span>
             
             <button 
               onClick={() => { setActiveView('dashboard'); setSelectedRequestId(null); }}
               className={\`w-full flex items-center justify-between px-4 py-2.5 rounded-2xl text-[13px] font-bold transition duration-150 cursor-pointer select-none \${
                 activeView === 'dashboard' 
                   ? 'bg-white text-[#700B2B] shadow-md shadow-black/10' 
                   : 'text-white/90 hover:bg-white/5 hover:text-white'
               }\`}
             >
               <div className="flex items-center gap-3">
                 <LayoutDashboard className={\`w-4 h-4 flex-shrink-0 \${activeView === 'dashboard' ? 'text-[#700B2B]' : 'text-rose-300'}\`} />
                 <span>{isAr ? 'لوحة القيادة' : 'Dashboard'}</span>
               </div>
               <div />
             </button>

             {user?.role === 'host' && (
               <button 
                 onClick={() => { setActiveView('new'); setSelectedRequestId(null); }}
                 className={\`w-full flex items-center justify-between px-4 py-2.5 rounded-2xl text-[13px] font-bold transition duration-150 cursor-pointer select-none \${
                   activeView === 'new' 
                     ? 'bg-white text-[#700B2B] shadow-md shadow-black/10' 
                     : 'text-white/90 hover:bg-white/5 hover:text-white'
                 }\`}
               >
                 <div className="flex items-center gap-3">
                   <PlusCircle className={\`w-4 h-4 flex-shrink-0 \${activeView === 'new' ? 'text-[#700B2B]' : 'text-emerald-300'}\`} />
                   <span>{isAr ? 'طلب جديد' : 'New Request'}</span>
                 </div>
                 <div />
               </button>
             )}

             <button 
               onClick={() => { setActiveView('map'); setSelectedRequestId(null); }}
               className={\`w-full flex items-center justify-between px-4 py-2.5 rounded-2xl text-[13px] font-bold transition duration-150 cursor-pointer select-none \${
                 activeView === 'map' 
                   ? 'bg-white text-[#700B2B] shadow-md shadow-black/10' 
                   : 'text-white/90 hover:bg-white/5 hover:text-white'
               }\`}
             >
               <div className="flex items-center gap-3">
                 <Map className={\`w-4 h-4 flex-shrink-0 \${activeView === 'map' ? 'text-[#700B2B]' : 'text-blue-300'}\`} />
                 <span>{isAr ? 'خريطة المواقف' : 'Parking Map'}</span>
               </div>
               <div />
             </button>
           </div>

           {/* CATEGORY: SECURITY & APPROVALS */}
           {(user?.role === 'admin' || user?.role === 'security') && (
             <div className="space-y-1.5">
               <span className="text-[10px] text-[#E6C6D0]/70 font-bold block px-3 mb-2 uppercase tracking-widest text-right">
                 {isAr ? 'العمليات' : 'OPERATIONS'}
               </span>
               
               {user?.role === 'admin' && (
                 <button 
                   onClick={() => { setActiveView('approvals'); setSelectedRequestId(null); }}
                   className={\`w-full flex items-center justify-between px-4 py-2.5 rounded-2xl text-[13px] font-bold transition duration-150 cursor-pointer select-none \${
                     activeView === 'approvals' 
                       ? 'bg-white text-[#700B2B] shadow-md shadow-black/10' 
                       : 'text-white/90 hover:bg-white/5 hover:text-white'
                   }\`}
                 >
                   <div className="flex items-center gap-3">
                     <CheckSquare className={\`w-4 h-4 flex-shrink-0 \${activeView === 'approvals' ? 'text-[#700B2B]' : 'text-amber-300'}\`} />
                     <span>{isAr ? 'الاعتمادات' : 'Approvals'}</span>
                   </div>
                   <div />
                 </button>
               )}

               {user?.role === 'security' && (
                 <button 
                   onClick={() => { setActiveView('gate'); setSelectedRequestId(null); }}
                   className={\`w-full flex items-center justify-between px-4 py-2.5 rounded-2xl text-[13px] font-bold transition duration-150 cursor-pointer select-none \${
                     activeView === 'gate' 
                       ? 'bg-white text-[#700B2B] shadow-md shadow-black/10' 
                       : 'text-white/90 hover:bg-white/5 hover:text-white'
                   }\`}
                 >
                   <div className="flex items-center gap-3">
                     <ShieldAlert className={\`w-4 h-4 flex-shrink-0 \${activeView === 'gate' ? 'text-[#700B2B]' : 'text-rose-400'}\`} />
                     <span>{isAr ? 'بوابة الأمن' : 'Security Gate'}</span>
                   </div>
                   <div />
                 </button>
               )}
             </div>
           )}

           {/* CATEGORY: ADMINISTRATION */}
           {user?.role !== 'host' && (
             <div className="space-y-1.5">
               <span className="text-[10px] text-[#E6C6D0]/70 font-bold block px-3 mb-2 uppercase tracking-widest text-right">
                 {isAr ? 'الإدارة' : 'ADMINISTRATION'}
               </span>
               
               {user?.role === 'admin' && (
                 <button 
                   onClick={() => { setActiveView('reports'); setSelectedRequestId(null); }}
                   className={\`w-full flex items-center justify-between px-4 py-2.5 rounded-2xl text-[13px] font-bold transition duration-150 cursor-pointer select-none \${
                     activeView === 'reports' 
                       ? 'bg-white text-[#700B2B] shadow-md shadow-black/10' 
                       : 'text-white/90 hover:bg-white/5 hover:text-white'
                   }\`}
                 >
                   <div className="flex items-center gap-3">
                     <BarChart3 className={\`w-4 h-4 flex-shrink-0 \${activeView === 'reports' ? 'text-[#700B2B]' : 'text-indigo-300'}\`} />
                     <span>{isAr ? 'التقارير' : 'Reports'}</span>
                   </div>
                   <div />
                 </button>
               )}

               {user?.role === 'admin' && (
                 <button 
                   onClick={() => { setActiveView('settings'); setSelectedRequestId(null); }}
                   className={\`w-full flex items-center justify-between px-4 py-2.5 rounded-2xl text-[13px] font-bold transition duration-150 cursor-pointer select-none \${
                     activeView === 'settings' 
                       ? 'bg-white text-[#700B2B] shadow-md shadow-black/10' 
                       : 'text-white/90 hover:bg-white/5 hover:text-white'
                   }\`}
                 >
                   <div className="flex items-center gap-3">
                     <SettingsIcon className={\`w-4 h-4 flex-shrink-0 \${activeView === 'settings' ? 'text-[#700B2B]' : 'text-slate-300'}\`} />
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
                   onClick={() => { setActiveView('profile'); setSelectedRequestId(null); }}
                   className={\`w-full flex items-center justify-between px-4 py-2.5 rounded-2xl text-[13px] font-bold transition duration-150 cursor-pointer select-none \${
                     activeView === 'profile' 
                       ? 'bg-white text-[#700B2B] shadow-md shadow-black/10' 
                       : 'text-white/90 hover:bg-white/5 hover:text-white'
                   }\`}
                 >
                   <div className="flex items-center gap-3">
                     <UserCircle className={\`w-4 h-4 flex-shrink-0 \${activeView === 'profile' ? 'text-[#700B2B]' : 'text-purple-300'}\`} />
                     <span>{isAr ? 'ملفي الشخصي' : 'My Profile'}</span>
                   </div>
                   <div />
                 </button>
             </div>
           )}
        </div>

        {/* Bottom Switcher / User Action Panel */}
        <div className="p-4 border-t border-[#801435]/60 bg-[#3A0413]/50">
           {!user ? (
             <div className="space-y-2">
               <span className="text-[9.5px] text-[#D9C39E] font-bold block text-center uppercase tracking-wider opacity-90">
                 💡 {isAr ? 'مبدل الأدوار التجريبي' : 'EVALUATION SWITCHER'}
               </span>
               <div className="grid grid-cols-1 gap-1.5">
                 <button onClick={() => handleDemoLogin('host', 'host123')} className="w-full bg-white/10 hover:bg-white/20 text-white p-2 rounded-xl text-xs font-bold transition">Host / موظف</button>
                 <button onClick={() => handleDemoLogin('admin', 'admin123')} className="w-full bg-white/10 hover:bg-white/20 text-white p-2 rounded-xl text-xs font-bold transition">Admin / مدير</button>
                 <button onClick={() => handleDemoLogin('security', 'sec123')} className="w-full bg-white/10 hover:bg-white/20 text-white p-2 rounded-xl text-xs font-bold transition">Security / أمن</button>
               </div>
               
               <div className="mt-3 pt-3 border-t border-white/10 text-center">
                 <span className="text-[10px] text-white/50">{isAr ? 'تسجيل الدخول' : 'Login'}</span>
                 <div className="flex flex-col gap-1.5 mt-2">
                   <input type="text" value={loginUsername} onChange={e => setLoginUsername(e.target.value)} className="w-full bg-black/20 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white placeholder-white/40 outline-none focus:border-[#D9C39E]" placeholder="Username" />
                   <input type="password" value={loginPassword} onChange={e => setLoginPassword(e.target.value)} className="w-full bg-black/20 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white placeholder-white/40 outline-none focus:border-[#D9C39E]" placeholder="Password" />
                   <button onClick={handleLogin} className="w-full bg-[#D9C39E] hover:bg-[#C8B28D] text-[#50061C] p-1.5 rounded-lg text-xs font-bold transition">{isAr ? 'دخول' : 'Login'}</button>
                 </div>
               </div>
             </div>
           ) : (
             <div className="flex items-center justify-between">
               <div className="flex flex-col">
                 <span className="text-white text-xs font-bold truncate max-w-[120px]">{user.name}</span>
                 <span className="text-[#E6C6D0]/80 text-[10px] capitalize">{user.role}</span>
               </div>
               <button 
                 onClick={() => { setUser(null); localStorage.removeItem('gov_parking_token'); }}
                 className="p-2 bg-white/10 hover:bg-rose-500/80 rounded-xl text-white transition cursor-pointer"
                 title="Logout"
               >
                 <LogOut className="w-4 h-4" />
               </button>
             </div>
           )}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden relative">
         
         {/* Header */}
         <header className="bg-white/80 backdrop-blur-md border-b border-[#E8D9BB]/60 h-16 flex items-center justify-between px-8 shadow-sm z-10 shrink-0">
           <div className="flex items-center gap-2">
             <span className="text-[#8A1538] font-bold text-sm tracking-wide">
               {activeView === 'dashboard' ? (isAr ? 'لوحة القيادة' : 'Dashboard') : 
                activeView === 'new' ? (isAr ? 'طلب جديد' : 'New Request') :
                activeView === 'map' ? (isAr ? 'خريطة المواقف' : 'Parking Map') :
                activeView === 'approvals' ? (isAr ? 'الاعتمادات' : 'Approvals') :
                activeView === 'gate' ? (isAr ? 'بوابة الأمن' : 'Security Gate') :
                activeView === 'reports' ? (isAr ? 'التقارير' : 'Reports') :
                activeView === 'settings' ? (isAr ? 'الإعدادات' : 'Settings') :
                activeView === 'profile' ? (isAr ? 'الملف الشخصي' : 'Profile') : ''}
             </span>
           </div>
           <div className="flex items-center gap-4">
             <span className="text-xs text-gray-500 font-medium">
               {new Date().toLocaleDateString(isAr ? 'ar-QA' : 'en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
             </span>
             <div className="w-px h-6 bg-gray-200"></div>
             <button 
               onClick={() => setLang(isAr ? 'en' : 'ar')} 
               className="text-xs font-bold text-gray-600 hover:text-[#8A1538] transition cursor-pointer flex items-center gap-1 bg-gray-100 hover:bg-gray-200 px-3 py-1.5 rounded-full"
             >
               <Globe className="w-3.5 h-3.5" />
               <span>{isAr ? 'EN' : 'عربي'}</span>
             </button>
           </div>
         </header>

         {/* Scrollable View Area */}
         <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 relative custom-scrollbar">
           
           {!user && !visitorPermitRequest && (
             <div className="max-w-md mx-auto mt-10 bg-white border border-[#E8D9BB]/60 rounded-3xl p-8 shadow-xl text-center">
                <div className="w-16 h-16 bg-rose-50 text-[#8A1538] rounded-full mx-auto flex items-center justify-center mb-4">
                  <Lock className="w-8 h-8" />
                </div>
                <h2 className="text-xl font-bold text-[#8A1538] mb-2">{isAr ? 'مرحباً بك في نظام المواقف' : 'Welcome to Parking System'}</h2>
                <p className="text-sm text-gray-500 mb-6 leading-relaxed">
                  {isAr 
                    ? 'يرجى تسجيل الدخول أو استخدام مبدل الأدوار في القائمة الجانبية لتجربة النظام.'
                    : 'Please login or use the Evaluation Switcher in the sidebar to test the system.'}
                </p>
             </div>
           )}

           {user && activeView === 'dashboard' && (
             <Dashboard 
               requests={requests}
               settings={settings}
               role={user.role}
               username={user.username}
               lang={lang}
               onNavigate={setActiveView}
               onSelectRequest={setSelectedRequestId}
               spotGroups={settings.spotGroups || []}
             />
           )}
           {user && activeView === 'new' && (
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
           {user && activeView === 'gate' && (
             <SecurityGate 
               requests={requests}
               settings={settings}
               lang={lang}
               onSelectRequest={setSelectedRequestId}
               onGateAction={handleGateAction}
               spotGroups={settings.spotGroups || []}
             />
           )}
           {user && activeView === 'approvals' && (
             <Approvals 
               requests={requests}
               settings={settings}
               role={user.role}
               lang={lang}
               onSelectRequest={setSelectedRequestId}
               onAction={handleAction}
             />
           )}
           {user && activeView === 'map' && (
             <ParkingMap 
               requests={requests}
               settings={settings}
               lang={lang}
               onSelectRequest={setSelectedRequestId}
             />
           )}
           {user && activeView === 'reports' && (
             <Reports 
               requests={requests}
               logs={logs}
               settings={settings}
               lang={lang}
             />
           )}
           {user && activeView === 'settings' && (
             <SettingsPanel 
               settings={settings}
               userList={userList}
               lang={lang}
               onUpdateSettings={handleSaveSettings}
               onUpdateUsers={async () => { refreshData(); }}
             />
           )}
           {user && activeView === 'profile' && (
             <Profile 
               user={user}
               lang={lang}
             />
           )}
         </main>
      </div>

`;

// Replace lines 415 to 580 in content
const lines = content.split('\n');
const before = lines.slice(0, 414).join('\n'); // 0-indexed, so 0 to 414 is lines 1 to 415
const after = lines.slice(580).join('\n');

writeFileSync('src/App.tsx', before + '\n' + replacement + '\n' + after, 'utf8');

