export interface NewInterviewData {
  role: string;
  interviewType:
    | "Technical"
    | "Resume-Based"
    | "Mixed"
    | "Behavioral";
  experienceLevel?:
    | "0–1 years"
    | "1–3 years"
    | "3+ years";
  difficulty:
    | "Easy"
    | "Medium"
    | "Hard";
}

export type InterviewFilterType = "All" | "Completed" | "Left";
