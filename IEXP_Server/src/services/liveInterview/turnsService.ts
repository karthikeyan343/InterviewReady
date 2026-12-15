import mongoose from "mongoose";
import Interview from "../../models/Interview.js";
import LiveInterviewTurn from "../../models/LiveInterviewTurn.js";
import { getInterviewQuestionLimit } from "../../utils/interviewConfig.js";
import {
  SessionConflictError,
  SESSION_HEARTBEAT_TIMEOUT_MS,
  PendingConversationTurn,
  InterviewSessionStats,
  StartLiveInterviewResult,
  SaveLiveConversationTurnResult,
  LiveInterviewSessionResult,
} from "./types.js";
import { getInterview, verifyAndAcquireSession } from "./sessionManagement.js";

export const isAnsweredCandidateTurn = (turn: { speaker: string; text: string }): boolean => {
  if (turn.speaker !== "candidate") return false;
  const text = turn.text.trim().toLowerCase();
  return text.length > 0 && !text.startsWith("[skipped") && !text.startsWith("[no answer");
};

const computeSessionStats = (
  turns: Array<{ speaker: string; text: string; isQuestion?: boolean }>,
  questionLimit: number,
  activeDurationSeconds = 0
): InterviewSessionStats => {
  const currentQuestion = turns.filter(
    (turn) => turn.speaker === "interviewer" && turn.isQuestion === true
  ).length;
  const answeredCount = turns.filter(isAnsweredCandidateTurn).length;

  return {
    totalQuestions: questionLimit,
    currentQuestion,
    answeredCount,
    minimumRequiredAnswers: Math.ceil(questionLimit * 0.5),
    activeDurationSeconds,
  };
};

export const startLiveInterview = async ({
  interviewId,
  userId,
  sessionId,
  deviceId,
}: {
  interviewId: string;
  userId: string;
  sessionId?: string;
  deviceId?: string;
}): Promise<StartLiveInterviewResult> => {
  const interview = await getInterview({
    interviewId,
    userId,
  });

  if (interview.status === "Completed") {
    throw new Error("Interview cannot start from Completed status.");
  }

  const effectiveSessionId = await verifyAndAcquireSession(interview, sessionId, deviceId);
  const wasNotStarted = interview.status === "Not Started";

  if (wasNotStarted) {
    interview.status = "In Progress";
    interview.startedAt = new Date();
    await interview.save();

    console.log(
      `[Live Interview] Interview ${interviewId} started with session ${effectiveSessionId}`
    );
  } else if (interview.status === "Left") {
    interview.status = "In Progress";
    await interview.save();

    console.log(
      `[Live Interview] Interview ${interviewId} resumed from Left status with session ${effectiveSessionId}`
    );
  }

  if (interview.status !== "In Progress") {
    throw new Error(
      `Interview cannot start from ${interview.status} status.`
    );
  }

  const questionLimit = getInterviewQuestionLimit(interview.difficulty);
  const activeDurationSeconds = interview.activeDurationSeconds || 0;
  const existingTurns = wasNotStarted
    ? []
    : await LiveInterviewTurn.find({
        interviewId: interview._id,
      })
        .select("speaker text isQuestion")
        .lean();

  const stats = computeSessionStats(
    existingTurns,
    questionLimit,
    activeDurationSeconds
  );

  return {
    interview: {
      id: interview._id,
      role: interview.role,
      interviewType: interview.interviewType,
      ...(interview.experienceLevel ? { experienceLevel: interview.experienceLevel } : {}),
      difficulty: interview.difficulty,
      questionLimit,
      status: interview.status,
      startedAt: interview.startedAt,
      activeDurationSeconds,
    },
    stats,
    sessionId: effectiveSessionId,
  };
};

export const saveLiveConversationTurn = async ({
  interviewId,
  userId,
  sessionId,
  speaker,
  text,
  timestamp,
  isQuestion,
}: {
  interviewId: string;
  userId: string;
  sessionId?: string;
  speaker: "interviewer" | "candidate";
  text: string;
  timestamp?: string | Date;
  isQuestion: boolean;
}): Promise<SaveLiveConversationTurnResult> => {
  const interview = await getInterview({
    interviewId,
    userId,
  });

  if (interview.status !== "In Progress") {
    throw new Error(
      "Interview is not currently in progress."
    );
  }

  // Active session conflict verification
  const now = new Date();
  const isExpired =
    !interview.activeSessionLastHeartbeat ||
    now.getTime() - new Date(interview.activeSessionLastHeartbeat).getTime() >
      SESSION_HEARTBEAT_TIMEOUT_MS;

  if (interview.activeSessionId && !isExpired) {
    if (!sessionId || interview.activeSessionId !== sessionId) {
      console.warn(
        `[Live Session Turn Conflict] Interview: ${interviewId}, incomingSessionId: ${sessionId}, mongoActiveSessionId: ${interview.activeSessionId}`
      );
      throw new SessionConflictError("Cannot submit turn: interview is actively in progress on another device.");
    }
  }

  const cleanedText = text.trim();

  if (!cleanedText) {
    throw new Error("Conversation text cannot be empty.");
  }

  const [, lastTurn] = await Promise.all([
    Interview.updateOne(
      {
        _id: interview._id,
        userId: interview.userId,
      },
      {
        $set: {
          activeSessionLastHeartbeat: now,
          ...(sessionId && (!interview.activeSessionId || isExpired)
            ? { activeSessionId: sessionId }
            : {}),
        },
      }
    ),
    LiveInterviewTurn.findOne({
      interviewId: interview._id,
    })
      .sort({ sequence: -1 })
      .select("sequence speaker text")
      .lean(),
  ]);

  // Prevent consecutive duplicate turns from same speaker with identical text
  if (lastTurn && lastTurn.speaker === speaker && lastTurn.text === cleanedText) {
    console.log(
      `[Live Interview] Skipping duplicate ${speaker} turn #${lastTurn.sequence}`
    );

    return {
      saved: true,
      speaker,
      sequence: lastTurn.sequence,
      turnId: lastTurn._id as mongoose.Types.ObjectId,
      text: cleanedText,
      totalTurns: lastTurn.sequence,
    };
  }

  let sequence = lastTurn ? lastTurn.sequence + 1 : 1;
  let turn: any;
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      turn = await LiveInterviewTurn.create({
        interviewId: interview._id,
        sequence,
        speaker,
        text: cleanedText,
        isQuestion,
        timestamp: timestamp ? new Date(timestamp) : new Date(),
      });
      break;
    } catch (err: any) {
      if (err?.code === 11000 && attempt < maxAttempts) {
        const latestTurn = await LiveInterviewTurn.findOne({
          interviewId: interview._id,
        })
          .sort({ sequence: -1 })
          .select("sequence speaker text")
          .lean();
        if (latestTurn && latestTurn.speaker === speaker && latestTurn.text === cleanedText) {
          console.log(
            `[Live Interview] Skipping concurrent duplicate ${speaker} turn #${latestTurn.sequence}`
          );
          return {
            saved: true,
            speaker,
            sequence: latestTurn.sequence,
            turnId: latestTurn._id as mongoose.Types.ObjectId,
            text: cleanedText,
            totalTurns: latestTurn.sequence,
          };
        }
        sequence = latestTurn ? latestTurn.sequence + 1 : sequence + 1;
      } else {
        throw err;
      }
    }
  }

  console.log(
    `[Live Interview] Saved ${speaker} turn #${sequence}`
  );

  return {
    saved: true,
    speaker,
    sequence,
    turnId: turn._id,
    text: cleanedText,
    totalTurns: sequence,
  };
};

export const sanitizePendingTurns = (
  rawPendingTurns: unknown
): PendingConversationTurn[] => {
  if (!Array.isArray(rawPendingTurns) || rawPendingTurns.length === 0) {
    return [];
  }

  return rawPendingTurns
    .slice(0, 20)
    .filter(
      (item): item is PendingConversationTurn =>
        Boolean(item) &&
        typeof item === "object" &&
        ((item as PendingConversationTurn).speaker === "interviewer" ||
          (item as PendingConversationTurn).speaker === "candidate") &&
        typeof (item as PendingConversationTurn).text === "string" &&
        (item as PendingConversationTurn).text.trim().length > 0 &&
        typeof (item as PendingConversationTurn).isQuestion === "boolean"
    )
    .map((item) => ({
      speaker: item.speaker,
      text: item.text.trim(),
      isQuestion: item.isQuestion,
      timestamp:
        typeof item.timestamp === "string" || item.timestamp instanceof Date
          ? item.timestamp
          : undefined,
    }));
};

export const flushPendingTurns = async ({
  interviewId,
  userId,
  sessionId,
  pendingTurns,
}: {
  interviewId: string;
  userId: string;
  sessionId?: string;
  pendingTurns?: PendingConversationTurn[];
}): Promise<void> => {
  if (!pendingTurns || pendingTurns.length === 0) {
    return;
  }

  for (const turn of pendingTurns) {
    await saveLiveConversationTurn({
      interviewId,
      userId,
      sessionId,
      speaker: turn.speaker,
      text: turn.text,
      timestamp: turn.timestamp,
      isQuestion: turn.isQuestion,
    });
  }
};

export const getLiveInterviewSession = async ({
  interviewId,
  userId,
}: {
  interviewId: string;
  userId: string;
}): Promise<LiveInterviewSessionResult> => {
  const interview = await getInterview({
    interviewId,
    userId,
  });

  const questionLimit = getInterviewQuestionLimit(
    interview.difficulty as "Easy" | "Medium" | "Hard"
  );

  const turns = await LiveInterviewTurn.find({
    interviewId: interview._id,
  }).sort({
    sequence: 1,
  });

  const stats = computeSessionStats(
    turns,
    questionLimit,
    interview.activeDurationSeconds || 0
  );
  const interviewerTurns = turns.filter((t) => t.speaker === "interviewer");
  const candidateTurnList = turns.filter((t) => t.speaker === "candidate");

  const lastInterviewer = interviewerTurns.length > 0 ? interviewerTurns[interviewerTurns.length - 1] : null;
  const lastCandidate = candidateTurnList.length > 0 ? candidateTurnList[candidateTurnList.length - 1] : null;

  return {
    interview: {
      id: interview._id,
      role: interview.role,
      interviewType: interview.interviewType,
      ...(interview.experienceLevel ? { experienceLevel: interview.experienceLevel } : {}),
      difficulty: interview.difficulty as "Easy" | "Medium" | "Hard",
      questionLimit,
      status: interview.status,
      startedAt: interview.startedAt,
      endedAt: interview.endedAt,
      activeDurationSeconds: interview.activeDurationSeconds || 0,
    },
    stats,
    turns: turns.map((t) => ({
      sequence: t.sequence,
      speaker: t.speaker,
      text: t.text,
      isQuestion: t.isQuestion,
      timestamp: t.timestamp,
    })),
    lastInterviewerTurn: lastInterviewer?.text || null,
    lastCandidateTurn: lastCandidate?.text || null,
  };
};

