import type { LiveHandlerContext, ResumeSessionData } from "./types";
import { buildResumePrompt, buildSystemInstructionPrompt } from "./prompts";

export const createConnectionHandlers = (
  ctx: LiveHandlerContext,
  isResume = false,
  targetLimitOverride?: number,
  resumeSessionData?: ResumeSessionData | null,
  generation?: number
) => {
  const isStale = () =>
    generation !== undefined &&
    generation !== ctx.connectionGenerationRef.current;

  const onOpen = async () => {
    if (isStale()) {
      console.log(
        "[Live Interview] Stale onOpen discarded from older connection."
      );
      return;
    }

    const stream = ctx.streamRef.current;
    if (!stream) {
      throw new Error("Microphone stream is not available.");
    }

    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) {
      throw new Error("Microphone audio track is not available.");
    }

    ctx.setAiStatus("Thinking");
    await ctx.liveServiceRef.current?.startMicrophone(stream);
    ctx.liveServiceRef.current?.setSpeakerEnabled(ctx.speakerEnabledRef.current);

    if (!ctx.micEnabledRef.current) {
      ctx.liveServiceRef.current?.pauseMicrophone();
    }

    const target =
      targetLimitOverride || ctx.totalQuestionsRef.current || 20;
    const currentQ = ctx.interviewerQuestionCountRef.current;
    const answeredQ = ctx.candidateAnswerCountRef.current;

    const sessionRole = resumeSessionData?.interview?.role || "";
    const sessionType = resumeSessionData?.interview?.interviewType || "";
    const sessionExperienceLevel =
      resumeSessionData?.interview?.experienceLevel || "";
    const sessionDifficulty =
      resumeSessionData?.interview?.difficulty || "";

    if (isResume || currentQ > 0) {
      ctx.geminiSystemInstructionSentRef.current = true;
      const isReStating = Boolean(isResume && currentQ > answeredQ);
      ctx.isReStatingPendingQuestionRef.current = isReStating;

      const validTurns = Array.isArray(resumeSessionData?.turns)
        ? resumeSessionData.turns.filter(
            (t) => typeof t.text === "string" && t.text.trim().length > 0
          )
        : [];

      const lastAskedQuestionTurn = validTurns
        .filter((t) => t.speaker === "interviewer" && t.isQuestion === true)
        .slice(-1)[0];

      const lastQ =
        lastAskedQuestionTurn?.text?.trim() ||
        resumeSessionData?.lastInterviewerTurn ||
        ctx.lastSavedInterviewerTextRef.current ||
        "";

      const olderTurns = validTurns.length > 12 ? validTurns.slice(0, -12) : [];
      const earlierQuestions = olderTurns
        .filter((t) => t.speaker === "interviewer" && t.isQuestion !== false)
        .map((t, idx) => {
          const clean = t.text ? t.text.trim().replace(/\s+/g, " ") : "";
          const snippet =
            clean.length > 140 ? `${clean.slice(0, 137)}...` : clean;
          return `${idx + 1}. "${snippet}"`;
        })
        .join("\n");

      const previousTurns = validTurns
        .slice(-12)
        .map(
          (t) =>
            `${
              t.speaker === "interviewer"
                ? "AI Interviewer"
                : "Candidate"
            }: "${t.text ? t.text.trim() : ""}"`
        )
        .join("\n");

      const resumePrompt = buildResumePrompt({
        target,
        currentQ,
        answeredQ,
        lastQ,
        earlierQuestions,
        previousTurns,
        sessionRole,
        sessionType,
        sessionExperienceLevel,
        sessionDifficulty,
      });

      console.log(
        `[Live Interview] Sending resume prompt to Gemini (Questions asked: ${currentQ}, Answers: ${answeredQ})`
      );
      ctx.liveServiceRef.current?.sendText(resumePrompt);
    } else if (!ctx.geminiSystemInstructionSentRef.current) {
      ctx.geminiSystemInstructionSentRef.current = true;

      const systemPrompt = buildSystemInstructionPrompt({
        target,
        sessionRole,
        sessionType,
        sessionExperienceLevel,
        sessionDifficulty,
      });

      ctx.liveServiceRef.current?.sendText(systemPrompt);
    }
  };

  const onError = (liveError: Event | Error) => {
    if (isStale()) {
      return;
    }

    if (ctx.isLeavingRef.current) {
      return;
    }

    console.error("Gemini Live error:", liveError);
    ctx.clearCandidateNoAnswerTimeout();
    ctx.clearGeminiIdleWatchdog();
    if (ctx.startedRef.current && !ctx.interviewCompletedRef.current) {
      void ctx.handleReconnect();
    } else {
      ctx.setAiStatus("Thinking");
      ctx.setError(
        liveError instanceof Error
          ? liveError.message
          : "Unable to connect to the AI interviewer."
      );
    }
  };

  const onClose = () => {
    if (isStale()) {
      return;
    }

    if (ctx.isLeavingRef.current) {
      return;
    }

    console.log("Gemini Live WebSocket closed.");
    ctx.clearCandidateNoAnswerTimeout();
    ctx.clearGeminiIdleWatchdog();
    if (
      ctx.startedRef.current &&
      !ctx.interviewCompletedRef.current &&
      !ctx.isLeavingRef.current
    ) {
      void ctx.handleReconnect();
    }
  };

  return {
    onOpen,
    onError,
    onClose,
  };
};

