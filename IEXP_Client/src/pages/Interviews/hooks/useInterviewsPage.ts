import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  useInterviews,
  useProcessingReportPolling,
  useCreateInterviewMutation,
  type InterviewItem,
} from "../../../services/apiQueries";
import type { InterviewFilterType, NewInterviewData } from "../types";

const INTERVIEWS_PAGE_SIZE = 10;

export const useInterviewsPage = () => {
  const navigate = useNavigate();

  const [openModal, setOpenModal] = useState(false);
  const [selectedFilter, setSelectedFilterState] = useState<InterviewFilterType>("All");
  const [page, setPage] = useState(1);

  const statusParam =
    selectedFilter === "All"
      ? "Completed,Left"
      : selectedFilter === "Completed"
      ? "Completed"
      : "Left";

  const { data, isLoading: loading, error: queryError } = useInterviews({
    page,
    limit: INTERVIEWS_PAGE_SIZE,
    status: statusParam,
  });

  const interviews: InterviewItem[] = useMemo(
    () => data?.interviews ?? [],
    [data?.interviews]
  );

  const processingInterviewIds = useMemo(
    () =>
      interviews
        .filter(
          (i) =>
            i.report?.status === "preparing" ||
            i.report?.status === "Processing" ||
            i.reportStatus === "preparing" ||
            i.reportStatus === "Processing"
        )
        .map((i) => i.id),
    [interviews]
  );

  useProcessingReportPolling(processingInterviewIds);

  const error = queryError
    ? queryError instanceof Error
      ? queryError.message
      : "Failed to load interviews."
    : "";

  const setSelectedFilter = (filter: InterviewFilterType) => {
    setSelectedFilterState(filter);
    setPage(1);
  };

  const summary = data?.summary;
  const pagination = data?.pagination;

  const totalInterviewsCount = summary?.totalInterviews ?? interviews.length;
  const completedInterviewsCount =
    summary?.completedInterviews ??
    interviews.filter((item) => item.status === "Completed").length;

  const averageScoreDisplay =
    summary !== undefined
      ? summary.averageScore !== null
        ? `${summary.averageScore}%`
        : "—"
      : "—";

  const filteredInterviews = interviews;

  const createInterviewMutation = useCreateInterviewMutation();

  const handleCreateInterview = async (newInterviewData: NewInterviewData) => {
    try {
      const { interviewId } = await createInterviewMutation.mutateAsync(newInterviewData);
      setOpenModal(false);
      navigate(`/interviews/${interviewId}`);
    } catch (createErr) {
      console.error("Create interview error:", createErr);
      throw createErr;
    }
  };

  return {
    navigate,
    loading,
    error,
    openModal,
    setOpenModal,
    selectedFilter,
    setSelectedFilter,
    page,
    setPage,
    pagination,
    totalInterviewsCount,
    completedInterviewsCount,
    averageScoreDisplay,
    filteredInterviews,
    handleCreateInterview,
  };
};
