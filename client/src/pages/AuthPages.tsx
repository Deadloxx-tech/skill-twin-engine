import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Check, Code2, KeyRound, Lock, Mail, Sparkles, User } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest } from '../lib/api';

function InclinedAuthStage({ initialMode }: { initialMode: 'login' | 'register' }) {
  const { login, loginWithOtp, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);

  // Login & OTP / Forgot Password state
  const [loginSubMode, setLoginSubMode] = useState<'password' | 'otp' | 'forgot'>('password');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [loginInfo, setLoginInfo] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Register state
  const [fullName, setFullName] = useState(() => searchParams.get('name') || '');
  const [regEmail, setRegEmail] = useState(() => searchParams.get('email') || '');
  const [targetRole, setTargetRole] = useState('Full Stack Engineer');
  const [weeklyHours, setWeeklyHours] = useState(10);
  const [regPassword, setRegPassword] = useState('');
  const [regError, setRegError] = useState('');
  const [regLoading, setRegLoading] = useState(false);

  useEffect(() => {
    setMode(location.pathname.includes('register') ? 'register' : 'login');
  }, [location.pathname]);

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    navigate(next === 'login' ? '/login' : '/register', { replace: true });
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      const signedInUser = await login(loginEmail, loginPassword);
      navigate(signedInUser.role === 'admin' ? '/admin' : '/studio');
    } catch (err) {
      setLoginError(err instanceof ApiError ? err.message : 'Unable to sign in');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleSendLoginOtp = async () => {
    setLoginError('');
    setLoginInfo('');
    setLoginLoading(true);
    try {
      const res = await apiRequest<{ ok: boolean; message: string; devOtpPreview?: string }>('/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({ email: loginEmail, purpose: 'login_otp' }),
      });
      setOtpSent(true);
      setLoginInfo(res.devOtpPreview ? `${res.message} (Local preview OTP: ${res.devOtpPreview})` : res.message);
    } catch (err) {
      setLoginError(err instanceof ApiError ? err.message : 'Could not send OTP');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleOtpLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      const signedInUser = await loginWithOtp(loginEmail, otpCode);
      navigate(signedInUser.role === 'admin' ? '/admin' : '/studio');
    } catch (err) {
      setLoginError(err instanceof ApiError ? err.message : 'Invalid or expired OTP');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleForgotSend = async () => {
    setLoginError('');
    setLoginInfo('');
    setLoginLoading(true);
    try {
      const res = await apiRequest<{ ok: boolean; message: string; devOtpPreview?: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: loginEmail }),
      });
      setOtpSent(true);
      setLoginInfo(res.devOtpPreview ? `${res.message} (Local preview OTP: ${res.devOtpPreview})` : res.message);
    } catch (err) {
      setLoginError(err instanceof ApiError ? err.message : 'Could not send reset code');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginInfo('');
    setLoginLoading(true);
    try {
      await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email: loginEmail, code: otpCode, newPassword }),
      });
      setLoginSubMode('password');
      setOtpSent(false);
      setOtpCode('');
      setNewPassword('');
      setLoginInfo('Password updated cleanly! Sign in with your new password.');
    } catch (err) {
      setLoginError(err instanceof ApiError ? err.message : 'Reset failed');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');
    setRegLoading(true);
    try {
      await register({
        fullName,
        email: regEmail,
        password: regPassword,
        targetRole,
        weeklyHours,
      });
      navigate('/studio');
    } catch (err) {
      if (err instanceof ApiError && err.details) {
        const flat = Object.values(err.details as Record<string, string[]>).flat();
        setRegError(flat[0] || err.message);
      } else {
        setRegError(err instanceof ApiError ? err.message : 'Registration failed');
      }
    } finally {
      setRegLoading(false);
    }
  };

  const isLogin = mode === 'login';

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col justify-center px-4 py-10 relative overflow-hidden">
      {/* Minimal Top Navigation */}
      <div className="fixed top-5 left-5 right-5 z-30 flex items-center justify-between max-w-5xl mx-auto">
        <div className="flex items-center gap-3">
          <BrandLogo to="/" size="sm" />
          <Link
            to="/"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Home
          </Link>
        </div>

        {/* Quick Mode Pill */}
        <div className="inline-flex items-center p-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-medium">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`px-3.5 py-1 rounded-full transition-colors cursor-pointer ${
              isLogin ? 'bg-[var(--pill-bg)] text-[var(--pill-fg)]' : 'text-[var(--text-secondary)]'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`px-3.5 py-1 rounded-full transition-colors cursor-pointer ${
              !isLogin ? 'bg-[var(--pill-bg)] text-[var(--pill-fg)]' : 'text-[var(--text-secondary)]'
            }`}
          >
            Sign up
          </button>
        </div>
      </div>

      {/* Inclined Sliding Stage */}
      <div className="w-full max-w-5xl mx-auto mt-10 animate-inclined-enter">
        <div className="relative rounded-[26px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-2xl overflow-hidden min-h-[580px] grid grid-cols-1 md:grid-cols-2">
          {/* LEFT SLOT: Create Account Form (visible when mode === 'register') */}
          <div
            className={`p-8 sm:p-12 flex flex-col justify-center transition-all duration-500 ${
              !isLogin
                ? 'opacity-100 translate-x-0 pointer-events-auto animate-slide-left'
                : 'hidden md:flex md:opacity-0 md:-translate-x-8 md:pointer-events-none'
            }`}
          >
            <div className="mb-6">
              <span className="text-[11px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
                02 · New Workspace
              </span>
              <h1 className="text-3xl font-medium tracking-[-0.03em] mt-1">Create your space.</h1>
              <p className="text-xs text-[var(--text-secondary)] mt-1.5">
                Start benchmarking your skills and practicing in the Arena.
              </p>
            </div>

            {regError && (
              <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-500 dark:text-red-300">
                {regError}
              </div>
            )}

            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">Full name</label>
                <div className="relative">
                  <User className="h-3.5 w-3.5 text-[var(--text-muted)] absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Aarav Sharma"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl text-xs spark-input"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">Email address</label>
                <div className="relative">
                  <Mail className="h-3.5 w-3.5 text-[var(--text-muted)] absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="name@university.edu"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl text-xs spark-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">Target role</label>
                  <input
                    type="text"
                    required
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs spark-input"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                    Weekly hours
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={80}
                    value={weeklyHours}
                    onChange={(e) => setWeeklyHours(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs spark-input"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">Password</label>
                <div className="relative">
                  <Lock className="h-3.5 w-3.5 text-[var(--text-muted)] absolute left-3.5 top-3" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="e.g. SkillTwin2026"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl text-xs spark-input"
                  />
                </div>
                <p className="text-[10px] text-[var(--text-muted)] mt-1">
                  8+ chars with uppercase, lowercase, and a number.
                </p>
              </div>

              <button
                type="submit"
                disabled={regLoading}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 py-3 text-xs font-semibold spark-pill-primary disabled:opacity-50 cursor-pointer"
              >
                {regLoading ? 'Creating account...' : 'Create workspace'}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </form>

            <p className="mt-5 text-center text-xs text-[var(--text-muted)] md:hidden">
              Already have an account?{' '}
              <button type="button" onClick={() => switchMode('login')} className="underline text-[var(--text-primary)]">
                Sign in
              </button>
            </p>
          </div>

          {/* RIGHT SLOT: Sign In Form (visible when mode === 'login') */}
          <div
            className={`p-8 sm:p-12 flex flex-col justify-center transition-all duration-500 ${
              isLogin
                ? 'opacity-100 translate-x-0 pointer-events-auto animate-slide-right'
                : 'hidden md:flex md:opacity-0 md:translate-x-8 md:pointer-events-none'
            }`}
          >
            <div className="mb-6">
              <span className="text-[11px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
                01 · Welcome Back
              </span>
              <h1 className="text-3xl font-medium tracking-[-0.03em] mt-1">
                {loginSubMode === 'forgot'
                  ? 'Reset your password.'
                  : loginSubMode === 'otp'
                    ? 'Sign in with Email OTP.'
                    : 'Sign in to Skill-Twin.'}
              </h1>
              <p className="text-xs text-[var(--text-secondary)] mt-1.5">
                {loginSubMode === 'forgot'
                  ? 'We will email a 6-digit verification code via Nodemailer.'
                  : 'Step back into your Career Studio and Practice Arena.'}
              </p>

              {/* Auth Method Toggle */}
              <div className="mt-4 inline-flex p-1 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[11px] font-medium">
                <button
                  type="button"
                  onClick={() => {
                    setLoginSubMode('password');
                    setLoginError('');
                    setLoginInfo('');
                    setOtpSent(false);
                  }}
                  className={`px-3 py-1 rounded-full cursor-pointer ${
                    loginSubMode === 'password' ? 'bg-[var(--pill-bg)] text-[var(--pill-fg)]' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  Password
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoginSubMode('otp');
                    setLoginError('');
                    setLoginInfo('');
                    setOtpSent(false);
                  }}
                  className={`px-3 py-1 rounded-full cursor-pointer ${
                    loginSubMode === 'otp' ? 'bg-[var(--pill-bg)] text-[var(--pill-fg)]' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  Email OTP
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoginSubMode('forgot');
                    setLoginError('');
                    setLoginInfo('');
                    setOtpSent(false);
                  }}
                  className={`px-3 py-1 rounded-full cursor-pointer ${
                    loginSubMode === 'forgot' ? 'bg-[var(--pill-bg)] text-[var(--pill-fg)]' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  Forgot password?
                </button>
              </div>
            </div>

            {loginError && (
              <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-500 dark:text-red-300">
                {loginError}
              </div>
            )}
            {loginInfo && (
              <div className="mb-4 p-3 rounded-xl bg-[var(--bg-sage)] border border-[var(--accent-sage)]/40 text-xs text-[var(--text-primary)]">
                {loginInfo}
              </div>
            )}

            {loginSubMode === 'password' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="h-3.5 w-3.5 text-[var(--text-muted)] absolute left-3.5 top-3.5" />
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="w-full pl-9 pr-4 py-3 rounded-xl text-xs spark-input"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">Password</label>
                  <div className="relative">
                    <Lock className="h-3.5 w-3.5 text-[var(--text-muted)] absolute left-3.5 top-3.5" />
                    <input
                      type="password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-9 pr-4 py-3 rounded-xl text-xs spark-input"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loginLoading}
                  className="w-full mt-2 inline-flex items-center justify-center gap-2 py-3 text-xs font-semibold spark-pill-primary disabled:opacity-50 cursor-pointer"
                >
                  {loginLoading ? 'Signing in...' : 'Enter workspace'}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </form>
            )}

            {loginSubMode === 'otp' && (
              <form onSubmit={handleOtpLogin} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
                    Email address
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="flex-1 px-3.5 py-2.5 rounded-xl text-xs spark-input"
                    />
                    <button
                      type="button"
                      disabled={loginLoading || !loginEmail.includes('@')}
                      onClick={() => void handleSendLoginOtp()}
                      className="px-4 py-2 text-xs font-semibold spark-pill-ghost cursor-pointer disabled:opacity-50"
                    >
                      {otpSent ? 'Resend' : 'Send OTP'}
                    </button>
                  </div>
                </div>

                {otpSent && (
                  <>
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
                        6-Digit Email OTP
                      </label>
                      <div className="relative">
                        <KeyRound className="h-3.5 w-3.5 text-[var(--text-muted)] absolute left-3.5 top-3.5" />
                        <input
                          type="text"
                          required
                          maxLength={6}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                          placeholder="123456"
                          className="w-full pl-9 pr-4 py-3 rounded-xl text-xs font-mono tracking-widest spark-input"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={loginLoading || otpCode.length !== 6}
                      className="w-full inline-flex items-center justify-center gap-2 py-3 text-xs font-semibold spark-pill-primary disabled:opacity-50 cursor-pointer"
                    >
                      {loginLoading ? 'Verifying...' : 'Verify OTP & Sign in'}
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </form>
            )}

            {loginSubMode === 'forgot' && (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
                    Account Email
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="flex-1 px-3.5 py-2.5 rounded-xl text-xs spark-input"
                    />
                    <button
                      type="button"
                      disabled={loginLoading || !loginEmail.includes('@')}
                      onClick={() => void handleForgotSend()}
                      className="px-4 py-2 text-xs font-semibold spark-pill-ghost cursor-pointer disabled:opacity-50"
                    >
                      {otpSent ? 'Resend' : 'Send Code'}
                    </button>
                  </div>
                </div>

                {otpSent && (
                  <>
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
                        6-Digit Reset Code
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                        placeholder="123456"
                        className="w-full px-3.5 py-2.5 rounded-xl text-xs font-mono tracking-widest spark-input"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
                        New Password
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="8+ chars, upper, lower, digit"
                        className="w-full px-3.5 py-2.5 rounded-xl text-xs spark-input"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loginLoading || otpCode.length !== 6}
                      className="w-full inline-flex items-center justify-center gap-2 py-3 text-xs font-semibold spark-pill-primary disabled:opacity-50 cursor-pointer"
                    >
                      {loginLoading ? 'Updating password...' : 'Reset Password'}
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </form>
            )}

            <p className="mt-6 text-center text-xs text-[var(--text-muted)] md:hidden">
              New here?{' '}
              <button
                type="button"
                onClick={() => switchMode('register')}
                className="underline text-[var(--text-primary)]"
              >
                Create an account
              </button>
            </p>
          </div>

          {/* DYNAMIC INCLINED SLIDING OVERLAY PANEL (Desktop) */}
          <div
            className="hidden md:flex absolute inset-y-0 left-0 w-[53%] z-20 transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              transform: isLogin ? 'translateX(0%)' : 'translateX(89%)',
              clipPath: isLogin
                ? 'polygon(0 0, 100% 0, 91% 100%, 0 100%)'
                : 'polygon(9% 0, 100% 0, 100% 100%, 0 100%)',
            }}
          >
            <div className="w-full h-full bg-[var(--bg-sage)] border-r border-l border-[var(--border-hairline)] p-10 lg:p-12 flex flex-col justify-between">
              <div className="flex items-center gap-2 font-semibold text-sm">
                <span className="h-6 w-6 rounded-full border border-[var(--text-primary)]/40 flex items-center justify-center">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--text-primary)]" />
                </span>
                <span>skilltwin</span>
              </div>

              {/* Subtle Inclined Preview Card */}
              <div
                className={`space-y-6 transition-transform duration-500 ${
                  isLogin ? 'pr-6' : 'pl-6'
                }`}
              >
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px] font-medium">
                  <Sparkles className="h-3 w-3 text-[var(--accent-sage)]" />
                  {isLogin ? 'New to Skill-Twin?' : 'Already have a workspace?'}
                </div>

                <h2 className="text-3xl font-medium tracking-[-0.03em] leading-[1.1]">
                  {isLogin
                    ? 'A fresh start. Build your skill twin.'
                    : 'Your progress is waiting for you.'}
                </h2>

                <p className="text-xs text-[var(--text-secondary)] leading-relaxed max-w-xs">
                  {isLogin
                    ? 'Create an account to benchmark resumes against live market demand and solve challenges with Koda AI.'
                    : 'Sign back in to inspect saved role roadmaps, live job market shifts, and your Arena streak.'}
                </p>

                {/* Tilted Mini Credential Card */}
                <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 shadow-lg transform -rotate-2 max-w-xs space-y-2">
                  <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <Code2 className="h-3 w-3" /> STUDIO + ARENA
                    </span>
                    <span className="text-emerald-500">ACTIVE</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-medium">
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                    10 coding & SQL tracks + Live WebSockets
                  </div>
                </div>
              </div>

              <div className={isLogin ? 'pr-6' : 'pl-6'}>
                <button
                  type="button"
                  onClick={() => switchMode(isLogin ? 'register' : 'login')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold spark-pill-ghost bg-[var(--bg-surface)] cursor-pointer"
                >
                  {isLogin ? 'Create an account' : 'Sign in instead'}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <ThemeToggle floating />
    </div>
  );
}

export function LoginPage() {
  return <InclinedAuthStage initialMode="login" />;
}

export function RegisterPage() {
  return <InclinedAuthStage initialMode="register" />;
}
