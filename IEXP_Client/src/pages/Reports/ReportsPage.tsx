import React, { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { useInterviews, useProcessingReportPolling } from "../../services/apiQueries";
import type { InterviewItem } from "./types";
import { ReportListPage } from "./components/ReportListPage";
import { ReportDetailPage } from "./components/ReportDetailPage";

const REPORTS_PAGE_SIZE = 10;

export const ReportsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [page, setPage] = useState(1);

  const { data: interviewsData, isLoading: loading, error: queryError } = useInterviews(
    id
      ? undefined
      : {
          page,
          limit: REPORTS_PAGE_SIZE,
          status: "Completed",
          hasReport: true,
        }
  );

  const rawInterviews = useMemo(
    () => interviewsData?.interviews ?? [],
    [interviewsData?.interviews]
  );

  const interviews = useMemo(
    () => rawInterviews as unknown as InterviewItem[],
    [rawInterviews]
  );

  const processingIds = useMemo(
    () =>
      rawInterviews
        .filter(
          (item) =>
            item.report?.status === "preparing" ||
            item.report?.status === "Processing" ||
            item.reportStatus === "preparing" ||
            item.reportStatus === "Processing"
        )
        .map((item) => item.id),
    [rawInterviews]
  );

  useProcessingReportPolling(processingIds);

  const error = queryError
    ? queryError instanceof Error
      ? queryError.message
      : "Failed to fetch interview reports."
    : "";

  if (id) {
    return (
      <ReportDetailPage
        interviews={interviews}
        interviewsLoading={loading}
        interviewsError={error}
      />
    );
  }

  return (
    <ReportListPage
      interviews={interviews}
      loading={loading}
      error={error}
      page={page}
      onPageChange={setPage}
      pagination={interviewsData?.pagination}
      summary={interviewsData?.summary}
    />
  );
};

export default ReportsPage;
