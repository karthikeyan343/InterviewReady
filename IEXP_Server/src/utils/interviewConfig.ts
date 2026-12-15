export type InterviewDifficulty =
  "Easy" | "Medium" | "Hard";

export type ExperienceLevel =
  "0–1 years" | "1–3 years" | "3+ years";

export const EXPERIENCE_LEVELS: readonly ExperienceLevel[] = [
  "0–1 years",
  "1–3 years",
  "3+ years",
];

export const DEFAULT_EXPERIENCE_LEVEL: ExperienceLevel = "0–1 years";

export const normalizeExperienceLevel = (
  value: unknown
): ExperienceLevel | null => {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim().replace(/-/g, "–").replace(/\s+/g, " ");
  return (EXPERIENCE_LEVELS as readonly string[]).includes(normalized)
    ? (normalized as ExperienceLevel)
    : null;
};

export const getInterviewQuestionLimit = (
  difficulty: InterviewDifficulty
): number => {
  switch (difficulty) {
    case "Easy":
      return 20;

    case "Medium":
      return 30;

    case "Hard":
      return 40;

    default:
      return 10;
  }
};
