import React, { useState, useEffect } from 'react';
import { FiArrowLeft, FiMail, FiLock, FiUser, FiCheckCircle, FiAlertCircle, FiActivity, FiTruck, FiShield } from 'react-icons/fi';
import { useShop } from '../../context/ShopContext';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { createPortal } from 'react-dom';

import api from '../../utils/api';

const Notice = ({ notification }) => {
  if (!notification) return null;
  const error = notification.type === 'error';
  return createPortal(
    <div className="fixed inset-x-0 top-4 z-[1001] flex justify-center px-4 pointer-events-none">
      <div role={error ? 'alert' : 'status'} className={`pointer-events-auto w-full max-w-md flex items-start gap-3 rounded-2xl px-4 py-3.5 shadow-raised animate-fade-in ${error ? 'bg-danger text-white' : 'bg-ink text-white'}`}>
        {error ? <FiAlertCircle className="shrink-0 mt-0.5" size={20} /> : <FiCheckCircle className="shrink-0 mt-0.5 text-[#7BD389]" size={20} />}
        <p className="text-[15px] font-medium">{notification.msg}</p>
      </div>
    </div>,
    document.body
  );
};

/** Welcome illustration: the logo in a soft halo with service badges around it.
 *  Built from icons rather than catalog photos so it never repeats or crops an image. */
const HeroIllustration = () => {
  const badges = [
    { icon: FiActivity, label: 'Health monitors', pos: 'left-0 top-[16%]' },
    { icon: FiTruck, label: 'Free delivery', pos: 'right-0 top-[30%]' },
    { icon: FiShield, label: 'Genuine brands', pos: 'left-[6%] bottom-[8%]' },
  ];
  return (
    <div className="relative w-[84%] max-w-[360px] aspect-[5/4]">
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[78%] aspect-square rounded-full bg-gradient-to-b from-[#D5E6FB] to-[#EAF2FD]" />
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[50%] aspect-square rounded-full bg-white/70" />
      <img src="/logo.png" alt="" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[36%] object-contain drop-shadow-xl" />
      {badges.map(({ icon: Icon, label, pos }) => (
        <span key={label} className={`absolute ${pos} inline-flex items-center gap-2 rounded-2xl bg-white pl-2 pr-3 py-2 shadow-raised`}>
          <span className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center"><Icon size={16} /></span>
          <span className="text-[13px] font-bold text-ink whitespace-nowrap">{label}</span>
        </span>
      ))}
    </div>
  );
};

const Auth = () => {
  const { isAuthenticated, isAuthLoading, user, setIsAuthenticated, setUser, openLocationModal } = useShop();
  const navigate = useNavigate();
  const location = useLocation();
  const isAdminPath = location.pathname.includes('/admin');

  // Someone already logged in has no use for this page. The admin console needs an
  // admin account, so a customer can still log in there with another one.
  const shouldLeave = isAuthenticated && (!isAdminPath || ['admin', 'super-admin'].includes(user?.role));

  useEffect(() => {
    if (isAdminPath) {
      setIsLogin(true);
    }
  }, [isAdminPath]);

  // The only redirect after a login, whether it happened here, in another tab or earlier.
  useEffect(() => {
    if (!shouldLeave) return;
    // Everything the sending page passed along (e.g. the checkout form) goes back to it.
    const { from = '/', ...state } = location.state || {};
    navigate(isAdminPath ? '/admin' : from, { replace: true, state });
  }, [shouldLeave, isAdminPath, location.state, navigate]);

  const [isLogin, setIsLogin] = useState(true);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
  });

  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1); // 1: Phone, 2: OTP (for customer)
  const [otp, setOtp] = useState(['', '', '', '']);
  const [notification, setNotification] = useState(null);
  const [resendIn, setResendIn] = useState(0);

  const showNotification = (msg, type = 'success') => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 3500);
  };

  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);


  const handleInputChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleOtpChange = (index, value) => {
    // Paste of the whole code into any box
    const digits = value.replace(/\D/g, '');
    if (digits.length > 1) {
      const next = [...otp];
      digits.slice(0, 4 - index).split('').forEach((d, i) => { next[index + i] = d; });
      setOtp(next);
      const last = Math.min(index + digits.length, 3);
      document.getElementById(`otp-${last}`)?.focus();
      return;
    }
    value = digits;
    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    // Auto-focus move
    if (value !== '' && index < 3) {
      const nextInput = document.getElementById(`otp-${index + 1}`);
      if (nextInput) nextInput.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && otp[index] === '' && index > 0) {
      const prevInput = document.getElementById(`otp-${index - 1}`);
      if (prevInput) prevInput.focus();
    }
  };

  const handleCustomerSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (step === 1) {
        if (form.phone && form.phone.length === 10) {
          await api.post('/auth/send-otp', { phone: form.phone, isLogin: isLogin });
          setStep(2);
          setResendIn(30);
          showNotification(`We sent a 4-digit code to +91 ${form.phone}.`);
        } else {
          showNotification("Enter a valid 10-digit mobile number.", 'error');
        }
      } else {
        const fullOtp = otp.join('');
        const response = await api.post('/auth/verify-otp', {
          phone: form.phone,
          otp: fullOtp,
          name: form.name
        });

        const { token, data } = response.data;
        localStorage.setItem('customer_token', token);
        // The effect above then opens the next page. Push notifications are set up in
        // the background by NotificationListener (App.jsx), so nothing waits for them.
        setUser(data.user);
        setIsAuthenticated(true);
        openLocationModal();
      }
    } catch (err) {
      // A number that isn't registered yet: switch to sign-up so the person can add their name.
      if (step === 1 && isLogin && err.response?.status === 404) {
        setIsLogin(false);
        showNotification("This number isn't registered yet. Add your name to create an account.", 'error');
      } else if (step === 1 && !isLogin && err.response?.status === 409) {
        // The number already has an account: switch to log-in, keeping the number filled in.
        setIsLogin(true);
        showNotification("This mobile number is already registered. Please log in.", 'error');
      } else {
        showNotification(err.response?.data?.message || "Something went wrong. Please try again.", 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  const resendOtp = async () => {
    if (resendIn > 0) return;
    try {
      await api.post('/auth/send-otp', { phone: form.phone, isLogin: isLogin });
      setResendIn(30);
      setOtp(['', '', '', '']);
      showNotification(`We sent a new code to +91 ${form.phone}.`);
    } catch (err) {
      showNotification(err.response?.data?.message || "Couldn't resend the code. Try again.", 'error');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(form.email)) {
      showNotification("Please enter a valid email address.", "error");
      setLoading(false);
      return;
    }

    try {
      if (isLogin) {
        if (!form.email || !form.password) {
          showNotification("Please enter both email and password.", 'error');
          return;
        }

        const response = await api.post('/auth/admin-login', {
          email: form.email,
          password: form.password
        });

        const { token, data } = response.data;
        localStorage.setItem('admin_token', token);
        // The effect above then opens the dashboard.
        setUser(data.user);
        setIsAuthenticated(true);
      } else {
        // Assume registering admin (requires special backend check or invite usually)
        if (form.name && form.email && form.password) {
          const response = await api.post('/auth/register', {
            name: form.name,
            email: form.email,
            password: form.password,
            role: 'admin' // Manually specify for seeding/testing
          });

          const { token, data } = response.data;
          localStorage.setItem('admin_token', token);
          setUser(data.user);
          setIsAuthenticated(true);

          // FCM Token Registration
          const { requestForToken } = await import('../../utils/firebase-config');
          const fcmToken = await requestForToken();
          if (fcmToken) {
            await api.post('/auth/save-fcm-token', { token: fcmToken, platform: 'web' }, {
              headers: { Authorization: `Bearer ${token}` }
            });
          }

          showNotification("Account Created & Authenticated Successfully!");
          const forwardState = location.state?.formData ? { formData: location.state.formData } : null;
          setTimeout(() => navigate('/admin', { state: forwardState }), 1200);
        }
      }
    } catch (err) {
      showNotification(err.response?.data?.message || "Invalid credentials.", 'error');
    } finally {
      setLoading(false);
    }
  };

  // Still checking for a saved login, or on the way to the next page: no form yet.
  if (isAuthLoading || shouldLeave) {
    return (
      <div role="status" aria-label="Loading" className="fixed inset-0 z-[999] bg-white flex items-center justify-center">
        <div className="h-10 w-10 rounded-full border-[3px] border-primary/20 border-t-primary animate-spin" />
      </div>
    );
  }

  /* ---------------------------------------------------------------- */
  /* Customer: phone + OTP                                             */
  /* ---------------------------------------------------------------- */
  if (!isAdminPath) {
    const otpComplete = otp.join('').length === 4;
    return (
      <div className="fixed inset-0 z-[999] bg-white overflow-y-auto lg:flex">
        {/* Illustration panel */}
        <div className="relative lg:w-1/2 lg:min-h-full bg-gradient-to-b from-[#E8F1FD] to-[#F3F7FD] flex flex-col items-center pt-[max(env(safe-area-inset-top),16px)] pb-16 lg:pb-0 lg:justify-center">
          <Link to="/" className="absolute left-3 top-[max(env(safe-area-inset-top),12px)] w-11 h-11 rounded-full flex items-center justify-center text-ink hover:bg-white/70" aria-label="Back to store">
            <FiArrowLeft size={22} />
          </Link>
          <div className="mt-14 lg:mt-0 w-full flex justify-center">
            <HeroIllustration />
          </div>
          <p className="hidden lg:block mt-10 max-w-sm text-center text-lg text-ink-soft">
            Mobility aids, health monitors and home care essentials, delivered to your door.
          </p>
        </div>

        {/* Form panel */}
        <div className="relative -mt-10 lg:mt-0 lg:w-1/2 rounded-t-[2rem] lg:rounded-none bg-white px-6 sm:px-10 pt-8 pb-[max(env(safe-area-inset-bottom),32px)] lg:flex lg:items-center lg:justify-center">
          <div className="w-full max-w-md mx-auto">
            {step === 1 ? (
              <>
                <h1 className="text-[34px] lg:text-[44px] font-extrabold text-ink leading-tight tracking-tight">Care, delivered.</h1>
                <p className="mt-2 text-[17px] text-ink-muted">
                  {isLogin ? 'Log in or sign up with your mobile number.' : 'Create your account with your mobile number.'}
                </p>
              </>
            ) : (
              <>
                <button type="button" onClick={() => { setStep(1); setOtp(['', '', '', '']); }} className="-ml-1 mb-4 inline-flex items-center gap-1.5 text-[15px] font-bold text-primary">
                  <FiArrowLeft size={18} /> Change number
                </button>
                <h1 className="text-[30px] lg:text-[38px] font-extrabold text-ink leading-tight tracking-tight">Enter the code</h1>
                <p className="mt-2 text-[17px] text-ink-muted">We sent a 4-digit code to <span className="font-bold text-ink">+91 {form.phone}</span></p>
              </>
            )}

            <form onSubmit={handleCustomerSubmit} className="mt-8 space-y-5" noValidate>
              {!isLogin && step === 1 && (
                <div>
                  <label htmlFor="auth-name" className="field-label">Full name</label>
                  <div className="relative">
                    <FiUser className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-faint" size={18} />
                    <input
                      id="auth-name"
                      type="text"
                      name="name"
                      autoComplete="name"
                      value={form.name}
                      onChange={handleInputChange}
                      required={!isLogin}
                      placeholder="Your name"
                      className="field h-14 pl-11 text-[17px]"
                    />
                  </div>
                </div>
              )}

              {step === 1 ? (
                <div>
                  <label htmlFor="auth-phone" className="field-label">Mobile number</label>
                  <div className="flex items-center h-14 rounded-2xl border-2 border-primary/70 bg-white focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/10 transition">
                    <span className="pl-4 pr-3 text-[17px] font-bold text-ink border-r border-line-strong">+91</span>
                    <input
                      id="auth-phone"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      name="phone"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                      required
                      maxLength={10}
                      placeholder="Enter 10-digit number"
                      className="flex-1 min-w-0 h-full bg-transparent px-3 text-[17px] text-ink placeholder:text-ink-faint outline-none"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label htmlFor="otp-0" className="field-label">4-digit code</label>
                  <div className="flex justify-between gap-2 sm:gap-3">
                    {otp.map((digit, index) => (
                      <input
                        key={index}
                        id={`otp-${index}`}
                        type="text"
                        inputMode="numeric"
                        autoComplete={index === 0 ? "one-time-code" : "off"}
                        aria-label={`Digit ${index + 1}`}
                        maxLength={index === 0 ? 4 : 1}
                        value={digit}
                        onChange={(e) => handleOtpChange(index, e.target.value)}
                        onKeyDown={(e) => handleKeyDown(index, e)}
                        className="w-full min-w-0 h-14 lg:h-16 rounded-2xl border-2 border-line-strong bg-white text-center text-2xl font-bold text-ink outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
                      />
                    ))}
                  </div>
                  <p className="mt-3 text-[15px] text-ink-muted">
                    Didn't get it?{' '}
                    <button type="button" onClick={resendOtp} disabled={resendIn > 0} className="font-bold text-primary disabled:text-ink-faint">
                      {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
                    </button>
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || (step === 1 ? form.phone.length !== 10 || (!isLogin && !form.name.trim()) : !otpComplete)}
                className="btn-cta btn-lg w-full text-[17px]"
              >
                {loading ? 'Please wait…' : step === 1 ? 'Continue' : 'Verify and continue'}
              </button>
            </form>

            {step === 1 && (
              <p className="mt-5 text-center text-[15px] text-ink-muted">
                {isLogin ? 'New to Carewellmart? ' : 'Already have an account? '}
                <button type="button" onClick={() => setIsLogin(!isLogin)} className="font-bold text-primary">
                  {isLogin ? 'Create an account' : 'Log in'}
                </button>
              </p>
            )}

            <p className="mt-8 text-center text-sm text-ink-muted leading-relaxed">
              By continuing, you agree to our{' '}
              <Link to="/terms-conditions" className="font-semibold text-primary">Terms of Use</Link> and{' '}
              <Link to="/privacy-policy" className="font-semibold text-primary">Privacy Policy</Link>.
            </p>
          </div>
        </div>
        <Notice notification={notification} />
      </div>
    );
  }

  /* ---------------------------------------------------------------- */
  /* Admin: email + password                                           */
  /* ---------------------------------------------------------------- */
  return (
    <div className="fixed inset-0 z-[999] bg-surface overflow-y-auto flex">
      <div className="hidden lg:flex lg:w-[44%] bg-gradient-to-br from-primary-deep via-primary-dark to-primary text-white flex-col justify-between p-12">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="" className="w-12 h-12 object-contain bg-white rounded-2xl p-1" />
          <span className="text-xl font-extrabold">Carewellmart Admin</span>
        </div>
        <div>
          <h2 className="text-[40px] font-extrabold leading-tight">Run your store<br />from one place.</h2>
          <p className="mt-4 text-white/75 text-lg max-w-sm">Orders, products, customers, payments and support, all in the admin console.</p>
        </div>
        <p className="text-sm text-white/60">Authorised staff only</p>
      </div>

      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <img src="/logo.png" alt="" className="w-12 h-12 object-contain" />
            <span className="text-xl font-extrabold text-ink">Carewellmart Admin</span>
          </div>
          <div className="card p-6 sm:p-8 shadow-card">
            <h1 className="text-[28px] font-extrabold text-ink">Log in</h1>
            <p className="mt-1 text-[15px] text-ink-muted">Use your admin email and password.</p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="admin-email" className="field-label">Email address</label>
                <div className="relative">
                  <FiMail className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-faint" size={18} />
                  <input
                    id="admin-email"
                    type="email"
                    name="email"
                    autoComplete="username"
                    value={form.email}
                    onChange={handleInputChange}
                    required
                    placeholder="admin@company.com"
                    className="field pl-11"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="admin-password" className="field-label">Password</label>
                <div className="relative">
                  <FiLock className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-faint" size={18} />
                  <input
                    id="admin-password"
                    type="password"
                    name="password"
                    autoComplete="current-password"
                    value={form.password}
                    onChange={handleInputChange}
                    required
                    placeholder="••••••••"
                    className="field pl-11"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || (!form.email || !form.password)}
                className="btn-primary btn-md w-full !mt-6"
              >
                {loading ? 'Logging in…' : 'Log in to admin'}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-ink-muted leading-relaxed">
              By logging in, you agree to our{' '}
              <Link to="/terms-conditions" className="font-semibold text-primary">Terms of Use</Link> and{' '}
              <Link to="/privacy-policy" className="font-semibold text-primary">Privacy Policy</Link>.
            </p>
          </div>
          <Link to="/" className="mt-6 inline-flex items-center gap-1.5 text-[15px] font-semibold text-ink-muted hover:text-primary">
            <FiArrowLeft size={16} /> Back to store
          </Link>
        </div>
      </div>
      <Notice notification={notification} />
    </div>
  );
};

export default Auth;
