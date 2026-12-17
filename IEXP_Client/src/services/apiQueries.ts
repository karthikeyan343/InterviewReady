import { useEffect, useRef } from "react";
import { keepPreviousData, useMutation, useQueries, useQuery } from "@tanstack/react-query";
import { queryClient } from "./queryClient";

export class HttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

const getApiBaseUrl = (): string => {
  return import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";
};

const getAuthHeaders = (): Record<string, string> => {
  const token = localStorage.getItem("token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

const getCurrentUserId = (): string => {
  try {
    const storedUser = localStorage.getItem("user");
    if (storedUser) {
      const parsed = JSON.parse(storedUser) as { id?: string; _id?: string } | null;
      const id = parsed?.id || parsed?._id;
      if (typeof id === "string" && id.trim()) {
        return id.trim();
      }
    }
    const token = localStorage.getItem("token");
    if (token) {
      const payloadPart = token.split(".")[1];
      if (payloadPart) {
        const base64 = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
        const decoded = JSON.parse(atob(base64)) as { userId?: string } | null;
        if (typeof decoded?.userId === "string" && decoded.userId.trim()) {
          return decoded.userId.trim();
        }
      }
    }
  } catch {
    // Ignore malformed storage or token payloads
  }
  return "anonymous";
};

let onUnauthorizedRedirect: (() => void) | null = null;

export const registerUnauthorizedRedirect = (
  handler: (() => void) | null
) => {
  onUnauthorizedRedirect = handler;
};

const handleAuthError = (status: number) => {
  if (status === 401) {
    clearAllUserCache();
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    const path = window.location.pathname;
    if (path !== "/login" && path !== "/register" && path !== "/") {
      if (onUnauthorizedRedirect) {
        onUnauthorizedRedirect();
      } else {
        window.location.href = "/login";
      }
    }
  }
};

// ----------------------------------------------------
// Types
// ----------------------------------------------------

export interface RecentInterview {
  id: string;
  role: string;
  interviewType: "Technical" | "Resume-Based" | "Mixed" | "Behavioral";
  experienceLevel?: "0–1 years" | "1–3 years" | "3+ years" | string;
  difficulty: "Easy" | "Medium" | "Hard";
  status: "Not Started" | "In Progress" | "Completed" | "Abandoned" | "Left";
  createdAt: string;
  updatedAt?: string;
  startedAt?: string;
  endedAt?: string;
  reportStatus?: "none" | "preparing" | "ready" | "failed" | "NotRequired" | "Processing" | "Completed" | "Failed";
  score: number | null;
}

export interface DashboardStatsData {
  totalInterviews: number;
  completedInterviews: number;
  averageScore: number;
}

export interface ReadinessData {
  overall: number;
  technical: number;
  communication: number;
  problemSolvingScore?: number;
  problemSolving?: number;
}

export interface ContinuePracticeData {
  id: string;
  role: string;
  interviewType: "Technical" | "Resume-Based" | "Mixed" | "Behavioral";
  experienceLevel?: "0–1 years" | "1–3 years" | "3+ years" | string;
  difficulty: "Easy" | "Medium" | "Hard";
  status: "Not Started" | "In Progress" | "Left";
  createdAt: string;
  updatedAt?: string;
}

export interface DashboardResponse {
  stats: DashboardStatsData;
  readiness: ReadinessData;
  recentInterviews: RecentInterview[];
  continuePractice: ContinuePracticeData | null;
  resume: {
    uploaded: boolean;
    id?: string;
    originalFileName?: string;
    fileType?: string;
    createdAt?: string;
    updatedAt?: string;
  };
}

export interface InterviewItem {
  id: string;
  role: string;
  interviewType: string;
  experienceLevel?: "0–1 years" | "1–3 years" | "3+ years" | string;
  difficulty: "Easy" | "Medium" | "Hard";
  status: "Not Started" | "In Progress" | "Completed" | "Abandoned" | "Left";
  createdAt: string;
  updatedAt?: string;
  startedAt?: string;
  endedAt?: string;
  questionCount: number;
  durationMinutes: number | null;
  reportStatus?: "none" | "preparing" | "ready" | "failed" | "NotRequired" | "Processing" | "Completed" | "Failed";
  score: number | null;
  report: {
    id: string;
    status?: "preparing" | "ready" | "failed" | "NotRequired" | "Processing" | "Completed" | "Failed";
    overallScore: number;
    technicalScore: number;
    communicationScore: number;
    problemSolvingScore: number;
  } | null;
}

export interface ResumeData {
  id: string;
  originalFileName: string;
  fileType: string;
  uploadedAt: string;
  updatedAt?: string;
}

export interface InterviewReport {
  id: string;
  interviewId: string;
  role?: string;
  interviewType?: string;
  experienceLevel?: "0–1 years" | "1–3 years" | "3+ years" | string;
  difficulty?: "Easy" | "Medium" | "Hard" | string;
  overallScore: number;
  technicalScore: number;
  communicationScore: number;
  problemSolvingScore: number;
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  summary: string;
  status: "preparing" | "ready" | "failed" | "NotRequired" | "Processing" | "Completed" | "Failed";
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationTurn {
  id: string;
  sequence: number;
  speaker: "interviewer" | "candidate";
  text: string;
  isQuestion: boolean;
  timestamp: string;
}

export interface InterviewTranscriptResponse {
  message: string;
  interviewId: string;
  totalTurns: number;
  conversation: ConversationTurn[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
  pageSize?: number;
}

export interface InterviewsSummary {
  totalInterviews: number;
  completedInterviews: number;
  averageScore: number | null;
  bestScore: number | null;
  completedWithReportCount: number;
}

export interface InterviewsResponse {
  interviews: InterviewItem[];
  pagination?: PaginationMeta;
  summary?: InterviewsSummary;
}

export interface UseInterviewsOptions {
  page?: number;
  limit?: number;
  status?: string;
  hasReport?: boolean;
}

export interface ReportStatusResponse {
  status: "NotRequired" | "Processing" | "Completed" | "Failed";
  reportId?: string | null;
  overallScore?: number | null;
  error?: string | null;
  errorMessage?: string | null;
}

export interface CreateInterviewPayload {
  role: string;
  interviewType: "Technical" | "Resume-Based" | "Mixed" | "Behavioral";
  experienceLevel?: "0–1 years" | "1–3 years" | "3+ years";
  difficulty: "Easy" | "Medium" | "Hard";
}

// ----------------------------------------------------
// Query Hooks
// ----------------------------------------------------

export const useDashboardData = () => {
  const userId = getCurrentUserId();
  return useQuery<DashboardResponse>({
    queryKey: ["dashboard", userId],
    queryFn: async ({ signal }) => {
      const response = await fetch(`${getApiBaseUrl()}/interviews/dashboard`, {
        method: "GET",
        headers: getAuthHeaders(),
        signal,
      });
      if (!response.ok) {
        handleAuthError(response.status);
        throw new HttpError("Failed to fetch dashboard data", response.status);
      }
      return response.json();
    },
  });
};

export const useInterviews = (options?: UseInterviewsOptions) => {
  const userId = getCurrentUserId();
  const normalizedOptions = options
    ? {
        page: options.page ?? 1,
        limit: options.limit ?? 10,
        status: options.status || undefined,
        hasReport: options.hasReport || undefined,
      }
    : undefined;

  return useQuery<InterviewsResponse>({
    queryKey: normalizedOptions
      ? ["interviews", userId, normalizedOptions]
      : ["interviews", userId],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams();
      if (normalizedOptions) {
        params.set("page", String(normalizedOptions.page));
        params.set("limit", String(normalizedOptions.limit));
        if (normalizedOptions.status) {
          params.set("status", normalizedOptions.status);
        }
        if (normalizedOptions.hasReport) {
          params.set("hasReport", "true");
        }
      }
      const queryString = params.toString();
      const url = `${getApiBaseUrl()}/interviews${queryString ? `?${queryString}` : ""}`;

      const response = await fetch(url, {
        method: "GET",
        headers: getAuthHeaders(),
        signal,
      });
      if (!response.ok) {
        handleAuthError(response.status);
        const errorData = await response.json().catch(() => ({}));
        throw new HttpError(
          errorData.message || "Failed to load interviews.",
          response.status
        );
      }
      return response.json();
    },
    placeholderData: normalizedOptions ? keepPreviousData : undefined,
  });
};

export const useResume = () => {
  const userId = getCurrentUserId();
  return useQuery<{ resume: ResumeData | null }>({
    queryKey: ["resume", userId],
    queryFn: async ({ signal }) => {
      const response = await fetch(`${getApiBaseUrl()}/resume/me`, {
        method: "GET",
        headers: getAuthHeaders(),
        signal,
      });
      if (response.status === 404) {
        return { resume: null };
      }
      if (!response.ok) {
        handleAuthError(response.status);
        const data = await response.json().catch(() => ({}));
        throw new HttpError(data.message || "Failed to load resume.", response.status);
      }
      const data = await response.json();
      return { resume: data.resume ?? null };
    },
  });
};

export const fetchInterviewReport = async (
  interviewId: string,
  signal?: AbortSignal
): Promise<{ report: InterviewReport }> => {
  if (!interviewId) throw new HttpError("Interview ID is required", 400);
  const response = await fetch(
    `${getApiBaseUrl()}/interviews/${interviewId}/report`,
    {
      method: "GET",
      headers: getAuthHeaders(),
      signal,
    }
  );
  if (!response.ok) {
    handleAuthError(response.status);
    const data = await response.json().catch(() => ({}));
    throw new HttpError(
      data.message || "Failed to fetch interview report.",
      response.status
    );
  }
  return response.json();
};

export const prefetchReportDetails = (interviewId?: string): void => {
  if (!interviewId) return;
  const userId = getCurrentUserId();
  void queryClient.prefetchQuery({
    queryKey: ["report", userId, interviewId],
    queryFn: ({ signal }) => fetchInterviewReport(interviewId, signal),
    staleTime: 60_000,
  });
};

export const useInterviewReport = (interviewId?: string) => {
  const userId = getCurrentUserId();
  return useQuery<{ report: InterviewReport }>({
    queryKey: ["report", userId, interviewId],
    queryFn: ({ signal }) => {
      if (!interviewId) throw new HttpError("Interview ID is required", 400);
      return fetchInterviewReport(interviewId, signal);
    },
    enabled: !!interviewId,
    staleTime: (query) => {
      const status = query.state.data?.report?.status;
      return status === "Completed" || status === "ready" || status === "NotRequired"
        ? Infinity
        : 0;
    },
    // Poll report only while status is "preparing" or "Processing", stop on terminal states, errors, or cap
    refetchInterval: (query) => {
      if (query.state.error || query.state.dataUpdateCount >= 60) {
        return false;
      }
      const status = query.state.data?.report?.status;
      return status === "preparing" || status === "Processing" ? 3500 : false;
    },
  });
};

export const getInterviewTranscriptQueryKey = (interviewId: string) => [
  "interviewTranscript",
  getCurrentUserId(),
  interviewId,
];

export const fetchInterviewTranscript = async (
  interviewId: string,
  signal?: AbortSignal
): Promise<InterviewTranscriptResponse> => {
  if (!interviewId) throw new HttpError("Interview ID is required", 400);
  const response = await fetch(
    `${getApiBaseUrl()}/interviews/${interviewId}/transcript`,
    {
      method: "GET",
      headers: getAuthHeaders(),
      signal,
    }
  );
  if (!response.ok) {
    handleAuthError(response.status);
    const data = await response.json().catch(() => ({}));
    throw new HttpError(
      data.message || "Failed to fetch interview transcript.",
      response.status
    );
  }
  return response.json();
};

export const useInterviewTranscript = (interviewId?: string, enabled = true) => {
  const userId = getCurrentUserId();
  return useQuery<InterviewTranscriptResponse>({
    queryKey: ["interviewTranscript", userId, interviewId],
    queryFn: ({ signal }) => {
      if (!interviewId) throw new HttpError("Interview ID is required", 400);
      return fetchInterviewTranscript(interviewId, signal);
    },
    enabled: Boolean(interviewId && enabled),
    staleTime: Infinity,
  });
};

export const useProcessingReportPolling = (processingInterviewIds: string[]) => {
  const userId = getCurrentUserId();
  const resolvedIdsRef = useRef<Set<string>>(new Set());

  const results = useQueries({
    queries: processingInterviewIds.map((interviewId) => ({
      queryKey: ["reportStatus", userId, interviewId],
      queryFn: async ({ signal }: { signal: AbortSignal }) => {
        const response = await fetch(
          `${getApiBaseUrl()}/interviews/${interviewId}/report-status`,
          {
            method: "GET",
            headers: getAuthHeaders(),
            signal,
          }
        );
        if (!response.ok) {
          handleAuthError(response.status);
          throw new HttpError("Failed to poll report status", response.status);
        }
        return response.json() as Promise<ReportStatusResponse>;
      },
      enabled: Boolean(interviewId),
      staleTime: 0,
      refetchInterval: (query: {
        state: {
          error: unknown;
          dataUpdateCount: number;
          data?: ReportStatusResponse;
        };
      }) => {
        if (query.state.error || query.state.dataUpdateCount >= 60) {
          return false;
        }
        const status = query.state.data?.status;
        return !status || status === "Processing" ? 3500 : false;
      },
    })),
  });

  useEffect(() => {
    results.forEach((result, index) => {
      const interviewId = processingInterviewIds[index];
      const status = result.data?.status;
      if (!interviewId || !status) return;
      if (status === "Processing") {
        resolvedIdsRef.current.delete(interviewId);
      } else if (!resolvedIdsRef.current.has(interviewId)) {
        resolvedIdsRef.current.add(interviewId);
        invalidateReports(interviewId);
      }
    });
  }, [processingInterviewIds, results]);
};

export const retryReportGeneration = async (interviewId: string): Promise<void> => {
  const response = await fetch(
    `${getApiBaseUrl()}/interviews/${interviewId}/report/retry`,
    {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify({}),
    }
  );

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || "Failed to retry report generation.");
  }

  // Invalidate relevant queries so UI transitions immediately to Processing state
  invalidateReports(interviewId);
};

export const useRetryReportMutation = () => {
  return useMutation({
    mutationFn: (interviewId: string) => retryReportGeneration(interviewId),
  });
};

export const useCreateInterviewMutation = () => {
  return useMutation({
    mutationFn: async (payload: CreateInterviewPayload) => {
      const token = localStorage.getItem("token");
      if (!token) {
        throw new Error("Authentication required. Please login again.");
      }

      const response = await fetch(`${getApiBaseUrl()}/interviews`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new HttpError(
          result.message || "Failed to create interview. Please try again.",
          response.status
        );
      }

      const interviewId = result.interview?.id as string | undefined;
      if (!interviewId) {
        throw new Error("Interview ID not returned by server.");
      }

      return { interviewId, result };
    },
    onSuccess: () => {
      invalidateInterviews();
      invalidateDashboard();
    },
  });
};

export const useUploadResumeMutation = () => {
  return useMutation({
    mutationFn: async (file: File) => {
      const token = localStorage.getItem("token");
      if (!token) {
        throw new Error("Authentication required. Please login again.");
      }

      const formData = new FormData();
      formData.append("resume", file);

      const response = await fetch(`${getApiBaseUrl()}/resume/upload`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new HttpError(
          result?.reason || result?.message || "Failed to upload resume.",
          response.status
        );
      }

      return result as { message?: string };
    },
    onSuccess: () => {
      invalidateResume();
    },
  });
};

export const fetchResumeViewUrl = async (): Promise<string> => {
  const token = localStorage.getItem("token");
  if (!token) {
    throw new Error("Authentication required. Please login again.");
  }

  const response = await fetch(`${getApiBaseUrl()}/resume/view`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new HttpError(result?.message || "Failed to open resume.", response.status);
  }

  return result.url as string;
};

// ----------------------------------------------------
// Mutation / Cache Invalidation Utilities
// ----------------------------------------------------

export const invalidateDashboard = () => {
  void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
};

export const invalidateInterviews = () => {
  void queryClient.invalidateQueries({ queryKey: ["interviews"] });
};

export const invalidateResume = () => {
  void queryClient.invalidateQueries({ queryKey: ["resume"] });
  void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
};

export const invalidateReports = (interviewId?: string) => {
  const userId = getCurrentUserId();
  if (interviewId) {
    void queryClient.invalidateQueries({ queryKey: ["report", userId, interviewId] });
    void queryClient.invalidateQueries({ queryKey: ["reportStatus", userId, interviewId] });
    void queryClient.invalidateQueries({ queryKey: ["interviewTranscript", userId, interviewId] });
  } else {
    void queryClient.invalidateQueries({ queryKey: ["report"] });
    void queryClient.invalidateQueries({ queryKey: ["reportStatus"] });
    void queryClient.invalidateQueries({ queryKey: ["interviewTranscript"] });
  }
  void queryClient.invalidateQueries({ queryKey: ["interviews"] });
  void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
};

export const clearAllUserCache = () => {
  void queryClient.cancelQueries();
  queryClient.clear();
};
