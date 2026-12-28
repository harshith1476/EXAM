import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../api';

interface QuestionPayload {
  status: 'in_progress' | 'submitted';
  currentIndex: number;
  totalQuestions: number;
  questionText: string;
  options: string[];
  selectedDisplayIndex: number | null;
  deadline: string;
  serverTime: string;
  violationCount: number;
  violationLimit: number;
  score?: number;
}

interface ExamPageProps {
  regNo: string;
  onFinished: (score: number) => void;
}

export function ExamPage({ regNo, onFinished }: ExamPageProps) {
  const [question, setQuestion] = useState<QuestionPayload | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [warningMsg, setWarningMsg] = useState<string>('');
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [nowStr, setNowStr] = useState(() => new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' }));
  const advancingRef = useRef(false);

  function applyPayload(data: QuestionPayload) {
    if (data.status === 'submitted') {
      onFinished(data.score ?? 0);
      return;
    }
    const serverMs = new Date(data.serverTime).getTime();
    setClockOffsetMs(serverMs - Date.now());
    setQuestion(data);
    setSelected(data.selectedDisplayIndex);
    advancingRef.current = false;
  }

  useEffect(() => {
    apiFetch<QuestionPayload>('/api/student/exam/start', { method: 'POST' })
      .then(applyPayload)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load exam'));
  }, []);

  // Update watermark clock
  useEffect(() => {
    const id = setInterval(() => {
      setNowStr(new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' }));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // Server-synced countdown
  useEffect(() => {
    if (!question?.deadline) return;
    const deadlineMs = new Date(question.deadline).getTime();

    const tick = () => {
      const syncedNow = Date.now() + clockOffsetMs;
      const left = Math.max(0, Math.ceil((deadlineMs - syncedNow) / 1000));
      setSecondsLeft(left);

      if (left <= 0 && !advancingRef.current) {
        advancingRef.current = true;
        apiFetch<QuestionPayload>('/api/student/exam/current')
          .then(applyPayload)
          .catch(() => {
            advancingRef.current = false;
          });
      }
    };

    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [question?.deadline, question?.currentIndex, clockOffsetMs]);

  // Block browser Back button
  useEffect(() => {
    window.history.pushState(null, '', window.location.href);
    const onPopState = () => {
      window.history.pushState(null, '', window.location.href);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Anti-malpractice deterrents & violation logging
  useEffect(() => {
    async function reportViolation(type: 'tab_switch' | 'window_blur' | 'fullscreen_exit' | 'devtools_hint') {
      try {
        const res = await apiFetch<{
          violationCount: number;
          violationLimit: number;
          autoSubmitted: boolean;
          score?: number;
        }>('/api/student/exam/violation', {
          method: 'POST',
          body: JSON.stringify({ type }),
        });
        if (res.autoSubmitted) {
          onFinished(res.score ?? 0);
        } else {
          setWarningMsg(
            `Warning ${res.violationCount} of ${res.violationLimit}: ${type.replace('_', ' ')} detected. Further violations will auto-submit your exam.`
          );
        }
      } catch {
        // Ignore if already submitted
      }
    }

    const onVisibility = () => {
      if (document.hidden) reportViolation('tab_switch');
    };
    const onBlur = () => reportViolation('window_blur');
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) reportViolation('fullscreen_exit');
    };
    const blockEvent = (e: Event) => e.preventDefault();
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'F12' ||
        (e.ctrlKey && e.shiftKey && ['I', 'J', 'C'].includes(e.key.toUpperCase())) ||
        (e.ctrlKey && ['C', 'V', 'X', 'U', 'P', 'S', 'A'].includes(e.key.toUpperCase()))
      ) {
        e.preventDefault();
        if (e.key === 'F12' || (e.ctrlKey && e.shiftKey)) {
          reportViolation('devtools_hint');
        }
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('copy', blockEvent);
    document.addEventListener('cut', blockEvent);
    document.addEventListener('paste', blockEvent);
    document.addEventListener('contextmenu', blockEvent);
    document.addEventListener('dragstart', blockEvent);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('copy', blockEvent);
      document.removeEventListener('cut', blockEvent);
      document.removeEventListener('paste', blockEvent);
      document.removeEventListener('contextmenu', blockEvent);
      document.removeEventListener('dragstart', blockEvent);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  async function handleSelectOption(displayIdx: number) {
    if (!question) return;
    setSelected(displayIdx);
    try {
      await apiFetch('/api/student/exam/answer', {
        method: 'POST',
        body: JSON.stringify({
          questionIndex: question.currentIndex,
          displayOptionIndex: displayIdx,
        }),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save answer');
    }
  }

  async function handleNext() {
    if (!question || advancingRef.current) return;
    advancingRef.current = true;
    try {
      const nextQ = await apiFetch<QuestionPayload>('/api/student/exam/next', {
        method: 'POST',
        body: JSON.stringify({ questionIndex: question.currentIndex }),
      });
      applyPayload(nextQ);
    } catch (err) {
      advancingRef.current = false;
      setError(err instanceof Error ? err.message : 'Failed to advance');
    }
  }

  async function handleSubmit() {
    try {
      const res = await apiFetch<{ score: number }>('/api/student/exam/submit', {
        method: 'POST',
      });
      if (document.fullscreenElement) {
        await document.exitFullscreen().catch(() => {});
      }
      onFinished(res.score);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submit failed');
    }
  }

  if (error) {
    return (
      <div className="max-w-xl mx-auto mt-10 p-6 bg-white rounded-xl border border-red-200 text-red-700">
        {error}
      </div>
    );
  }

  if (!question) {
    return <div className="p-10 text-center text-slate-500">Loading question...</div>;
  }

  const isLast = question.currentIndex + 1 >= question.totalQuestions;

  return (
    <div className="relative select-none max-w-3xl mx-auto p-6">
      {/* Watermark */}
      <div className="pointer-events-none fixed inset-0 flex items-center justify-center opacity-[0.06] text-3xl font-bold text-slate-900 -rotate-12 z-0">
        {regNo} • {nowStr}
      </div>

      {warningMsg && (
        <div className="mb-4 p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-sm font-medium">
          {warningMsg}
        </div>
      )}

      <div className="relative z-10 bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <span className="text-sm font-semibold text-slate-600">
            Question {question.currentIndex + 1} of {question.totalQuestions}
          </span>
          <span
            className={`text-2xl font-mono font-bold px-3 py-1 rounded-lg ${
              secondsLeft <= 5 ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-[#113285]'
            }`}
          >
            {secondsLeft}s
          </span>
        </div>

        <p className="text-lg font-medium text-slate-900 leading-relaxed">{question.questionText}</p>

        <div className="space-y-3">
          {question.options.map((opt, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleSelectOption(idx)}
              className={`w-full text-left px-4 py-3 rounded-lg border text-sm transition-colors ${
                selected === idx
                  ? 'border-[#113285] bg-blue-50 text-[#113285] font-semibold'
                  : 'border-slate-200 hover:bg-slate-50 text-slate-800'
              }`}
            >
              <span className="font-bold mr-2">{String.fromCharCode(65 + idx)}.</span>
              {opt}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-slate-100">
          <button
            type="button"
            disabled
            className="px-4 py-2 rounded-lg border border-slate-200 text-slate-400 text-sm cursor-not-allowed"
          >
            Previous
          </button>

          {!isLast ? (
            <button
              type="button"
              onClick={handleNext}
              className="px-6 py-2.5 bg-[#113285] text-white rounded-lg text-sm font-medium hover:bg-blue-900"
            >
              Next
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowConfirm(true)}
              className="px-6 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700"
            >
              Submit Exam
            </button>
          )}
        </div>
      </div>

      {showConfirm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-6 space-y-4 shadow-lg">
            <h3 className="text-lg font-semibold text-slate-900">Submit Assessment?</h3>
            <p className="text-sm text-slate-600">
              You cannot change your answers after submission. Timer continues running until you confirm.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowConfirm(false)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-sm"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium"
              >
                Confirm Submit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
