import React from "react";
import { Box, Button, Typography } from "@mui/material";
import type { ExperienceLevel } from "../types";

interface ExperienceLevelSelectorProps {
  experienceLevel: ExperienceLevel;
  onSelectExperienceLevel: (level: ExperienceLevel) => void;
}

const EXPERIENCE_LEVELS: ExperienceLevel[] = [
  "0–1 years",
  "1–3 years",
  "3+ years",
];

export const ExperienceLevelSelector: React.FC<ExperienceLevelSelectorProps> = ({
  experienceLevel,
  onSelectExperienceLevel,
}) => {
  return (
    <Box
      sx={{
        mb: "clamp(10px, 1.9dvh, 20px)",
      }}
    >
      <Typography
        sx={{
          fontSize: "clamp(11px, 1.5dvh, 12px)",
          fontWeight: 800,
          color: "#172033",
          mb: "clamp(5px, 0.9dvh, 8px)",
        }}
      >
        Experience Level
      </Typography>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          "@media (max-width: 320px)": {
            gridTemplateColumns: "1fr",
          },
          gap: {
            xs: "6px",
            sm: "8px",
          },
        }}
      >
        {EXPERIENCE_LEVELS.map((level) => (
          <Button
            key={level}
            onClick={() => onSelectExperienceLevel(level)}
            variant="outlined"
            sx={{
              height: "clamp(34px, 5dvh, 42px)",
              minHeight: "clamp(34px, 5dvh, 42px)",
              minWidth: 0,
              borderRadius: {
                xs: "8px",
                sm: "9px",
              },
              textTransform: "none",
              fontFamily: '"Manrope", sans-serif',
              fontSize: {
                xs: "clamp(9.5px, 2.6vw, 11px)",
                sm: "clamp(10.5px, 1.5dvh, 11.5px)",
              },
              fontWeight: 700,
              borderColor: experienceLevel === level ? "#356ae6" : "#dfe4ec",
              color: experienceLevel === level ? "#356ae6" : "#697386",
              backgroundColor: experienceLevel === level ? "#f4f7ff" : "#ffffff",
              px: {
                xs: "4px",
                sm: "10px",
              },
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              "&:hover": {
                borderColor: "#356ae6",
                backgroundColor: "#f4f7ff",
              },
              "&:active": {
                backgroundColor: "#edf3ff",
              },
            }}
          >
            {level}
          </Button>
        ))}
      </Box>
    </Box>
  );
};

export default ExperienceLevelSelector;
