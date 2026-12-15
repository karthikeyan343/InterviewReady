import { useState } from "react";
import { useResume } from "../../../../../services/apiQueries";
import type {
  DifficultyLevel,
  ExperienceLevel,
  InterviewType,
  NewInterviewModalProps,
} from "../types";

export const useNewInterviewForm = ({
  onClose,
  onCreate,
}: Pick<NewInterviewModalProps, "onClose" | "onCreate">) => {
  const { data: resumeData, isLoading: resumeLoading } = useResume();
  const [role, setRole] = useState("");
  const [interviewType, setInterviewType] = useState<InterviewType>("Mixed");
  const [experienceLevel, setExperienceLevel] =
    useState<ExperienceLevel>("0–1 years");
  const [difficulty, setDifficulty] = useState<DifficultyLevel>("Easy");
  const [error, setError] = useState("");

  const handleCreate = async () => {
    if (!resumeLoading && !resumeData?.resume) {
      setError(
        "Please upload your resume first, then you can continue the interview process."
      );
      return;
    }

    const cleanedRole = role.trim();

    if (!cleanedRole) {
      setError("Please enter a job role.");
      return;
    }

    setError("");

    try {
      await onCreate?.({
        role: cleanedRole,
        interviewType,
        experienceLevel,
        difficulty,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to create interview. Please try again."
      );
    }
  };

  const handleClose = () => {
    setError("");
    setRole("");
    setInterviewType("Mixed");
    setExperienceLevel("0–1 years");
    setDifficulty("Easy");
    onClose();
  };

  return {
    role,
    setRole,
    interviewType,
    setInterviewType,
    experienceLevel,
    setExperienceLevel,
    difficulty,
    setDifficulty,
    error,
    setError,
    handleCreate,
    handleClose,
  };
};
