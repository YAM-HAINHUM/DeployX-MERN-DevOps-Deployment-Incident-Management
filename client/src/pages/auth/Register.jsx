import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Zap, ArrowRight, Shield, Users, GitBranch, Activity, MoveUpRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import AuthBubbles from '../../components/ui/AuthBubbles';
import ThemeToggle from '../../components/ui/ThemeToggle';
import toast from 'react-hot-toast';

const Register = () => {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (form.password.length < 6) return toast.error('Password must be at least 6 characters');
    setLoading(true);
    try {
      await register(form);
      toast.success('Account created');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <aside className="auth-aside auth-aside-register">
        <div className="auth-grid" />
        <AuthBubbles />
        <div className="auth-aside-content">
          <div className="auth-brand"><span className="brand-mark"><Zap size={16} className="text-[#071016]" strokeWidth={2.5} /></span><span>Deploy<span className="text-cyan-300">X</span></span></div>
          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }} className="auth-story">
            <div className="auth-eyebrow"><span className="auth-eyebrow-dot" /> A CALMER WAY TO OPERATE</div>
            <h1>Make every<br /><span>release count.</span></h1>
            <p className="auth-story-copy">Bring releases, service health and incident response into one considered workspace.</p>
            <div className="register-composition" aria-hidden="true">
              <div className="register-composition-back"><span /><span /><span /></div>
              <div className="register-composition-panel">
                <div className="register-panel-top"><span>DEPLOYX / WORKSPACE</span><span className="register-panel-menu">•••</span></div>
                <div className="register-illustration-bars"><i /><i /><i /><i /><i /><i /><i /><i /></div>
                <div className="register-illustration-base"><span /><span /><span /></div>
              </div>
              <div className="register-orbit"><GitBranch size={16} /></div>
              <div className="register-orbit register-orbit-second"><Activity size={15} /></div>
            </div>
            <div className="auth-register-points">
              <div><span>01</span><p>Keep releases visible from first commit to rollout.</p></div>
              <div><span>02</span><p>Know what is healthy before customers notice.</p></div>
              <div><span>03</span><p>Give every incident a clear owner and timeline.</p></div>
            </div>
          </motion.div>
        </div>
        <div className="auth-aside-footer"><span>ONE VIEW. BETTER OPERATIONS.</span><span>DEPLOYX / 02</span></div>
      </aside>

      <main className="auth-main">
        <div className="auth-theme-control"><ThemeToggle compact /></div>
        <div className="auth-mobile-brand">
          <div className="auth-brand auth-brand-compact"><span className="brand-mark"><Zap size={16} className="text-[#071016]" strokeWidth={2.5} /></span><span>Deploy<span className="text-cyan-300">X</span></span></div>
        </div>
        <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }} className="auth-form-wrap">
          <div className="auth-form-heading">
            <span className="auth-kicker">GET YOUR TEAM MOVING</span>
            <h2>Create your account</h2>
            <p>Start a workspace for your release operations.</p>
          </div>
          <form onSubmit={handleSubmit} className="auth-form">
            <div className="auth-field">
              <label className="label" htmlFor="register-name">Full name</label>
              <input id="register-name" className="input auth-input" placeholder="Jane Smith" value={form.name}
                onChange={event => setForm(p => ({ ...p, name: event.target.value }))} required autoComplete="name" />
            </div>
            <div className="auth-field">
              <label className="label" htmlFor="register-email">Work email</label>
              <input id="register-email" type="email" className="input auth-input" placeholder="you@company.com" value={form.email}
                onChange={event => setForm(p => ({ ...p, email: event.target.value }))} required autoComplete="email" />
            </div>
            <div className="auth-field">
              <label className="label" htmlFor="register-password">Password</label>
              <input id="register-password" type="password" className="input auth-input" placeholder="At least 6 characters" value={form.password}
                onChange={event => setForm(p => ({ ...p, password: event.target.value }))} required minLength={6} autoComplete="new-password" />
            </div>
            <fieldset className="auth-role-field">
              <legend className="label">Workspace access</legend>
              <div className="auth-role-choice selected" aria-disabled="true">
                <span className="auth-role-icon"><Users size={15} /></span>
                <span className="auth-role-name">Developer</span>
                <span className="auth-role-desc">Administrator access is granted separately.</span>
              </div>
            </fieldset>
            <button type="submit" className="btn btn-primary auth-submit" disabled={loading}>
              {loading ? <><span className="auth-button-spinner" />Creating account</> : <>Create workspace account <ArrowRight size={15} /></>}
            </button>
          </form>
          <div className="auth-form-foot"><span>Already have an account?</span><Link to="/login">Sign in <MoveUpRight size={13} /></Link></div>
          <div className="auth-security-note"><Shield size={13} /> Your account is protected with encrypted authentication</div>
        </motion.section>
        <footer className="auth-main-footer"><span>DEPLOYX OPERATIONS CLOUD</span><span>RELEASES / RELIABILITY / RESPONSE</span></footer>
      </main>
    </div>
  );
};

export default Register;
