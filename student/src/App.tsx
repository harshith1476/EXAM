import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, Link, useNavigate } from 'react-router-dom';
import { apiFetch } from './api';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { ExamPage } from './pages/ExamPage';

interface StudentUser {
  id: string;
  regNo: string;
  name: string;
  section: string;
}

function LoginPage({ onAuth }: { onAuth: (u: StudentUser) => void }) {
  const [regNo, setRegNo] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ student: StudentUser }>('/api/student/auth/login', {
        method: 'POST',
        body: JSON.stringify({ regNo, password }),
      });
      onAuth(res.student);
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
        <h1 className="text-2xl font-bold text-slate-900 mb-1">Student Login</h1>
        <p className="text-sm text-slate-500 mb-6">Sign in with your registration number and password.</p>
        {error && <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Registration Number</label>
            <input
              type="text"
              required
              value={regNo}
              onChange={(e) => setRegNo(e.target.value)}
              placeholder="e.g. 22CS001"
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
        <p className="mt-4 text-center text-sm text-slate-600">
          First time?{' '}
          <Link to="/register" className="text-indigo-600 hover:underline font-medium">
            Register here
          </Link>
        </p>
        </div>
      </div>
      <Footer />
    </div>
  );
}

function RegisterPage({ onAuth }: { onAuth: (u: StudentUser) => void }) {
  const [regNo, setRegNo] = useState('');
  const [name, setName] = useState('');
  const [section, setSection] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ student: StudentUser }>('/api/student/auth/register', {
        method: 'POST',
        body: JSON.stringify({ regNo, name, section, password }),
      });
      onAuth(res.student);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Header />
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <h1 className="text-2xl font-bold text-slate-900 mb-1">Student Registration</h1>
        <p className="text-sm text-slate-500 mb-6">Your registration number and section must match the admin roster.</p>
        {error && <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Registration Number</label>
            <input
              type="text"
              required
              value={regNo}
              onChange={(e) => setRegNo(e.target.value)}
              placeholder="e.g. 22CS001"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Section</label>
            <input
              type="text"
              required
              value={section}
              onChange={(e) => setSection(e.target.value)}
              placeholder="e.g. CSE-A"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Password (min 6 chars)</label>
            <input
              type="password"
              required
              minLength={6}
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
            {loading ? 'Registering...' : 'Register'}
          </button>
        </form>
        <p className="mt-4 text-center text-sm text-slate-600">
          Already registered?{' '}
          <Link to="/login" className="text-indigo-600 hover:underline font-medium">
            Sign in
          </Link>
        </p>
        </div>
      </div>
      <Footer />
    </div>
  );
}

interface ExamStatusResponse {
  exam: {
    id: string;
    title: string;
    questionCount: number;
    marksPerQuestion: number;
    timePerQuestionSec: number;
    violationLimit: number;
    window: {
      startTime: string;
      endTime: string;
      isAvailable: boolean;
    } | null;
  } | null;
  attempt: {
    status: 'in_progress' | 'submitted';
    score: number;
  } | null;
}

function Dashboard({ user, onLogout }: { user: StudentUser; onLogout: () => void }) {
  const [status, setStatus] = useState<ExamStatusResponse | null>(null);
  const [mode, setMode] = useState<'dashboard' | 'rules' | 'exam' | 'result'>('dashboard');
  const [consent, setConsent] = useState(false);
  const [finalScore, setFinalScore] = useState<number | null>(null);

  useEffect(() => {
    apiFetch<ExamStatusResponse>('/api/student/exam/status')
      .then((res) => {
        setStatus(res);
        if (res.attempt?.status === 'submitted') {
          setFinalScore(res.attempt.score);
          setMode('result');
        } else if (res.attempt?.status === 'in_progress') {
          setMode('exam');
        }
      })
      .catch(() => {});
  }, []);

  async function handleLogout() {
    await apiFetch('/api/student/auth/logout', { method: 'POST' });
    onLogout();
  }

  async function handleStartFullscreen() {
    if (document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen().catch(() => {});
    }
    setMode('exam');
  }

  const fmtIst = (iso: string) =>
    new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Header
        rightSlot={
          <div className="flex items-center gap-2.5">
            <span className="hidden md:inline-flex items-center px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700">
              {user.name} ({user.regNo}) — {user.section}
            </span>
            {mode !== 'exam' && (
              <button
                onClick={handleLogout}
                className="px-3.5 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 text-xs font-semibold transition-colors cursor-pointer"
              >
                Logout
              </button>
            )}
          </div>
        }
      />
      <main className="flex-1 max-w-3xl w-full mx-auto p-6">
        {mode === 'exam' && (
          <ExamPage
            regNo={user.regNo}
            onFinished={(score) => {
              setFinalScore(score);
              setMode('result');
            }}
          />
        )}

        {mode === 'result' && (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-3">
            <h2 className="text-xl font-bold text-slate-900">Assessment Submitted</h2>
            <p className="text-sm text-slate-600">Your recorded score is:</p>
            <p className="text-4xl font-extrabold text-[#113285]">
              {finalScore ?? 0}
              {status?.exam && (
                <span className="text-lg font-medium text-slate-400">
                  {' '}
                  / {(status.exam.questionCount * status.exam.marksPerQuestion).toFixed(2)}
                </span>
              )}
            </p>
          </div>
        )}

        {mode === 'rules' && status?.exam && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Rules &amp; Consent</h2>
            <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1.5">
              <li>{status.exam.questionCount} MCQs, {status.exam.timePerQuestionSec}s per question.</li>
              <li>You cannot go back to previous questions or pause the timer.</li>
              <li>Do not switch tabs, exit fullscreen, or copy/paste. {status.exam.violationLimit} violations will auto-submit.</li>
            </ul>
            <label className="flex items-center gap-2 text-sm text-slate-800 pt-2">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              I agree to the assessment rules and consent to proctoring logs.
            </label>
            <button
              disabled={!consent}
              onClick={handleStartFullscreen}
              className="px-5 py-2.5 bg-[#113285] text-white rounded-lg text-sm font-medium disabled:opacity-50"
            >
              Start Exam in Fullscreen
            </button>
          </div>
        )}

        {mode === 'dashboard' && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-lg font-semibold">Welcome, {user.name}</h2>
            {!status?.exam ? (
              <p className="text-sm text-slate-600">No exam configured yet.</p>
            ) : !status.exam.window ? (
              <p className="text-sm text-slate-600">No exam window scheduled for section {user.section}.</p>
            ) : (
              <div className="space-y-3 text-sm text-slate-700">
                <p className="font-semibold text-base text-slate-900">{status.exam.title}</p>
                <p>
                  Window (IST): {fmtIst(status.exam.window.startTime)} — {fmtIst(status.exam.window.endTime)}
                </p>
                <p>
                  Questions: {status.exam.questionCount} • {status.exam.timePerQuestionSec}s/question •{' '}
                  {status.exam.marksPerQuestion} marks each
                </p>
                {status.exam.window.isAvailable ? (
                  <button
                    onClick={() => setMode('rules')}
                    className="px-5 py-2.5 bg-[#113285] text-white rounded-lg text-sm font-medium"
                  >
                    Proceed to Rules
                  </button>
                ) : (
                  <p className="text-amber-700 font-medium">Exam is currently unavailable for your section.</p>
                )}
              </div>
            )}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState<StudentUser | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    apiFetch<{ student: StudentUser }>('/api/student/auth/me')
      .then((res) => setUser(res.student))
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
  }, []);

  if (checking) {
    return <div className="min-h-screen flex items-center justify-center text-slate-500">Loading...</div>;
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" /> : <LoginPage onAuth={setUser} />} />
        <Route path="/register" element={user ? <Navigate to="/" /> : <RegisterPage onAuth={setUser} />} />
        <Route
          path="/"
          element={user ? <Dashboard user={user} onLogout={() => setUser(null)} /> : <Navigate to="/login" />}
        />
      </Routes>
    </BrowserRouter>
  );
}
