import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { apiFetch } from './api';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { SectionsTab } from './pages/SectionsTab';
import { RosterTab } from './pages/RosterTab';
import { QuestionsTab } from './pages/QuestionsTab';
import { ExamSettingsTab } from './pages/ExamSettingsTab';
import { LiveMonitorTab } from './pages/LiveMonitorTab';
import { ReportsTab } from './pages/ReportsTab';

interface AdminUser {
  id: string;
  email: string;
}

function LoginPage({ onAuth }: { onAuth: (u: AdminUser) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ admin: AdminUser }>('/api/admin/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      onAuth(res.admin);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Header />
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <h1 className="text-2xl font-bold text-slate-900 mb-1">Admin Login</h1>
        <p className="text-sm text-slate-500 mb-6">Sign in with your seeded administrator credentials.</p>
        {error && <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2.5 rounded-lg text-sm disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
        </div>
      </div>
      <Footer />
    </div>
  );
}

type AdminTab = 'sections' | 'roster' | 'questions' | 'settings' | 'monitor' | 'reports';

function Dashboard({ admin, onLogout }: { admin: AdminUser; onLogout: () => void }) {
  const [tab, setTab] = useState<AdminTab>('sections');

  async function handleLogout() {
    await apiFetch('/api/admin/auth/logout', { method: 'POST' });
    onLogout();
  }

  const tabs: Array<{ id: AdminTab; label: string }> = [
    { id: 'sections', label: 'Sections' },
    { id: 'roster', label: 'Roster' },
    { id: 'questions', label: 'Question Bank' },
    { id: 'settings', label: 'Exam Settings' },
    { id: 'monitor', label: 'Live Monitor' },
    { id: 'reports', label: 'Reports' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Header
        rightSlot={
          <div className="flex items-center gap-2.5">
            <span className="hidden md:inline-flex items-center px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700">
              {admin.email}
            </span>
            <button
              onClick={handleLogout}
              className="px-3.5 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 text-xs font-semibold transition-colors cursor-pointer"
            >
              Logout
            </button>
          </div>
        }
      />
      <div className="bg-white border-b border-slate-200">
        <nav className="max-w-6xl mx-auto px-6 flex gap-6 overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                tab === t.id
                  ? 'border-[#113285] text-[#113285]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </div>
      <main className="flex-1 max-w-6xl w-full mx-auto p-6">
        {tab === 'sections' && <SectionsTab />}
        {tab === 'roster' && <RosterTab />}
        {tab === 'questions' && <QuestionsTab />}
        {tab === 'settings' && <ExamSettingsTab />}
        {tab === 'monitor' && <LiveMonitorTab />}
        {tab === 'reports' && <ReportsTab />}
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    apiFetch<{ admin: AdminUser }>('/api/admin/auth/me')
      .then((res) => setAdmin(res.admin))
      .catch(() => setAdmin(null))
      .finally(() => setChecking(false));
  }, []);

  if (checking) {
    return <div className="min-h-screen flex items-center justify-center text-slate-500">Loading...</div>;
  }

  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Routes>
        <Route path="/login" element={admin ? <Navigate to="/" /> : <LoginPage onAuth={setAdmin} />} />
        <Route
          path="/"
          element={admin ? <Dashboard admin={admin} onLogout={() => setAdmin(null)} /> : <Navigate to="/login" />}
        />
      </Routes>
    </BrowserRouter>
  );
}
