import React, { useEffect, useState } from 'react';
import { User, Invitation } from '../types';
import { api } from '../lib/api';
import { Shield, Key, Mail, ArrowLeft, UserPlus, CheckCircle, Lock, AlertTriangle } from 'lucide-react';

interface LoginProps {
  onLogin: (user: User) => void;
}

export function Login({ onLogin }: LoginProps) {
  const [loading, setLoading] = useState(false);
  
  // Normal Login states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Invitation / Registration states
  const [isAcceptingInvite, setIsAcceptingInvite] = useState(false);
  const [inviteToken, setInviteToken] = useState('');
  const [verifyingInvite, setVerifyingInvite] = useState(false);
  const [inviteDetails, setInviteDetails] = useState<Invitation | null>(null);
  const [inviteError, setInviteError] = useState('');
  
  // Registration Profile setup states
  const [registerName, setRegisterName] = useState('');
  const [registerEmail, setRegisterEmail] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [registerConfirmPassword, setRegisterConfirmPassword] = useState('');
  const [registering, setRegistering] = useState(false);

  useEffect(() => {
    // Check if token in URL hash or query for direct navigation simulation
    const hashParams = new URLSearchParams(window.location.hash.substring(1));
    const tokenFromHash = hashParams.get('invite');
    if (tokenFromHash) {
      setInviteToken(tokenFromHash);
      setIsAcceptingInvite(true);
      handleVerifyToken(tokenFromHash);
    }
  }, []);

  const handleVerifyToken = async (tokenToVerify?: string) => {
    const token = tokenToVerify || inviteToken;
    if (!token.trim()) {
      setInviteError('Please enter a valid invitation code.');
      return;
    }
    setVerifyingInvite(true);
    setInviteError('');
    setInviteDetails(null);
    try {
      const details = await api.getInvitation(token.trim());
      if (details.status === 'accepted') {
        setInviteError('This invitation has already been accepted. Please sign in with your email and password.');
      } else {
        setInviteDetails(details);
        setRegisterName(details.name);
        setRegisterEmail(details.email || '');
      }
    } catch (e: any) {
      setInviteError(e.message || 'Invitation code not found or expired. Please verify and try again.');
    } finally {
      setVerifyingInvite(false);
    }
  };

  const handleNormalLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setLoginError('Email and password are required.');
      return;
    }
    setLoginLoading(true);
    setLoginError('');
    try {
      const res = await api.login(email.trim(), password);
      if (res.success && res.user) {
        onLogin(res.user);
      }
    } catch (e: any) {
      setLoginError(e.message || 'Invalid email or password.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleAcceptInviteAndSetupProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteDetails) return;
    if (!registerName.trim() || !registerEmail.trim() || !registerPassword) {
      setInviteError('All fields are required.');
      return;
    }
    if (registerPassword !== registerConfirmPassword) {
      setInviteError('Passwords do not match.');
      return;
    }
    if (registerPassword.length < 6) {
      setInviteError('Password must be at least 6 characters long.');
      return;
    }

    setRegistering(true);
    setInviteError('');
    try {
      const res = await api.acceptInvitation(
        inviteDetails.id,
        registerName.trim(),
        registerEmail.trim(),
        registerPassword
      );
      if (res.success && res.user) {
        onLogin(res.user);
      }
    } catch (e: any) {
      setInviteError(e.message || 'Failed to register account.');
    } finally {
      setRegistering(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 py-12 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="w-full max-w-md bg-white p-8 rounded-2xl border border-slate-200 shadow-sm transition-all duration-300">
        
        {isAcceptingInvite ? (
          <div>
            <button
              onClick={() => {
                setIsAcceptingInvite(false);
                setInviteDetails(null);
                setInviteError('');
                setInviteToken('');
                setRegisterPassword('');
                setRegisterConfirmPassword('');
              }}
              className="mb-6 flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-950 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Sign In
            </button>

            <div>
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Key className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-center text-2xl font-bold tracking-tight text-slate-900">
                First-Time Account Setup
              </h2>
              <p className="mt-1.5 text-center text-sm text-slate-500 mb-6">
                {!inviteDetails
                  ? 'Enter the invitation code sent to you by your coordinator.'
                  : 'Configure your login credentials to activate your account.'}
              </p>
            </div>

            {!inviteDetails ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Invitation Code</label>
                  <input
                    type="text"
                    placeholder="Paste your invitation code here"
                    value={inviteToken}
                    onChange={(e) => setInviteToken(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 px-4 text-sm font-mono focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
                {inviteError && (
                  <p className="text-sm font-medium text-rose-600 bg-rose-50 p-3 rounded-lg border border-rose-100 flex gap-2 items-start">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{inviteError}</span>
                  </p>
                )}
                <button
                  type="button"
                  disabled={verifyingInvite}
                  onClick={() => handleVerifyToken()}
                  className="w-full flex justify-center items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-100 hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                >
                  {verifyingInvite ? 'Verifying Code...' : 'Verify Invitation Code'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleAcceptInviteAndSetupProfile} className="space-y-4">
                <div className="bg-indigo-50/50 p-4 rounded-xl border border-indigo-150 space-y-2">
                  <div className="flex items-center gap-2 text-indigo-800">
                    <CheckCircle className="w-5 h-5 shrink-0" />
                    <span className="font-bold text-sm">Token Verified — Setup Required</span>
                  </div>
                  <div className="text-xs text-slate-600 leading-relaxed">
                    Welcome, <strong>{inviteDetails?.name}</strong>! You must set your login email and password below to activate your account. This is a <strong>one-time setup</strong>.
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Display Name</label>
                  <input
                    type="text"
                    required
                    value={registerName}
                    onChange={(e) => setRegisterName(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    Email Address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="your-real-email@example.com"
                    value={registerEmail}
                    onChange={(e) => setRegisterEmail(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  />
                  <span className="text-[10px] text-amber-600 mt-1 block font-medium">
                    Required — this will be your login email. You cannot use the temporary invitation email.
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                      Password <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="password"
                      required
                      placeholder="Min 6 characters"
                      value={registerPassword}
                      onChange={(e) => setRegisterPassword(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                      Confirm <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="password"
                      required
                      placeholder="Repeat password"
                      value={registerConfirmPassword}
                      onChange={(e) => setRegisterConfirmPassword(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                {inviteError && (
                  <p className="text-sm font-medium text-rose-600 bg-rose-50 p-3 rounded-lg border border-rose-100 flex gap-2 items-start">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{inviteError}</span>
                  </p>
                )}

                <button
                  type="submit"
                  disabled={registering}
                  className="w-full flex justify-center items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-100 hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  {registering ? 'Activating Account...' : 'Activate Account & Sign In'}
                </button>
              </form>
            )}

          </div>
        ) : (
          <div>
            <div>
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600 shadow-lg shadow-indigo-200 text-white">
                <Shield className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="mt-6 text-center text-2xl font-bold tracking-tight text-slate-900">
                Sign in to COREVAULT
              </h2>
              <p className="mt-1.5 text-center text-sm text-slate-500 mb-6">
                Enter your secure academic email credentials.
              </p>
            </div>

            <form onSubmit={handleNormalLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Email Address</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <Mail className="w-4 h-4" />
                  </span>
                  <input
                    type="email"
                    required
                    placeholder="name@corevault.edu"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 pl-10 pr-4 text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Password</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <Lock className="w-4 h-4" />
                  </span>
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 pl-10 pr-4 text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {loginError && (
                <p className="text-sm font-medium text-rose-600 bg-rose-50 p-3 rounded-lg border border-rose-100 flex gap-2 items-start">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{loginError}</span>
                </p>
              )}

              <button
                type="submit"
                disabled={loginLoading}
                className="w-full flex justify-center items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-100 hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                {loginLoading ? 'Signing In...' : 'Sign In'}
              </button>
            </form>

            <div className="mt-6 pt-4 border-t border-slate-100 text-center">
              <p className="text-sm text-slate-500">
                First time here?{' '}
                <button
                  onClick={() => setIsAcceptingInvite(true)}
                  className="font-bold text-emerald-600 hover:text-emerald-800 transition-colors focus:outline-none cursor-pointer"
                >
                  Setup Account with Invitation Code
                </button>
              </p>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
