interface ResumePromptOptions {
  target: number;
  currentQ: number;
  answeredQ: number;
  lastQ: string;
  earlierQuestions?: string;
  previousTurns: string;
  sessionRole: string;
  sessionType: string;
  sessionExperienceLevel?: string;
  sessionDifficulty: string;
}

export const buildResumePrompt = ({
  target,
  currentQ,
  answeredQ,
  lastQ,
  earlierQuestions,
  previousTurns,
  sessionRole,
  sessionType,
  sessionExperienceLevel,
  sessionDifficulty,
}: ResumePromptOptions): string => {
  return `Resume the ongoing interview now.

${sessionRole ? `Role: ${sessionRole}\n` : ""}${sessionType ? `Interview Type: ${sessionType}\n` : ""}${sessionExperienceLevel ? `Experience Level: ${sessionExperienceLevel}\n` : ""}${sessionDifficulty ? `Difficulty: ${sessionDifficulty}\n` : ""}Target total questions: EXACTLY ${target} questions.

${earlierQuestions ? `EARLIER QUESTIONS ALREADY ASKED (DO NOT REPEAT):\n${earlierQuestions}\n\n` : ""}${previousTurns ? `RECENT CONVERSATION HISTORY:\n${previousTurns}\n` : ""}
CURRENT STATUS:
- Total target questions: ${target}
- Questions already asked: ${currentQ}
- Candidate answers received: ${answeredQ}
${lastQ ? `- Most recent question asked: "${lastQ}"` : ""}

CRITICAL INSTRUCTIONS:
1. Review the conversation history above. You are continuing this exact ${sessionType ? `${sessionType} ` : ""}interview for the role of ${sessionRole || "the candidate"}.
2. Do NOT restart from Question 1. Do NOT greet or introduce yourself again.
3. Every question counts toward the total of ${target}.
4. Remaining questions to ask: ${Math.max(0, target - currentQ)}.
${
  currentQ > answeredQ
    ? `5. The candidate has not answered Question ${currentQ} yet. Re-state Question ${currentQ} briefly and clearly, then wait for their answer.`
    : currentQ >= target
    ? `5. All ${target} questions have already been asked and answered. Do NOT ask another question; thank the candidate and conclude with: "Thank you. The interview is now complete."`
    : `5. Ask Question ${currentQ + 1} now based on the previous conversation and the ${sessionType || "interview"} requirements. Do NOT skip ahead or repeat any question already listed above.`
}
6. Ask exactly ONE question at a time and wait for the candidate's answer before proceeding.
7. When all ${target} questions have been answered, conclude with: "Thank you. The interview is now complete." and stop speaking.`;
};

interface SystemInstructionOptions {
  target: number;
  sessionRole: string;
  sessionType: string;
  sessionExperienceLevel?: string;
  sessionDifficulty: string;
}

export const buildSystemInstructionPrompt = ({
  target,
  sessionRole,
  sessionType,
  sessionExperienceLevel,
  sessionDifficulty,
}: SystemInstructionOptions): string => {
  const metaParts = [
    sessionRole ? `Role: ${sessionRole}` : "",
    sessionType ? `Type: ${sessionType}` : "",
    sessionExperienceLevel ? `Experience: ${sessionExperienceLevel}` : "",
    sessionDifficulty ? `Difficulty: ${sessionDifficulty}` : "",
  ]
    .filter(Boolean)
    .join(" | ");

  return `Begin the interview now.${metaParts ? ` (${metaParts})` : ""} Target total questions: ${target}. Follow your system instructions strictly: start with a brief professional introduction and Question 1, ask one question at a time, and conclude with "Thank you. The interview is now complete." after Question ${target} is answered.`;
};
