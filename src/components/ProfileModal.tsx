// ============================================================
// ProfileModal — Shared profile settings modal
// Used by both CoordinatorDashboard and LecturerDashboard
// ============================================================

import React, { useState } from 'react';
import { User } from '../types';
import { api } from '../lib/api';
import { Settings, X } from 'lucide-react';

interface ProfileModalProps {
  user: User;
  isOpen: boolean;
  onClose: () => void;
  onUpdateUser: (user: User) => void;
}

export function ProfileModal({ user, isOpen, onClose, onUpdateUser }: ProfileModalProps) {
  const [profileName, setProfileName] = useState(user.name);
  const [profileEmail, setProfileEmail] = useState(user.email || '');
  const [profilePassword, setProfilePassword] = useState('');
  const [profileConfirmPassword, setProfileConfirmPassword] = useState('');
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');
  const [updatingProfile, setUpdatingProfile] = useState(false);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    setProfileSuccess('');

    if (!profileName.trim() || !profileEmail.trim()) {
      setProfileError('Name and email are required.');
      return;
    }
    if (profilePassword && profilePassword !== profileConfirmPassword) {
      setProfileError('Passwords do not match.');
      return;
    }
    if (profilePassword && profilePassword.length < 6) {
      setProfileError('Password must be at least 6 characters long.');
      return;
    }

    setUpdatingProfile(true);
    try {
      const updatedUser = await api.updateProfile(
        user.id,
        profileName.trim(),
        profileEmail.trim(),
        profilePassword || undefined
      );
      setProfileSuccess('Profile updated successfully!');
      onUpdateUser(updatedUser);
    } catch (err: any) {
      setProfileError(err.message || 'Failed to update profile.');
    } finally {
      setUpdatingProfile(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="relative z-30" aria-labelledby="profile-modal-title" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm transition-opacity" onClick={onClose} />
      <div className="fixed inset-0 z-30 w-screen overflow-y-auto">
        <div className="flex min-h-full items-end justify-center p-4 text-center sm:items-center sm:p-0">
          <div className="relative transform overflow-hidden rounded-2xl bg-white text-left shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-md border border-slate-200">
            <div className="border-b border-slate-100 px-6 py-4 flex items-center justify-between bg-slate-50">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2" id="profile-modal-title">
                <Settings className="w-5 h-5 text-indigo-600" />
                <span>My Profile Settings</span>
              </h3>
              <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-500 cursor-pointer">
                <X className="h-6 w-6" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleUpdateProfile} className="px-6 py-6 space-y-4">
              {!user.email && (
                <div className="p-3 bg-amber-50 border border-amber-150 rounded-xl text-xs text-amber-800 font-semibold leading-relaxed">
                  ⚠️ Please configure your email address and password to complete your profile setup.
                </div>
              )}

              <div>
                <label htmlFor="profile-name-input" className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Display Name</label>
                <input
                  type="text" id="profile-name-input" required
                  value={profileName} onChange={(e) => setProfileName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 text-sm focus:outline-none focus:border-indigo-500 focus:bg-white"
                />
              </div>

              <div>
                <label htmlFor="profile-email-input" className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Email Address</label>
                <input
                  type="email" id="profile-email-input" required
                  placeholder="e.g. coordinator@university.edu"
                  value={profileEmail} onChange={(e) => setProfileEmail(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 text-sm focus:outline-none focus:border-indigo-500 focus:bg-white"
                />
              </div>

              <hr className="border-slate-100 my-4" />

              <div className="space-y-1">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Change Password</h4>
                <p className="text-[10px] text-slate-400">Leave blank if you do not want to modify your current password.</p>
              </div>

              <div>
                <label htmlFor="profile-pass-input" className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">New Password</label>
                <input
                  type="password" id="profile-pass-input" placeholder="Min 6 characters"
                  value={profilePassword} onChange={(e) => setProfilePassword(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 text-sm focus:outline-none focus:border-indigo-500 focus:bg-white"
                />
              </div>

              <div>
                <label htmlFor="profile-confpass-input" className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Confirm New Password</label>
                <input
                  type="password" id="profile-confpass-input" placeholder="Repeat new password"
                  value={profileConfirmPassword} onChange={(e) => setProfileConfirmPassword(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 text-sm focus:outline-none focus:border-indigo-500 focus:bg-white"
                />
              </div>

              {profileSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-150 rounded-xl text-xs text-emerald-800 font-semibold">{profileSuccess}</div>
              )}
              {profileError && (
                <div className="p-3 bg-red-50 border border-red-150 rounded-xl text-xs text-red-800 font-semibold">{profileError}</div>
              )}

              <div className="flex gap-3 justify-end pt-2">
                <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-semibold text-slate-600 hover:text-slate-800 border border-slate-200 rounded-xl cursor-pointer">Close</button>
                <button type="submit" disabled={updatingProfile} className="px-5 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 disabled:opacity-50 cursor-pointer">
                  {updatingProfile ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
