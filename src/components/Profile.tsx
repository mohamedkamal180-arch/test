import React from 'react';
import { User } from '../types';
import { api } from '../lib/api';
import { t } from '../lib/i18n';
import { UserCircle, Shield, CheckCircle, AlertTriangle } from 'lucide-react';

interface ProfileProps {
  user: User;
  lang: 'ar' | 'en';
  onUpdateUser: (updated: User) => void;
}

export function Profile({ user, lang, onUpdateUser }: ProfileProps) {
  const isAr = lang === 'ar';

  // State for profile info
  const [name, setName] = React.useState(user.name || '');
  const [email, setEmail] = React.useState(user.profile?.email || '');
  const [mobile, setMobile] = React.useState(user.profile?.mobile || '');
  const [dept, setDept] = React.useState(user.profile?.dept || '');
  const [section, setSection] = React.useState(user.profile?.section || '');

  // State for password change
  const [curPass, setCurPass] = React.useState('');
  const [newPass, setNewPass] = React.useState('');
  const [confirmPass, setConfirmPass] = React.useState('');

  // Notifications
  const [successMsg, setSuccessMsg] = React.useState('');
  const [errorMsg, setErrorMsg] = React.useState('');

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg('');
    setErrorMsg('');

    try {
      const updatedUser = await api.updateProfile(user.username, name, {
        name,
        email,
        mobile,
        dept,
        section
      });
      onUpdateUser(updatedUser);
      setSuccessMsg(isAr ? 'تم حفظ الملف الشخصي بنجاح' : 'Profile updated successfully');
    } catch (err: any) {
      setErrorMsg(err.message || 'Error updating profile');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg('');
    setErrorMsg('');

    if (newPass !== confirmPass) {
      setErrorMsg(isAr ? 'كلمة المرور الجديدة لا تطابق التأكيد' : 'New passwords do not match');
      return;
    }

    if (newPass.length < 4) {
      setErrorMsg(isAr ? 'يجب أن تتكون كلمة المرور من 4 رموز على الأقل' : 'Password must be at least 4 characters');
      return;
    }

    try {
      await api.updatePassword(user.username, curPass, newPass);
      setSuccessMsg(isAr ? 'تم تغيير كلمة المرور بنجاح' : 'Password changed successfully');
      setCurPass('');
      setNewPass('');
      setConfirmPass('');
    } catch (err: any) {
      setErrorMsg(err.message || 'Password update failed');
    }
  };

  return (
    <div className="space-y-6" style={{ direction: isAr ? 'rtl' : 'ltr' }}>
      
      {/* Alert Banners */}
      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl p-4 flex items-center gap-3 shadow-xs">
          <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0" />
          <span className="text-sm font-semibold">{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-4 flex items-center gap-3 shadow-xs">
          <AlertTriangle className="w-5 h-5 text-rose-600 flex-shrink-0" />
          <span className="text-sm font-semibold">{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Profile Card Summary */}
        <div className="bg-white border border-[#E8E1D3] rounded-[22px] p-6 shadow-sm flex flex-col items-center text-center">
          <div className="w-24 h-24 rounded-full bg-[#50061C]/5 flex items-center justify-center text-[#50061C] mb-4">
            <UserCircle className="w-16 h-16" />
          </div>
          <h2 className="font-sans font-bold text-lg text-gray-900">{user.name || user.username}</h2>
          <span className="bg-[#50061C]/10 text-[#50061C] text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider mt-2 font-sans">
            {t('role_' + user.role, lang)}
          </span>
          
          <div className="w-full border-t border-gray-100 my-6 pt-6 space-y-4 text-right">
            <div>
              <span className="text-xs text-gray-400 block">{isAr ? 'اسم المستخدم' : 'Username'}</span>
              <span className="font-mono font-bold text-sm text-gray-700">@{user.username}</span>
            </div>
            {user.profile?.dept && (
              <div>
                <span className="text-xs text-gray-400 block">{isAr ? 'الإدارة' : 'Department'}</span>
                <span className="font-sans font-semibold text-sm text-gray-700">{user.profile.dept}</span>
              </div>
            )}
            {user.profile?.mobile && (
              <div>
                <span className="text-xs text-gray-400 block">{isAr ? 'رقم الهاتف' : 'Mobile'}</span>
                <span className="font-mono font-semibold text-sm text-gray-700">{user.profile.mobile}</span>
              </div>
            )}
          </div>
        </div>

        {/* Edit Info Form */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white border border-[#E8E1D3] rounded-[22px] p-6 shadow-sm">
            <div className="flex items-center gap-2 border-b border-gray-100 pb-4 mb-6">
              <UserCircle className="w-5 h-5 text-[#50061C]" />
              <h3 className="font-sans font-extrabold text-[#50061C] text-base">{t('prof_info', lang)}</h3>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-gray-700">{isAr ? 'الاسم الكامل' : 'Full Name'}</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="bg-[#FAF8F5] focus:bg-white focus:ring-1 focus:ring-[#50061C] focus:border-[#50061C] border border-gray-200 rounded-xl px-3 py-2 text-sm transition"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-gray-700">{isAr ? 'البريد الإلكتروني' : 'Official Email'}</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="bg-[#FAF8F5] focus:bg-white focus:ring-1 focus:ring-[#50061C] focus:border-[#50061C] border border-gray-200 rounded-xl px-3 py-2 text-sm transition ltr"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-gray-700">{isAr ? 'رقم الهاتف الجوال' : 'Mobile Number'}</label>
                  <input
                    type="text"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    className="bg-[#FAF8F5] focus:bg-white focus:ring-1 focus:ring-[#50061C] focus:border-[#50061C] border border-gray-200 rounded-xl px-3 py-2 text-sm transition ltr"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-gray-700">{isAr ? 'الإدارة العامة' : 'Department'}</label>
                  <input
                    type="text"
                    value={dept}
                    onChange={(e) => setDept(e.target.value)}
                    className="bg-[#FAF8F5] focus:bg-white focus:ring-1 focus:ring-[#50061C] focus:border-[#50061C] border border-gray-200 rounded-xl px-3 py-2 text-sm transition"
                  />
                </div>

                <div className="flex flex-col gap-1.5 md:col-span-2">
                  <label className="text-xs font-semibold text-gray-700">{isAr ? 'القسم / الوحدة' : 'Section / Unit'}</label>
                  <input
                    type="text"
                    value={section}
                    onChange={(e) => setSection(e.target.value)}
                    className="bg-[#FAF8F5] focus:bg-white focus:ring-1 focus:ring-[#50061C] focus:border-[#50061C] border border-gray-200 rounded-xl px-3 py-2 text-sm transition"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-4">
                <button
                  type="submit"
                  className="bg-[#50061C] hover:bg-[#3D0414] text-white font-bold text-xs py-2.5 px-6 rounded-xl transition duration-150 cursor-pointer shadow-sm"
                >
                  {t('prof_save', lang)}
                </button>
              </div>
            </form>
          </div>

          {/* Change Password Card */}
          <div className="bg-white border border-[#E8E1D3] rounded-[22px] p-6 shadow-sm">
            <div className="flex items-center gap-2 border-b border-gray-100 pb-4 mb-6">
              <Shield className="w-5 h-5 text-[#50061C]" />
              <h3 className="font-sans font-extrabold text-[#50061C] text-base">{t('prof_security', lang)}</h3>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-gray-700">{t('prof_cur_pass', lang)}</label>
                <input
                  type="password"
                  value={curPass}
                  onChange={(e) => setCurPass(e.target.value)}
                  required
                  className="bg-[#FAF8F5] focus:bg-white focus:ring-1 focus:ring-[#50061C] focus:border-[#50061C] border border-gray-200 rounded-xl px-3 py-2 text-sm transition ltr"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-gray-700">{t('prof_new_pass', lang)}</label>
                  <input
                    type="password"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    required
                    className="bg-[#FAF8F5] focus:bg-white focus:ring-1 focus:ring-[#50061C] focus:border-[#50061C] border border-gray-200 rounded-xl px-3 py-2 text-sm transition ltr"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-gray-700">{t('prof_confirm_pass', lang)}</label>
                  <input
                    type="password"
                    value={confirmPass}
                    onChange={(e) => setConfirmPass(e.target.value)}
                    required
                    className="bg-[#FAF8F5] focus:bg-white focus:ring-1 focus:ring-[#50061C] focus:border-[#50061C] border border-gray-200 rounded-xl px-3 py-2 text-sm transition ltr"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-4">
                <button
                  type="submit"
                  className="bg-[#B8945A] hover:bg-[#9E7B44] text-white font-bold text-xs py-2.5 px-6 rounded-xl transition duration-150 cursor-pointer shadow-sm"
                >
                  {isAr ? 'تحديث الأمان' : 'Change Password'}
                </button>
              </div>
            </form>
          </div>
        </div>

      </div>
    </div>
  );
}
