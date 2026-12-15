import { Response } from "express";
import mongoose from "mongoose";
import { AuthRequest } from "../middleware/authMiddleware.js";
import Interview from "../models/Interview.js";
import Resume from "../models/Resume.js";
import InterviewReport from "../models/InterviewReport.js";
import LiveInterviewTurn from "../models/LiveInterviewTurn.js";
import {
  DEFAULT_EXPERIENCE_LEVEL,
  normalizeExperienceLevel,
} from "../utils/interviewConfig.js";

export const createInterview = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.userId) {
      res.status(401).json({
        message: "Authentication required",
      });
      return;
    }

    const { role, interviewType, difficulty, experienceLevel: rawExperienceLevel } = req.body;

    if (!role || !interviewType || !difficulty) {
      res.status(400).json({
        message: "Role, interview type and difficulty are required",
      });
      return;
    }

    let resolvedExperienceLevel = DEFAULT_EXPERIENCE_LEVEL;
    if (
      rawExperienceLevel !== undefined &&
      rawExperienceLevel !== null &&
      String(rawExperienceLevel).trim() !== ""
    ) {
      const normalizedExp = normalizeExperienceLevel(rawExperienceLevel);
      if (!normalizedExp) {
        res.status(400).json({
          message:
            "Experience level must be 0–1 years, 1–3 years, or 3+ years",
        });
        return;
      }
      resolvedExperienceLevel = normalizedExp;
    }

    const cleanedRole = String(role).trim();

    if (!cleanedRole) {
      res.status(400).json({
        message: "Role cannot be empty",
      });
      return;
    }

    const allowedInterviewTypes = [
      "Technical",
      "Resume-Based",
      "Mixed",
      "Behavioral",
    ];

    if (!allowedInterviewTypes.includes(interviewType)) {
      res.status(400).json({
        message:
          "Interview type must be Technical, Resume-Based or Mixed",
      });
      return;
    }

    const allowedDifficulties = [
      "Easy",
      "Medium",
      "Hard",
    ];

    if (!allowedDifficulties.includes(difficulty)) {
      res.status(400).json({
        message:
          "Difficulty must be Easy, Medium or Hard",
      });
      return;
    }

    const resume = await Resume.findOne({
      userId: req.userId,
    });

    if (!resume) {
      res.status(404).json({
        message:
          "Resume not found. Please upload your resume before starting an interview.",
      });
      return;
    }

    const interview = await Interview.create({
      userId: req.userId,
      resumeId: resume._id,
      role: cleanedRole,
      interviewType,
      experienceLevel: resolvedExperienceLevel,
      difficulty,
      status: "Not Started",
    });

    res.status(201).json({
      message: "Interview created successfully",
      interview: {
        id: interview._id,
        role: interview.role,
        interviewType: interview.interviewType,
        experienceLevel: interview.experienceLevel,
        difficulty: interview.difficulty,
        status: interview.status,
        resumeId: interview.resumeId,
        createdAt: interview.createdAt,
      },
    });
  } catch (error) {
    console.error("Create interview error:", error);

    res.status(500).json({
      message: "Server error while creating interview",
    });
  }
};

export const getDashboardData = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.userId) {
      res.status(401).json({
        message: "Authentication required",
      });
      return;
    }

    const userObjectId = new mongoose.Types.ObjectId(req.userId);

    const [
      totalInterviews,
      completedInterviews,
      recentRaw,
      inProgressInterview,
      leftInterview,
      notStartedInterview,
      readinessAgg,
      resume,
    ] = await Promise.all([
      Interview.countDocuments({ userId: req.userId }),
      Interview.countDocuments({ userId: req.userId, status: "Completed" }),
      Interview.find({ userId: req.userId })
        .sort({ updatedAt: -1, createdAt: -1 })
        .limit(5)
        .select("role interviewType experienceLevel difficulty status createdAt updatedAt startedAt endedAt")
        .lean(),
      Interview.findOne({ userId: req.userId, status: "In Progress" })
        .sort({ updatedAt: -1, createdAt: -1 })
        .select("role interviewType experienceLevel difficulty status createdAt updatedAt")
        .lean(),
      Interview.findOne({ userId: req.userId, status: "Left" })
        .sort({ updatedAt: -1, createdAt: -1 })
        .select("role interviewType experienceLevel difficulty status createdAt updatedAt")
        .lean(),
      Interview.findOne({ userId: req.userId, status: "Not Started" })
        .sort({ updatedAt: -1, createdAt: -1 })
        .select("role interviewType difficulty status createdAt updatedAt")
        .lean(),
      InterviewReport.aggregate<{
        averageScore: number | null;
        technicalScore: number | null;
        communicationScore: number | null;
        problemSolvingScore: number | null;
      }>([
        {
          $match: {
            userId: userObjectId,
            status: { $in: ["ready", "Completed"] },
          },
        },
        {
          $group: {
            _id: null,
            averageScore: { $avg: "$overallScore" },
            technicalScore: { $avg: "$technicalScore" },
            communicationScore: { $avg: "$communicationScore" },
            problemSolvingScore: { $avg: "$problemSolvingScore" },
          },
        },
      ]),
      Resume.findOne({ userId: req.userId })
        .select("originalFileName fileType createdAt updatedAt")
        .lean(),
    ]);

    const recentInterviewIds = recentRaw.map((interview) => interview._id);
    const recentReports =
      recentInterviewIds.length > 0
        ? await InterviewReport.find({
            userId: req.userId,
            interviewId: { $in: recentInterviewIds },
          })
            .select("interviewId status overallScore")
            .lean()
        : [];

    const reportMap = new Map(
      recentReports.map((report) => [report.interviewId.toString(), report])
    );

    const aggStats = readinessAgg[0];
    const averageScore =
      typeof aggStats?.averageScore === "number"
        ? Math.round(aggStats.averageScore)
        : 0;
    const technicalScore =
      typeof aggStats?.technicalScore === "number"
        ? Math.round(aggStats.technicalScore)
        : 0;
    const communicationScore =
      typeof aggStats?.communicationScore === "number"
        ? Math.round(aggStats.communicationScore)
        : 0;
    const problemSolvingScore =
      typeof aggStats?.problemSolvingScore === "number"
        ? Math.round(aggStats.problemSolvingScore)
        : 0;

    const recentInterviews = recentRaw.map((interview) => {
      const report = reportMap.get(interview._id.toString());

      let reportStatus:
        | "Processing"
        | "Completed"
        | "Failed"
        | "NotRequired"
        | "none" = "none";

      if (report) {
        if (report.status === "ready" || report.status === "Completed") {
          reportStatus = "Completed";
        } else if (report.status === "failed" || report.status === "Failed") {
          reportStatus = "Failed";
        } else if (report.status === "NotRequired") {
          reportStatus = "NotRequired";
        } else {
          reportStatus = "Processing";
        }
      } else if (interview.status === "Completed") {
        reportStatus = "NotRequired";
      }

      const isReady =
        report && (report.status === "ready" || report.status === "Completed");

      return {
        id: interview._id,
        role: interview.role,
        interviewType: interview.interviewType,
        ...(interview.experienceLevel ? { experienceLevel: interview.experienceLevel } : {}),
        difficulty: interview.difficulty,
        status: interview.status,
        createdAt: interview.createdAt,
        updatedAt: interview.updatedAt,
        startedAt: interview.startedAt,
        endedAt: interview.endedAt,
        reportStatus,
        score: isReady ? report.overallScore : null,
      };
    });

    const continuePractice =
      inProgressInterview || leftInterview || notStartedInterview || null;

    const continuePracticeData = continuePractice
      ? {
          id: continuePractice._id,
          role: continuePractice.role,
          interviewType: continuePractice.interviewType,
          ...(continuePractice.experienceLevel
            ? { experienceLevel: continuePractice.experienceLevel }
            : {}),
          difficulty: continuePractice.difficulty,
          status: continuePractice.status,
          createdAt: continuePractice.createdAt,
          updatedAt: continuePractice.updatedAt,
        }
      : null;

    res.status(200).json({
      stats: {
        totalInterviews,
        completedInterviews,
        averageScore,
      },

      readiness: {
        overall: averageScore,
        technical: technicalScore,
        communication: communicationScore,
        problemSolving: problemSolvingScore,
      },

      recentInterviews,

      continuePractice: continuePracticeData,

      resume: resume
        ? {
            uploaded: true,
            id: resume._id,
            originalFileName: resume.originalFileName,
            fileType: resume.fileType,
            createdAt: resume.createdAt,
            updatedAt: resume.updatedAt,
          }
        : {
            uploaded: false,
          },
    });
  } catch (error) {
    console.error(
      "Get dashboard data error:",
      error
    );

    res.status(500).json({
      message:
        "Server error while fetching dashboard data",
    });
  }
};

export const getAllInterviews = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.userId) {
      res.status(401).json({
        message: "Authentication required",
      });
      return;
    }

    const hasPagination =
      req.query.page !== undefined || req.query.limit !== undefined;
    const parsedPage = Math.max(
      1,
      Number.parseInt(String(req.query.page || "1"), 10) || 1
    );
    const parsedLimit = Math.min(
      100,
      Math.max(1, Number.parseInt(String(req.query.limit || "10"), 10) || 10)
    );
    const hasReportOnly = req.query.hasReport === "true";

    const allowedStatuses = new Set([
      "Not Started",
      "In Progress",
      "Completed",
      "Abandoned",
      "Left",
    ]);

    const interviewFilter: Record<string, unknown> = {
      userId: req.userId,
    };

    if (typeof req.query.status === "string" && req.query.status.trim()) {
      const requestedStatuses = req.query.status
        .split(",")
        .map((s) => s.trim())
        .filter((s) => allowedStatuses.has(s));

      if (requestedStatuses.length === 1) {
        interviewFilter.status = requestedStatuses[0];
      } else if (requestedStatuses.length > 1) {
        interviewFilter.status = { $in: requestedStatuses };
      }
    }

    if (hasReportOnly) {
      const reportedInterviewIds = await InterviewReport.distinct(
        "interviewId",
        { userId: req.userId }
      );
      interviewFilter._id = { $in: reportedInterviewIds };
    }

    const userObjectId = new mongoose.Types.ObjectId(req.userId);

    const baseQuery = Interview.find(interviewFilter)
      .sort({
        updatedAt: -1,
        createdAt: -1,
      })
      .select(
        "role interviewType experienceLevel difficulty status createdAt updatedAt startedAt endedAt activeDurationSeconds"
      );

    if (hasPagination) {
      baseQuery.skip((parsedPage - 1) * parsedLimit).limit(parsedLimit);
    }

    const [
      totalItems,
      interviews,
      totalUserInterviews,
      completedUserInterviews,
      scoreAgg,
      completedWithReportCount,
    ] = await Promise.all([
      Interview.countDocuments(interviewFilter),
      baseQuery.lean(),
      Interview.countDocuments({ userId: req.userId }),
      Interview.countDocuments({ userId: req.userId, status: "Completed" }),
      InterviewReport.aggregate<{
        averageScore: number | null;
        bestScore: number | null;
      }>([
        {
          $match: {
            userId: userObjectId,
            status: { $in: ["ready", "Completed"] },
          },
        },
        {
          $group: {
            _id: null,
            averageScore: { $avg: "$overallScore" },
            bestScore: { $max: "$overallScore" },
          },
        },
      ]),
      InterviewReport.countDocuments({
        userId: req.userId,
      }),
    ]);

    const interviewIds = interviews.map((interview) => interview._id);

    const [reports, questionCounts] =
      interviewIds.length > 0
        ? await Promise.all([
            InterviewReport.find({
              userId: req.userId,
              interviewId: {
                $in: interviewIds,
              },
            })
              .select(
                "interviewId status overallScore technicalScore communicationScore problemSolvingScore"
              )
              .lean(),
            LiveInterviewTurn.aggregate<{
              _id: mongoose.Types.ObjectId;
              questionCount: number;
            }>([
              {
                $match: {
                  interviewId: {
                    $in: interviewIds,
                  },
                  speaker: "interviewer",
                  isQuestion: true,
                },
              },
              {
                $group: {
                  _id: "$interviewId",
                  questionCount: { $sum: 1 },
                },
              },
            ]),
          ])
        : [[], []];

    const reportMap = new Map(
      reports.map((report) => [report.interviewId.toString(), report])
    );

    const questionCountMap = new Map(
      questionCounts.map((entry) => [
        entry._id.toString(),
        entry.questionCount,
      ])
    );

    const result = interviews.map((interview) => {
      const interviewId = interview._id.toString();
      const report = reportMap.get(interviewId);
      const questionCount = questionCountMap.get(interviewId) ?? 0;

      let durationMinutes: number | null = null;

      if (
        typeof interview.activeDurationSeconds === "number" &&
        interview.activeDurationSeconds > 0
      ) {
        durationMinutes = Math.max(
          1,
          Math.round(interview.activeDurationSeconds / 60)
        );
      } else if (interview.startedAt && interview.endedAt) {
        durationMinutes = Math.max(
          1,
          Math.round(
            (new Date(interview.endedAt).getTime() -
              new Date(interview.startedAt).getTime()) /
              60000
          )
        );
      }

      let reportStatus:
        | "Processing"
        | "Completed"
        | "Failed"
        | "NotRequired"
        | "none" = "none";

      if (report) {
        if (report.status === "ready" || report.status === "Completed") {
          reportStatus = "Completed";
        } else if (report.status === "failed" || report.status === "Failed") {
          reportStatus = "Failed";
        } else if (report.status === "NotRequired") {
          reportStatus = "NotRequired";
        } else {
          reportStatus = "Processing";
        }
      } else if (interview.status === "Completed") {
        reportStatus = "NotRequired";
      }

      const isReady =
        report && (report.status === "ready" || report.status === "Completed");

      return {
        id: interview._id,
        role: interview.role,
        interviewType: interview.interviewType,
        ...(interview.experienceLevel ? { experienceLevel: interview.experienceLevel } : {}),
        difficulty: interview.difficulty,
        status: interview.status,
        createdAt: interview.createdAt,
        updatedAt: interview.updatedAt,
        startedAt: interview.startedAt,
        endedAt: interview.endedAt,
        questionCount,
        durationMinutes,
        reportStatus,
        score: isReady ? report.overallScore : null,
        report: report
          ? {
              id: report._id,
              status: reportStatus,
              overallScore: report.overallScore,
              technicalScore: report.technicalScore,
              communicationScore: report.communicationScore,
              problemSolvingScore: report.problemSolvingScore,
            }
          : null,
      };
    });

    const effectiveLimit = hasPagination
      ? parsedLimit
      : Math.max(1, result.length);
    const totalPages = hasPagination
      ? Math.max(1, Math.ceil(totalItems / parsedLimit))
      : 1;

    const summaryAgg = scoreAgg[0];
    const summaryAverageScore =
      typeof summaryAgg?.averageScore === "number"
        ? Math.round(summaryAgg.averageScore)
        : null;
    const summaryBestScore =
      typeof summaryAgg?.bestScore === "number"
        ? summaryAgg.bestScore
        : null;

    res.status(200).json({
      interviews: result,
      pagination: {
        page: hasPagination ? parsedPage : 1,
        limit: hasPagination ? parsedLimit : result.length,
        totalItems,
        totalPages,
        hasNextPage: hasPagination ? parsedPage * parsedLimit < totalItems : false,
        hasPrevPage: hasPagination ? parsedPage > 1 : false,
        pageSize: effectiveLimit,
      },
      summary: {
        totalInterviews: totalUserInterviews,
        completedInterviews: completedUserInterviews,
        averageScore: summaryAverageScore,
        bestScore: summaryBestScore,
        completedWithReportCount,
      },
    });
  } catch (error) {
    console.error(
      "Get all interviews error:",
      error
    );

    res.status(500).json({
      message:
        "Server error while fetching interviews",
    });
  }
};
