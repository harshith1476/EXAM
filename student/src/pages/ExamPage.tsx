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
  examId?: string | null;
  onFinished: (score: number) => void;
}

export function ExamPage({ regNo, examId, onFinished }: ExamPageProps) {
  const [question, setQuestion] = useState<QuestionPayload | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [warningMsg, setWarningMsg] = useState<string>('');
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [nowStr, setNowStr] = useState(() => new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' }));
  const [navigating, setNavigating] = useState(false);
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
    apiFetch<QuestionPayload>('/api/student/exam/start', {
      method: 'POST',
      body: JSON.stringify(examId ? { examId } : {}),
    })
      .then(applyPayload)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load exam'));
  }, [examId]);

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
            `Warning: violation ${res.violationCount}/${res.violationLimit} (${type.replace('_', ' ')} detected). Reaching ${res.violationLimit}/${res.violationLimit} will auto-submit your exam.`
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
      // Do not replace the exam screen on transient autosave errors; let the student continue
      setWarningMsg(
        err instanceof Error ? `Note: ${err.message}` : 'Could not save selection. Please click again.'
      );
    }
  }

  async function handleNext() {
    if (!question || advancingRef.current || navigating) return;
    advancingRef.current = true;
    setNavigating(true);
    try {
      const nextQ = await apiFetch<QuestionPayload>('/api/student/exam/next', {
        method: 'POST',
        body: JSON.stringify({ questionIndex: question.currentIndex }),
      });
      applyPayload(nextQ);
    } catch (err) {
      advancingRef.current = false;
      setWarningMsg(
        err instanceof Error ? `Note: ${err.message}` : 'Failed to advance. Please try again.'
      );
    } finally {
      setNavigating(false);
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
  const progressPct = Math.round(((question.currentIndex + 1) / question.totalQuestions) * 100);

  return (
    <div className="relative select-none max-w-4xl mx-auto">
      {/* Watermark */}
      <div className="pointer-events-none fixed inset-0 flex items-center justify-center opacity-[0.05] text-4xl font-extrabold tracking-widest text-slate-900 -rotate-12 z-0">
        {regNo} • {nowStr}
      </div>

      {warningMsg && (
        <div className="relative z-10 mb-4 flex items-center gap-3 px-4 py-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-sm font-medium shadow-xs">
          <span className="shrink-0 w-6 h-6 rounded-full bg-amber-200 text-amber-900 text-xs font-bold flex items-center justify-center">
            !
          </span>
          <span>{warningMsg}</span>
        </div>
      )}

      <div className="relative z-10 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Top Navy Bar */}
        <div className="bg-[#113285] px-6 sm:px-8 py-4 text-white flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-blue-200">
              Live Examination
            </p>
            <h2 className="text-lg font-bold tracking-tight">
              Question {question.currentIndex + 1} of {question.totalQuestions}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            {question.violationCount > 0 && (
              <span className="px-3 py-1 rounded-full bg-red-500/20 border border-red-300/40 text-red-100 text-xs font-semibold">
                Warnings: {question.violationCount}/{question.violationLimit}
              </span>
            )}
            <div
              className={`min-w-[84px] text-center px-4 py-1.5 rounded-xl font-mono text-2xl font-extrabold border ${
                secondsLeft <= 5
                  ? 'bg-red-600 border-red-300 text-white animate-pulse'
                  : 'bg-white/15 border-white/25 text-white'
              }`}
            >
              {secondsLeft}s
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-1.5 bg-slate-100">
          <div
            className="h-full bg-blue-600 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <p className="text-lg sm:text-xl font-semibold text-slate-900 leading-relaxed">
            {question.questionText}
          </p>

          <div className="space-y-3">
            {question.options.map((opt, idx) => {
              const isSelected = selected === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSelectOption(idx)}
                  className={`w-full flex items-center gap-3.5 text-left px-4 py-3.5 rounded-xl border-2 text-sm transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#113285] bg-blue-50/80 text-[#113285] font-semibold shadow-xs'
                      : 'border-slate-200 hover:border-blue-300 hover:bg-slate-50 text-slate-800'
                  }`}
                >
                  <span
                    className={`shrink-0 w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center border ${
                      isSelected
                        ? 'bg-[#113285] border-[#113285] text-white'
                        : 'bg-slate-100 border-slate-300 text-slate-700'
                    }`}
                  >
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span className="leading-snug">{opt}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-5 border-t border-slate-100">
            <button
              type="button"
              disabled
              className="px-4 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-400 text-sm font-medium cursor-not-allowed"
            >
              ← Previous
            </button>

            {!isLast ? (
              <button
                type="button"
                disabled={navigating}
                onClick={handleNext}
                className="px-7 py-2.5 bg-[#113285] hover:bg-blue-900 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-sm font-semibold shadow-xs transition-colors cursor-pointer"
              >
                {navigating ? 'Loading Next...' : 'Next Question →'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowConfirm(true)}
                className="px-7 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-semibold shadow-xs transition-colors cursor-pointer"
              >
                Submit Exam ✓
              </button>
            )}
          </div>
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
