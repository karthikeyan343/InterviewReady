import React, { useRef, useState } from "react";
import {
  useResume,
  useUploadResumeMutation,
  fetchResumeViewUrl,
} from "../../../services/apiQueries";

export const useResumeUpload = () => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const { data, isLoading: loading, error: queryError, refetch } = useResume();
  const uploadResumeMutation = useUploadResumeMutation();
  const resume = data?.resume ?? null;

  const [viewing, setViewing] = useState(false);
  const [error, setError] = useState(
    queryError
      ? queryError instanceof Error
        ? queryError.message
        : "Failed to load resume."
      : ""
  );
  const [message, setMessage] = useState("");

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    setError("");
    setMessage("");

    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");

    const isDocx =
      file.type ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
      file.name.toLowerCase().endsWith(".docx");

    if (!isPdf && !isDocx) {
      setError("Only PDF and DOCX files are allowed.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("File size must be less than 5 MB.");
      event.target.value = "";
      return;
    }

    try {
      const resData = await uploadResumeMutation.mutateAsync(file);
      setMessage(resData.message || "Resume uploaded successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to upload resume."
      );
    } finally {
      event.target.value = "";
    }
  };

  const handleViewResume = async () => {
    try {
      setViewing(true);
      setError("");

      const url = await fetchResumeViewUrl();
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to open resume."
      );
    } finally {
      setViewing(false);
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  return {
    fileInputRef,
    resume,
    loading,
    uploading: uploadResumeMutation.isPending,
    viewing,
    error,
    message,
    refetch,
    handleUpload,
    handleViewResume,
    triggerFileInput,
  };
};
