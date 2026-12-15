import { useCallback, useRef, useState } from "react";

const CANDIDATE_NO_ANSWER_REMINDER_SECONDS = 15;

interface UseInterviewTimersOptions {
  interviewCompletedRef: React.MutableRefObject<boolean>;
  waitingForClosingStatementRef: React.MutableRefObject<boolean>;
  geminiSpeakingRef: React.MutableRefObject<boolean>;
  startedRef: React.MutableRefObject<boolean>;
  candidateTurnFinalizedForCurrentQuestionRef: React.MutableRefObject<boolean>;
  isCandidateSpeakingTurnRef: React.MutableRefObject<boolean>;
  onShowHighDemandModal: () => void;
}

export const useInterviewTimers = ({
  interviewCompletedRef,
  waitingForClosingStatementRef,
  geminiSpeakingRef,
  startedRef,
  candidateTurnFinalizedForCurrentQuestionRef,
  isCandidateSpeakingTurnRef,
  onShowHighDemandModal,
}: UseInterviewTimersOptions) => {
  const elapsedSecondsRef = useRef(0);
  const elapsedListenersRef = useRef(new Set<() => void>());
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const candidateCountdownRef = useRef<number | null>(null);
  const countdownListenersRef = useRef(new Set<() => void>());
  const candidateNoAnswerTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const candidateCountdownIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [showNoAnswerReminderModal, setShowNoAnswerReminderModal] = useState(false);

  const [idleProcessingNotice, setIdleProcessingNotice] = useState("");
  const geminiIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const geminiMeaningfulProgressRef = useRef(false);

  const notifyElapsed = useCallback(() => {
    elapsedListenersRef.current.forEach((listener) => listener());
  }, []);

  const notifyCountdown = useCallback(() => {
    countdownListenersRef.current.forEach((listener) => listener());
  }, []);

  const setElapsedSeconds = useCallback((seconds: number) => {
    elapsedSecondsRef.current = seconds;
    notifyElapsed();
  }, [notifyElapsed]);

  const subscribeElapsed = useCallback((listener: () => void) => {
    elapsedListenersRef.current.add(listener);
    return () => {
      elapsedListenersRef.current.delete(listener);
    };
  }, []);

  const getElapsedSnapshot = useCallback(() => elapsedSecondsRef.current, []);

  const setCandidateCountdownValue = useCallback((value: number | null) => {
    candidateCountdownRef.current = value;
    notifyCountdown();
  }, [notifyCountdown]);

  const subscribeCountdown = useCallback((listener: () => void) => {
    countdownListenersRef.current.add(listener);
    return () => {
      countdownListenersRef.current.delete(listener);
    };
  }, []);

  const getCountdownSnapshot = useCallback(() => candidateCountdownRef.current, []);

  const startElapsedTimer = () => {
    if (!timerRef.current) {
      timerRef.current = setInterval(() => {
        elapsedSecondsRef.current += 1;
        notifyElapsed();
      }, 1000);
    }
  };

  const stopElapsedTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const clearCandidateNoAnswerTimeout = () => {
    if (candidateNoAnswerTimeoutRef.current) {
      clearTimeout(candidateNoAnswerTimeoutRef.current);
      candidateNoAnswerTimeoutRef.current = null;
    }
    if (candidateCountdownIntervalRef.current) {
      clearInterval(candidateCountdownIntervalRef.current);
      candidateCountdownIntervalRef.current = null;
    }
    if (candidateCountdownRef.current !== null) {
      setCandidateCountdownValue(null);
    }
  };

  const startCandidateNoAnswerTimeout = () => {
    clearCandidateNoAnswerTimeout();
    if (
      interviewCompletedRef.current ||
      waitingForClosingStatementRef.current ||
      geminiSpeakingRef.current ||
      !startedRef.current ||
      candidateTurnFinalizedForCurrentQuestionRef.current
    ) {
      return;
    }

    setCandidateCountdownValue(CANDIDATE_NO_ANSWER_REMINDER_SECONDS);
    let remaining = CANDIDATE_NO_ANSWER_REMINDER_SECONDS;

    candidateCountdownIntervalRef.current = setInterval(() => {
      remaining -= 1;
      if (remaining >= 0) {
        setCandidateCountdownValue(remaining);
      } else {
        if (candidateCountdownIntervalRef.current) {
          clearInterval(candidateCountdownIntervalRef.current);
          candidateCountdownIntervalRef.current = null;
        }
      }
    }, 1000);

    candidateNoAnswerTimeoutRef.current = setTimeout(() => {
      clearCandidateNoAnswerTimeout();
      if (
        interviewCompletedRef.current ||
        waitingForClosingStatementRef.current ||
        geminiSpeakingRef.current ||
        candidateTurnFinalizedForCurrentQuestionRef.current ||
        isCandidateSpeakingTurnRef.current
      ) {
        return;
      }
      setShowNoAnswerReminderModal(true);
    }, CANDIDATE_NO_ANSWER_REMINDER_SECONDS * 1000);
  };

  const clearGeminiIdleWatchdog = () => {
    if (geminiIdleTimerRef.current) {
      clearTimeout(geminiIdleTimerRef.current);
      geminiIdleTimerRef.current = null;
    }
    setIdleProcessingNotice("");
  };

  const startGeminiIdleWatchdog = () => {
    clearGeminiIdleWatchdog();
    if (interviewCompletedRef.current) return;

    geminiMeaningfulProgressRef.current = false;
    geminiIdleTimerRef.current = setTimeout(() => {
      geminiIdleTimerRef.current = null;
      if (
        !interviewCompletedRef.current &&
        !geminiSpeakingRef.current &&
        !geminiMeaningfulProgressRef.current &&
        startedRef.current
      ) {
        setIdleProcessingNotice("");
        onShowHighDemandModal();
      }
    }, 20000);
  };

  const teardownTimers = () => {
    stopElapsedTimer();
    clearCandidateNoAnswerTimeout();
    clearGeminiIdleWatchdog();
  };

  return {
    setElapsedSeconds,
    elapsedSecondsRef,
    subscribeElapsed,
    getElapsedSnapshot,
    startElapsedTimer,
    stopElapsedTimer,
    subscribeCountdown,
    getCountdownSnapshot,
    showNoAnswerReminderModal,
    setShowNoAnswerReminderModal,
    startCandidateNoAnswerTimeout,
    clearCandidateNoAnswerTimeout,
    idleProcessingNotice,
    setIdleProcessingNotice,
    geminiMeaningfulProgressRef,
    startGeminiIdleWatchdog,
    clearGeminiIdleWatchdog,
    teardownTimers,
  };
};

