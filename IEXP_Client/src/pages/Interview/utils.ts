import type { ResumeSessionData } from "./services/liveHandlers/types";

export const formatTime = (seconds: number): string => {
  const minutes = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");

  const remainingSeconds = (seconds % 60).toString().padStart(2, "0");

  return `${minutes}:${remainingSeconds}`;
};

export interface StartSessionStatsInput {
  data: {
    interview?: {
      questionLimit?: number;
      totalQuestions?: number;
    };
    stats?: {
      totalQuestions?: number;
      currentQuestion?: number;
      answeredCount?: number;
    };
  };
  isResume: boolean;
  resumeSessionData?: ResumeSessionData | null;
  fallbackTotalQuestions: number;
  fallbackCurrentQuestion: number;
  fallbackAnsweredCount: number;
}

export const resolveStartSessionMetrics = ({
  data,
  isResume,
  resumeSessionData,
  fallbackTotalQuestions,
  fallbackCurrentQuestion,
  fallbackAnsweredCount,
}: StartSessionStatsInput) => {
  const targetTotal =
    data.interview?.questionLimit ??
    data.stats?.totalQuestions ??
    resumeSessionData?.stats?.totalQuestions ??
    resumeSessionData?.interview?.questionLimit ??
    resumeSessionData?.interview?.totalQuestions ??
    data.interview?.totalQuestions ??
    (fallbackTotalQuestions > 0 ? fallbackTotalQuestions : 20);

  const hasExistingProgress = Boolean(
    isResume ||
      resumeSessionData ||
      fallbackCurrentQuestion > 0 ||
      fallbackAnsweredCount > 0,
  );

  const currentQuestion =
    typeof data.stats?.currentQuestion === "number"
      ? data.stats.currentQuestion
      : typeof resumeSessionData?.stats?.currentQuestion === "number"
        ? resumeSessionData.stats.currentQuestion
        : hasExistingProgress
          ? fallbackCurrentQuestion
          : 0;

  const answeredCount =
    typeof data.stats?.answeredCount === "number"
      ? data.stats.answeredCount
      : typeof resumeSessionData?.stats?.answeredCount === "number"
        ? resumeSessionData.stats.answeredCount
        : hasExistingProgress
          ? fallbackAnsweredCount
          : 0;

  return {
    targetTotal,
    currentQuestion,
    answeredCount,
    isResumingSession: Boolean(isResume || resumeSessionData || currentQuestion > 0),
  };
};

