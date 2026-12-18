import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Zap, Eye, EyeOff, ArrowRight, GitBranch, Activity, Shield, MoveUpRight, Code2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import AuthBubbles from '../../components/ui/AuthBubbles';
import ThemeToggle from '../../components/ui/ThemeToggle';
import toast from 'react-hot-toast';

const FEATURES = [
  { icon: GitBranch, text: 'Every release, traced from commit to production' },
  { icon: Activity, text: 'Live health visibility across your environments' },
  { icon: Shield, text: 'One incident timeline for the whole team' },
];

const DEMO_ACCOUNTS = [
  { role: 'developer', label: 'Developer demo', icon: Code2, email: import.meta.env.VITE_DEMO_EMAIL || '', password: import.meta.env.VITE_DEMO_PASSWORD || '' },
  { role: 'admin', label: 'Admin demo', icon: Shield, email: import.meta.env.VITE_DEMO_ADMIN_EMAIL || '', password: import.meta.env.VITE_DEMO_ADMIN_PASSWORD || '' },
];

const Brand = ({ compact = false }) => (
  <div className={`auth-brand ${compact ? 'auth-brand-compact' : ''}`}>
    <span className="brand-mark"><Zap size={16} className="text-[#071016]" strokeWidth={2.5} /></span>
    <span>Deploy<span className="text-cyan-300">X</span></span>
  </div>
);

const Login = () => {
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (credentials) => {
    setLoading(true);
    try {
      await login(credentials.email, credentials.password);
      toast.success('Welcome back');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    return handleLogin(form);
  };

  const fillDemoCredentials = (account) => {
    if (!account.email || !account.password) {
      toast.error('Demo credentials are not configured');
      return;
    }
    setForm({ email: account.email, password: account.password });
    toast.success(`${account.label} credentials filled. Click Sign in to continue.`);
  };

  return (
    <div className="auth-page">
      <aside className="auth-aside">
        <div className="auth-grid" />
        <AuthBubbles />
        <div className="auth-aside-content">
          <Brand />
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="auth-story"
          >
            <div className="auth-eyebrow"><span className="auth-eyebrow-dot" /> THE RELEASE CONTROL PLANE</div>
            <h1>Ship with<br /><span>confidence.</span></h1>
            <p className="auth-story-copy">Everything your team needs to keep software moving and services dependable.</p>

            <div className="auth-product-visual" aria-hidden="true">
              <div className="auth-orbit auth-orbit-one" />
              <div className="auth-orbit auth-orbit-two" />
              <div className="auth-platform">
                <div className="auth-platform-edge" />
                <div className="auth-platform-content">
                  <div className="auth-visual-topline"><span>DEPLOYMENT PIPELINE</span><span className="auth-visual-live"><i /> LIVE</span></div>
                  <div className="auth-pipeline">
                    <span className="auth-pipeline-node passed"><GitBranch size={13} /></span><i className="passed" />
                    <span className="auth-pipeline-node passed"><Shield size={13} /></span><i className="passed" />
                    <span className="auth-pipeline-node active"><Zap size={13} /></span><i />
                    <span className="auth-pipeline-node"><Activity size={13} /></span>
                  </div>
                  <div className="auth-visual-bottom"><span>commit verified</span><span>production</span></div>
                </div>
              </div>
              <div className="auth-float-tag"><span className="status-ring healthy" /> Environment stable</div>
              <div className="auth-float-version"><span>RELEASE</span><strong>v2.8.4</strong></div>
            </div>

            <div className="auth-feature-list">
              {FEATURES.map(({ icon: Icon, text }, index) => (
                <motion.div key={text} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.22 + index * 0.08 }} className="auth-feature">
                  <span><Icon size={14} /></span><p>{text}</p>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>
        <div className="auth-aside-footer"><span>BUILT FOR TEAMS THAT SHIP</span><span>DEPLOYX / 01</span></div>
      </aside>

      <main className="auth-main">
        <div className="auth-theme-control"><ThemeToggle compact /></div>
        <div className="auth-mobile-brand"><Brand compact /></div>
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
          className="auth-form-wrap"
        >
          <div className="auth-form-heading">
            <span className="auth-kicker">YOUR WORKSPACE AWAITS</span>
            <h2>Welcome back</h2>
            <p>Sign in to pick up where your team left off.</p>
          </div>
          <form onSubmit={handleSubmit} className="auth-form">
            <div className="auth-field">
              <label className="label" htmlFor="login-email">Work email</label>
              <input id="login-email" type="email" className="input auth-input" placeholder="you@company.com"
                value={form.email} onChange={event => setForm(p => ({ ...p, email: event.target.value }))}
                required autoComplete="email" />
            </div>
            <div className="auth-field">
              <div className="flex items-center justify-between">
                <label className="label mb-0" htmlFor="login-password">Password</label>
              </div>
              <div className="relative">
                <input id="login-password" type={showPass ? 'text' : 'password'} className="input auth-input pr-11"
                  placeholder="Enter your password" value={form.password}
                  onChange={event => setForm(p => ({ ...p, password: event.target.value }))}
                  required autoComplete="current-password" />
                <button type="button" aria-label={showPass ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPass(p => !p)} className="auth-password-toggle">
                  {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>
            <button type="submit" className="btn btn-primary auth-submit" disabled={loading}>
              {loading ? <><span className="auth-button-spinner" />Signing in</> : <>Sign in to DeployX <ArrowRight size={15} /></>}
            </button>
            <div className="auth-demo-options">
              {DEMO_ACCOUNTS.map(({ role, label, icon: Icon, ...credentials }) => (
                <button key={role} type="button" onClick={() => fillDemoCredentials({ label, ...credentials })}
                  className={`auth-demo-button auth-demo-${role}`} disabled={loading}>
                  <Icon size={14} /> Use {label}
                </button>
              ))}
            </div>
          </form>

          <div className="auth-form-foot">
            <span>New to DeployX?</span>
            <Link to="/register">Create your account <MoveUpRight size={13} /></Link>
          </div>
          <div className="auth-security-note"><Shield size={13} /> Secure access protected by encrypted authentication</div>
        </motion.section>
        <footer className="auth-main-footer"><span>DEPLOYX OPERATIONS CLOUD</span><span>RELEASES / RELIABILITY / RESPONSE</span></footer>
      </main>
    </div>
  );
};

export default Login;
