import { useRef, useState } from "react";
import {
  useResume,
  useUploadResumeMutation,
  fetchResumeViewUrl,
} from "../../../../../services/apiQueries";

export const useResumeStatus = () => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { data, isLoading: loading } = useResume();
  const uploadResumeMutation = useUploadResumeMutation();
  const resume = data?.resume ?? null;

  const [error, setError] = useState("");

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleViewResume = async () => {
    try {
      setError("");
      const url = await fetchResumeViewUrl();
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      console.error("View resume error:", err);
      setError(
        err instanceof Error ? err.message : "Failed to open resume"
      );
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    setError("");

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
      await uploadResumeMutation.mutateAsync(file);
    } catch (err) {
      console.error("Resume upload error:", err);
      setError(
        err instanceof Error ? err.message : "Failed to upload resume"
      );
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  return {
    fileInputRef,
    resume,
    loading,
    uploading: uploadResumeMutation.isPending,
    error,
    formatDate,
    handleUploadClick,
    handleViewResume,
    handleFileChange,
  };
};
