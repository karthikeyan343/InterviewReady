import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import Interview from "../../models/Interview.js";
import LiveInterviewTurn from "../../models/LiveInterviewTurn.js";
import InterviewReport from "../../models/InterviewReport.js";
import { generateInterviewReportWithOpenRouter } from "../openrouterInterviewReportService.js";
import { generateInterviewReportWithGemini } from "../geminiInterviewReportService.js";
import { getInterviewQuestionLimit } from "../../utils/interviewConfig.js";
import {
  SessionConflictError,
  SESSION_HEARTBEAT_TIMEOUT_MS,
  PendingConversationTurn,
  CompleteLiveInterviewResult,
  ReportStatusResult,
} from "./types.js";
import { validateObjectId, getInterview } from "./sessionManagement.js";
import { flushPendingTurns, isAnsweredCandidateTurn } from "./turnsService.js";

const activeReportGenerations = new Set<string>();
const REPORT_PROCESSING_LEASE_MS = 180_000;
const LEASE_HEARTBEAT_INTERVAL_MS = 60_000;

const claimReportProcessingLease = async ({
  interviewObjectId,
  userId,
}: {
  interviewObjectId: mongoose.Types.ObjectId;
  userId: string;
}): Promise<{
  report: any;
  claimed: boolean;
  processingToken: string | null;
}> => {
  const now = new Date();
  const staleBefore = new Date(now.getTime() - REPORT_PROCESSING_LEASE_MS);
  const processingToken = randomUUID();

  // Attempt atomic claim on an existing Failed/NotRequired/stale-Processing report
  const claimedExisting = await InterviewReport.findOneAndUpdate(
    {
      interviewId: interviewObjectId,
      userId,
      $or: [
        { status: { $in: ["Failed", "failed", "NotRequired"] } },
        {
          status: { $in: ["Processing", "preparing"] },
          $or: [
            { processingStartedAt: null },
            { processingStartedAt: { $exists: false } },
            { processingStartedAt: { $lt: staleBefore } },
          ],
        },
      ],
    },
    {
      $set: {
        status: "Processing",
        summary: "Performance report is being prepared...",
        errorMessage: null,
        processingStartedAt: now,
        processingToken,
      },
    },
    { new: true }
  );

  if (claimedExisting) {
    return {
      report: claimedExisting,
      claimed: true,
      processingToken,
    };
  }

  // Check if a report already exists (Completed/ready or actively Processing with valid lease)
  const existing = await InterviewReport.findOne({
    interviewId: interviewObjectId,
    userId,
  });

  if (existing) {
    return {
      report: existing,
      claimed: false,
      processingToken: null,
    };
  }

  // No report exists yet: insert new Processing claim, handling concurrent insert race (E11000)
  try {
    const created = await InterviewReport.create({
      interviewId: interviewObjectId,
      userId: new mongoose.Types.ObjectId(userId),
      overallScore: 0,
      technicalScore: 0,
      communicationScore: 0,
      problemSolvingScore: 0,
      strengths: [],
      weaknesses: [],
      suggestions: [],
      summary: "Performance report is being prepared...",
      status: "Processing",
      processingStartedAt: now,
      processingToken,
    });

    return {
      report: created,
      claimed: true,
      processingToken,
    };
  } catch (err: any) {
    if (err?.code === 11000) {
      const winner = await InterviewReport.findOne({
        interviewId: interviewObjectId,
        userId,
      });
      if (winner) {
        return {
          report: winner,
          claimed: false,
          processingToken: null,
        };
      }
    }
    throw err;
  }
};

export const executeAsyncReportGeneration = async (
  interviewId: string,
  userId: string,
  processingToken?: string | null
): Promise<void> => {
  const lockKey = interviewId.toString();

  if (activeReportGenerations.has(lockKey)) {
    console.log(
      `[Report Worker] Generation already active for interview ${interviewId}. Skipping duplicate spawn.`
    );
    return;
  }

  activeReportGenerations.add(lockKey);

  // Renew lease periodically so long AI retry/fallback chains cannot expire mid-generation
  const renewLeaseTimer = processingToken
    ? setInterval(() => {
        void InterviewReport.updateOne(
          {
            interviewId: new mongoose.Types.ObjectId(interviewId),
            userId,
            processingToken,
            status: { $in: ["Processing", "preparing"] },
          },
          { $set: { processingStartedAt: new Date() } }
        ).catch((err) => {
          console.warn(
            `[Report Worker] Failed to renew lease for interview ${interviewId}:`,
            err
          );
        });
      }, LEASE_HEARTBEAT_INTERVAL_MS)
    : null;
  renewLeaseTimer?.unref?.();

  try {
    const interviewObjectId = validateObjectId(interviewId, "interview ID");

    const interview = await Interview.findOne({
      _id: interviewObjectId,
      userId,
    });

    if (!interview) {
      console.error(
        `[Report Worker] Interview ${interviewId} not found for report generation.`
      );
      return;
    }

    const turns = await LiveInterviewTurn.find({
      interviewId: interview._id,
    }).sort({
      sequence: 1,
    });

    const conversation = turns
      .filter((turn) => turn.text.trim().length > 0)
      .map((turn) => ({
        sequence: turn.sequence,
        speaker: turn.speaker,
        text: turn.text.trim(),
        timestamp: turn.timestamp,
      }));

    if (conversation.length === 0) {
      console.warn(
        `[Report Worker] No conversation turns found for interview ${interviewId}`
      );
      await InterviewReport.findOneAndUpdate(
        {
          interviewId: interview._id,
          userId,
          ...(processingToken ? { processingToken } : {}),
        },
        {
          status: "Failed",
          summary: "No conversation turns were recorded for this interview.",
          errorMessage: "Zero turns recorded in conversation.",
          processingToken: null,
          processingStartedAt: null,
        },
        { upsert: !processingToken }
      );
      return;
    }

    console.log(
      `[Report Worker] Generating AI report for interview ${interviewId} (${conversation.length} turns, Role: ${interview.role}, Type: ${interview.interviewType}, Difficulty: ${interview.difficulty})...`
    );

    let generatedReport: any;
    const reportInput = {
      role: interview.role,
      interviewType: interview.interviewType,
      ...(interview.experienceLevel ? { experienceLevel: interview.experienceLevel } : {}),
      difficulty: interview.difficulty,
      conversation,
    };
    try {
      generatedReport = await generateInterviewReportWithOpenRouter(reportInput);
    } catch (openRouterErr: any) {
      console.warn(
        `[Report Worker] OpenRouter report generation failed for ${interviewId} (${openRouterErr?.message || openRouterErr}). Falling back to Gemini...`
      );
      generatedReport = await generateInterviewReportWithGemini(reportInput);
    }

    const updatedReport = await InterviewReport.findOneAndUpdate(
      {
        interviewId: interview._id,
        userId,
        ...(processingToken ? { processingToken } : {}),
      },
      {
        overallScore: generatedReport.overallScore,
        technicalScore: generatedReport.technicalScore,
        communicationScore: generatedReport.communicationScore,
        problemSolvingScore: generatedReport.problemSolvingScore,
        strengths: generatedReport.strengths,
        weaknesses: generatedReport.weaknesses,
        suggestions: generatedReport.suggestions,
        summary: generatedReport.summary,
        status: "Completed",
        errorMessage: null,
        processingToken: null,
        processingStartedAt: null,
      },
      { upsert: !processingToken, new: true }
    );

    if (!updatedReport) {
      console.warn(
        `[Report Worker] Skipped persisting report for ${interviewId}: lease token no longer owned.`
      );
      return;
    }

    console.log(
      `[Report Worker] Successfully generated and persisted report for interview ${interviewId} (Overall Score: ${generatedReport.overallScore}%)`
    );
  } catch (error: any) {
    const providerErrorMessage =
      error instanceof Error ? error.message : String(error);

    console.error(
      `[Report Worker] Report generation failed for interview ${interviewId}:`,
      error
    );

    await InterviewReport.findOneAndUpdate(
      {
        interviewId: new mongoose.Types.ObjectId(interviewId),
        userId,
        ...(processingToken ? { processingToken } : {}),
      },
      {
        status: "Failed",
        summary: "Failed to generate report due to AI service error.",
        errorMessage: providerErrorMessage,
        processingToken: null,
        processingStartedAt: null,
      },
      { upsert: !processingToken }
    );
  } finally {
    if (renewLeaseTimer) {
      clearInterval(renewLeaseTimer);
    }
    activeReportGenerations.delete(lockKey);
  }
};

export const completeLiveInterview = async ({
  interviewId,
  userId,
  sessionId,
  elapsedSeconds,
  pendingTurns,
}: {
  interviewId: string;
  userId: string;
  sessionId?: string;
  elapsedSeconds?: number;
  pendingTurns?: PendingConversationTurn[];
}): Promise<CompleteLiveInterviewResult> => {
  const interview = await getInterview({
    interviewId,
    userId,
  });

  const questionLimit = getInterviewQuestionLimit(
    interview.difficulty as "Easy" | "Medium" | "Hard"
  );

  const minimumRequiredAnswers = Math.ceil(questionLimit * 0.5);

  // Active session conflict verification on completion
  const now = new Date();
  const isExpired =
    !interview.activeSessionLastHeartbeat ||
    now.getTime() - new Date(interview.activeSessionLastHeartbeat).getTime() >
      SESSION_HEARTBEAT_TIMEOUT_MS;

  if (interview.status === "In Progress" && interview.activeSessionId && !isExpired) {
    if (!sessionId || interview.activeSessionId !== sessionId) {
      throw new SessionConflictError(
        "Cannot complete interview: active session is currently running on another device."
      );
    }
  }

  if (interview.status === "In Progress" && pendingTurns?.length) {
    await flushPendingTurns({
      interviewId,
      userId,
      sessionId,
      pendingTurns,
    });
  }

  const turns = await LiveInterviewTurn.find({
    interviewId: interview._id,
  }).sort({
    sequence: 1,
  });

  const candidateTurns = turns.filter(isAnsweredCandidateTurn);
  const answeredCount = candidateTurns.length;

  if (typeof elapsedSeconds === "number" && Number.isFinite(elapsedSeconds) && elapsedSeconds >= 0) {
    const wholeSeconds = Math.floor(elapsedSeconds);
    interview.activeDurationSeconds = Math.max(interview.activeDurationSeconds || 0, wholeSeconds);
  }

  // Mark interview completed in database if not already completed and clear active session
  if (interview.status !== "Completed") {
    interview.status = "Completed";
    interview.endedAt = new Date();
    interview.activeSessionId = null;
    interview.activeSessionLastHeartbeat = null;
    await interview.save();
  } else if (typeof elapsedSeconds === "number" && Number.isFinite(elapsedSeconds) && elapsedSeconds >= 0) {
    await interview.save();
  }

  console.log(
    `[Live Interview] Completed interview ${interviewId}. Candidate answered ${answeredCount}/${questionLimit} questions (minimum for report: ${minimumRequiredAnswers})`
  );

  // 50% Threshold Check: If below threshold, no report is required
  if (answeredCount < minimumRequiredAnswers) {
    return {
      completed: true,
      reportGenerated: false,
      reportStatus: "NotRequired",
      reportId: null,
      id: null,
      answeredCount,
      questionLimit,
      minimumRequiredAnswers,
      message: `Interview closed. Performance report not required (answered ${answeredCount} of required ${minimumRequiredAnswers} questions).`,
    };
  }

  // At or above 50% threshold: eligible for report generation (atomic lease claim)
  const { report, claimed, processingToken } = await claimReportProcessingLease({
    interviewObjectId: interview._id,
    userId,
  });

  if (claimed && processingToken) {
    const rawInterviewId = interview._id.toString();
    setImmediate(() => {
      void executeAsyncReportGeneration(rawInterviewId, userId, processingToken);
    });
  }

  const isAlreadyCompleted =
    report.status === "Completed" || report.status === "ready";

  return {
    completed: true,
    reportGenerated: isAlreadyCompleted,
    reportStatus: (report.status as any) || "Processing",
    reportId: report._id,
    id: report._id,
    overallScore: report.overallScore,
    technicalScore: report.technicalScore,
    communicationScore: report.communicationScore,
    problemSolvingScore: report.problemSolvingScore,
    strengths: report.strengths,
    weaknesses: report.weaknesses,
    suggestions: report.suggestions,
    summary: report.summary,
    answeredCount,
    questionLimit,
    minimumRequiredAnswers,
    message: isAlreadyCompleted
      ? "Interview completed and report is ready."
      : "Interview completed. Performance report is being prepared asynchronously in the background.",
  };
};

export const retryInterviewReportGeneration = async ({
  interviewId,
  userId,
}: {
  interviewId: string;
  userId: string;
}): Promise<ReportStatusResult> => {
  const interview = await getInterview({
    interviewId,
    userId,
  });

  if (interview.status !== "Completed") {
    throw new Error("Interview must be completed before generating a report.");
  }

  const questionLimit = getInterviewQuestionLimit(
    interview.difficulty as "Easy" | "Medium" | "Hard"
  );

  const minimumRequiredAnswers = Math.ceil(questionLimit * 0.5);

  const turns = await LiveInterviewTurn.find({
    interviewId: interview._id,
  }).sort({
    sequence: 1,
  });

  const candidateTurns = turns.filter(isAnsweredCandidateTurn);
  const answeredCount = candidateTurns.length;

  if (answeredCount < minimumRequiredAnswers) {
    throw new Error(
      `Report generation is not eligible. Candidate answered ${answeredCount} of required ${minimumRequiredAnswers} questions.`
    );
  }

  const { report, claimed, processingToken } = await claimReportProcessingLease({
    interviewObjectId: interview._id,
    userId,
  });

  if (report.status === "Completed" || report.status === "ready") {
    return {
      status: "Completed",
      reportId: report._id,
      overallScore: report.overallScore,
      answeredCount,
      minimumRequiredAnswers,
      message: "Report is already completed.",
    };
  }

  if (!claimed || !processingToken) {
    return {
      status: "Processing",
      reportId: report._id,
      answeredCount,
      minimumRequiredAnswers,
      message: "Report generation is already processing.",
    };
  }

  const rawInterviewId = interview._id.toString();
  setImmediate(() => {
    void executeAsyncReportGeneration(rawInterviewId, userId, processingToken);
  });

  return {
    status: "Processing",
    reportId: report._id,
    answeredCount,
    minimumRequiredAnswers,
    message: "Report generation retry started.",
  };
};

export const getInterviewReportStatus = async ({
  interviewId,
  userId,
}: {
  interviewId: string;
  userId: string;
}): Promise<ReportStatusResult> => {
  const interview = await getInterview({
    interviewId,
    userId,
  });

  if (interview.status !== "Completed") {
    return {
      status: "NotRequired",
      message: "Interview is not completed yet.",
    };
  }

  const questionLimit = getInterviewQuestionLimit(
    interview.difficulty as "Easy" | "Medium" | "Hard"
  );
  const minimumRequiredAnswers = Math.ceil(questionLimit * 0.5);

  const [turns, report] = await Promise.all([
    LiveInterviewTurn.find({
      interviewId: interview._id,
    })
      .select("speaker text")
      .sort({ sequence: 1 })
      .lean(),
    InterviewReport.findOne({
      interviewId: interview._id,
      userId,
    })
      .select("status overallScore summary errorMessage")
      .lean(),
  ]);

  const candidateTurns = turns.filter(isAnsweredCandidateTurn);
  const answeredCount = candidateTurns.length;

  if (answeredCount < minimumRequiredAnswers) {
    return {
      status: "NotRequired",
      answeredCount,
      minimumRequiredAnswers,
      message: "Fewer than 50% of questions were answered.",
    };
  }

  if (!report) {
    return {
      status: "NotRequired",
      answeredCount,
      minimumRequiredAnswers,
    };
  }

  let mappedStatus: "NotRequired" | "Processing" | "Completed" | "Failed" =
    "Processing";

  if (report.status === "Completed" || report.status === "ready") {
    mappedStatus = "Completed";
  } else if (report.status === "Failed" || report.status === "failed") {
    mappedStatus = "Failed";
  } else if (report.status === "NotRequired") {
    mappedStatus = "NotRequired";
  } else {
    mappedStatus = "Processing";
  }

  return {
    status: mappedStatus,
    reportId: report._id,
    overallScore: mappedStatus === "Completed" ? report.overallScore : null,
    error: mappedStatus === "Failed" ? report.summary : null,
    errorMessage: mappedStatus === "Failed" ? report.errorMessage : null,
    answeredCount,
    minimumRequiredAnswers,
  };
};
