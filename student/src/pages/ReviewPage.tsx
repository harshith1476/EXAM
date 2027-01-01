import { useEffect, useState } from 'react';
import { apiFetch } from '../api';

interface ReviewItem {
  number: number;
  questionText: string;
  options: [string, string, string, string];
  selectedOption: number | null;
  correctIndex: number;
  isCorrect: boolean;
  explanation?: string;
}

interface ReviewResponse {
  examTitle: string;
  score: number;
  totalMarks: number;
  correctCount: number;
  wrongCount: number;
  violationCount: number;
  violationLimit: number;
  resultType: 'Success' | 'Malpractice';
  items: ReviewItem[];
}

interface ReviewPageProps {
  examId: string;
  onBack: () => void;
}

export function ReviewPage({ examId, onBack }: ReviewPageProps) {
  const [data, setData] = useState<ReviewResponse | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<ReviewResponse>(`/api/student/exam/${examId}/review`)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load review'));
  }, [examId]);

  if (error) {
    return (
      <div className="bg-white rounded-2xl border border-red-200 p-6 space-y-4">
        <p className="text-sm text-red-700 font-medium">{error}</p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          ← Back to Dashboard
        </button>
      </div>
    );
  }

  if (!data) {
    return <div className="p-10 text-center text-slate-500 text-sm">Loading answer review...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-[#113285] px-6 sm:px-8 py-5 text-white flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-blue-200">
              Answer Key &amp; Review
            </p>
            <h2 className="text-xl font-bold mt-0.5">{data.examTitle}</h2>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2 rounded-lg bg-white/15 border border-white/25 text-white text-xs font-semibold hover:bg-white/25 cursor-pointer"
          >
            ← Back to Dashboard
          </button>
        </div>

        <div className="p-6 grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <div className="text-[11px] uppercase font-semibold text-slate-500">Score</div>
            <div className="text-lg font-extrabold text-[#113285]">
              {data.score} / {data.totalMarks}
            </div>
          </div>
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
            <div className="text-[11px] uppercase font-semibold text-emerald-700">Correct</div>
            <div className="text-lg font-extrabold text-emerald-700">{data.correctCount}</div>
          </div>
          <div className="rounded-xl bg-red-50 border border-red-200 p-3">
            <div className="text-[11px] uppercase font-semibold text-red-700">Wrong</div>
            <div className="text-lg font-extrabold text-red-700">{data.wrongCount}</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <div className="text-[11px] uppercase font-semibold text-slate-500">Violations</div>
            <div className="text-lg font-extrabold text-slate-800">
              {data.violationCount}/{data.violationLimit}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-col items-center justify-center">
            <div className="text-[11px] uppercase font-semibold text-slate-500 mb-1">Status</div>
            {data.resultType === 'Malpractice' ? (
              <span className="px-2.5 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                Malpractice
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
                Success
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {data.items.map((item) => {
          const isSkipped = item.selectedOption === null;
          return (
            <div
              key={item.number}
              className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-sm sm:text-base font-semibold text-slate-900">
                  <span className="text-slate-400 mr-2">Q{item.number}.</span>
                  {item.questionText}
                </p>
                {isSkipped ? (
                  <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-xs font-semibold">
                    Not answered
                  </span>
                ) : item.isCorrect ? (
                  <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
                    ✓ Correct
                  </span>
                ) : (
                  <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                    ✗ Wrong
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {item.options.map((opt, idx) => {
                  const isCorrectOpt = idx === item.correctIndex;
                  const isStudentChoice = idx === item.selectedOption;

                  let cls = 'bg-slate-50 border-slate-200 text-slate-700';
                  if (isCorrectOpt) {
                    cls = 'bg-emerald-50 border-emerald-400 text-emerald-900 font-semibold';
                  } else if (isStudentChoice && !isCorrectOpt) {
                    cls = 'bg-red-50 border-red-400 text-red-900 font-semibold';
                  }

                  return (
                    <div
                      key={idx}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm flex items-center justify-between gap-2 ${cls}`}
                    >
                      <span>
                        <strong className="mr-1.5">{String.fromCharCode(65 + idx)}.</strong>
                        {opt}
                      </span>
                      {isCorrectOpt && (
                        <span className="text-[11px] font-bold text-emerald-700 shrink-0">Correct</span>
                      )}
                      {isStudentChoice && !isCorrectOpt && (
                        <span className="text-[11px] font-bold text-red-700 shrink-0">Your Answer</span>
                      )}
                    </div>
                  );
                })}
              </div>

              {item.explanation && (
                <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-slate-700">
                  <strong className="text-[#113285]">Explanation: </strong>
                  {item.explanation}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
