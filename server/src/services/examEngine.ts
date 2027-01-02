import { Attempt, type IAttempt, type SubmitType } from '../models/Attempt.js';
import { Exam, type IExam } from '../models/Exam.js';
import { isDbConnected } from '../config/db.js';

let abandonedJobRunning = false;

export const GRACE_MS = 2000;

export function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function computeAttemptScore(attempt: IAttempt, marksPerQuestion: number) {
  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;

  for (const item of attempt.items) {
    if (item.selectedOption === null || item.selectedOption === undefined) {
      unansweredCount++;
    } else if (item.selectedOption === item.correctIndex) {
      correctCount++;
    } else {
      wrongCount++;
    }
  }

  return {
    correctCount,
    wrongCount,
    unansweredCount,
    score: Number((correctCount * marksPerQuestion).toFixed(2)),
  };
}

export async function finalizeAttempt(
  attempt: IAttempt,
  exam: IExam,
  submitType: SubmitType
): Promise<IAttempt> {
  if (attempt.status === 'submitted') return attempt;

  const stats = computeAttemptScore(attempt, exam.marksPerQuestion);
  attempt.status = 'submitted';
  attempt.submitType = submitType;
  attempt.submittedAt = new Date();
  attempt.correctCount = stats.correctCount;
  attempt.wrongCount = stats.wrongCount;
  attempt.unansweredCount = stats.unansweredCount;
  attempt.score = stats.score;

  await attempt.save();
  return attempt;
}

/**
 * Advances through any questions whose deadline (+2s grace) has already passed.
 * If the last question has expired, auto-submits the attempt as 'timeout'.
 */
export async function syncAttemptProgress(
  attempt: IAttempt,
  exam: IExam,
  now = new Date()
): Promise<IAttempt> {
  if (attempt.status === 'submitted') return attempt;

  let idx = attempt.currentIndex;
  const total = attempt.items.length;
  let changed = false;

  while (idx < total) {
    const item = attempt.items[idx];
    if (!item.deadline) {
      item.deadline = new Date(now.getTime() + exam.timePerQuestionSec * 1000);
      changed = true;
      break;
    }

    const effectiveDeadline = item.deadline.getTime() + GRACE_MS;
    if (now.getTime() <= effectiveDeadline) {
      break;
    }

    // Current question expired; advance to next
    const prevDeadlineMs = item.deadline.getTime();
    idx++;
    changed = true;

    if (idx < total) {
      const nextItem = attempt.items[idx];
      if (!nextItem.deadline) {
        nextItem.deadline = new Date(prevDeadlineMs + exam.timePerQuestionSec * 1000);
      }
    }
  }

  attempt.currentIndex = idx;

  if (idx >= total) {
    return finalizeAttempt(attempt, exam, 'timeout');
  }

  if (changed) {
    await attempt.save();
  }
  return attempt;
}

export function formatCurrentQuestionPayload(attempt: IAttempt, exam: IExam) {
  const item = attempt.items[attempt.currentIndex];
  const displayOptions = item.optionOrder.map((origIdx) => item.options[origIdx]);
  const selectedDisplayIndex =
    item.selectedOption === null ? null : item.optionOrder.indexOf(item.selectedOption);

  return {
    status: attempt.status,
    currentIndex: attempt.currentIndex,
    totalQuestions: attempt.items.length,
    questionText: item.questionText,
    options: displayOptions,
    selectedDisplayIndex: selectedDisplayIndex === -1 ? null : selectedDisplayIndex,
    deadline: item.deadline?.toISOString(),
    serverTime: new Date().toISOString(),
    violationCount: attempt.violationCount,
    violationLimit: exam.violationLimit,
  };
}

/**
 * Background job that auto-submits abandoned in-progress attempts whose
 * remaining questions have all expired.
 */
export async function submitAbandonedAttempts(): Promise<void> {
  if (abandonedJobRunning || !isDbConnected()) return;
  abandonedJobRunning = true;

  try {
    const exams = await Exam.find().lean();
    if (!exams.length) return;
    const examMap = new Map(exams.map((e) => [String(e._id), e]));

    const activeAttempts = await Attempt.find({ status: 'in_progress' });
    const now = new Date();

    for (const attempt of activeAttempts) {
      const exam = examMap.get(String(attempt.examId));
      if (!exam) continue;
      const remaining = attempt.items.length - attempt.currentIndex;
      const currentItem = attempt.items[attempt.currentIndex];
      if (!currentItem?.deadline) continue;

      const finalDeadlineMs =
        currentItem.deadline.getTime() +
        (remaining - 1) * exam.timePerQuestionSec * 1000 +
        GRACE_MS;

      if (now.getTime() > finalDeadlineMs) {
        await finalizeAttempt(attempt, exam as unknown as IExam, 'abandoned');
      }
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[Job:abandoned] Skipped due to DB error: ${msg}`);
  } finally {
    abandonedJobRunning = false;
  }
}
