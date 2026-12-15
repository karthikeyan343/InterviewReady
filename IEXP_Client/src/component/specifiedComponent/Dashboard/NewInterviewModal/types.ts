export type InterviewType = "Technical" | "Resume-Based" | "Mixed";

export type ExperienceLevel = "0–1 years" | "1–3 years" | "3+ years";

export type DifficultyLevel = "Easy" | "Medium" | "Hard";

export interface NewInterviewModalProps {
  open: boolean;
  onClose: () => void;
  onCreate?: (data: {
    role: string;
    interviewType: InterviewType;
    experienceLevel: ExperienceLevel;
    difficulty: DifficultyLevel;
  }) => void | Promise<void>;
}
