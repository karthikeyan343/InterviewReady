import React from "react";
import { Box, Button, Typography } from "@mui/material";
import type { DifficultyLevel } from "../types";

interface DifficultySelectorProps {
  difficulty: DifficultyLevel;
  onSelectDifficulty: (level: DifficultyLevel) => void;
}

const LEVELS: DifficultyLevel[] = ["Easy", "Medium", "Hard"];

export const DifficultySelector: React.FC<DifficultySelectorProps> = ({
  difficulty,
  onSelectDifficulty,
}) => {
  return (
    <Box
      sx={{
        mb: "clamp(12px, 2dvh, 22px)",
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
        Difficulty
      </Typography>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: {
            xs: "6px",
            sm: "8px",
          },
        }}
      >
        {LEVELS.map((level) => (
          <Button
            key={level}
            onClick={() => onSelectDifficulty(level)}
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
                xs: "clamp(10px, 2.7vw, 11px)",
                sm: "clamp(10.5px, 1.5dvh, 11.5px)",
              },
              fontWeight: 700,
              borderColor: difficulty === level ? "#356ae6" : "#dfe4ec",
              color: difficulty === level ? "#356ae6" : "#697386",
              backgroundColor: difficulty === level ? "#f4f7ff" : "#ffffff",
              px: {
                xs: "6px",
                sm: "10px",
              },
              whiteSpace: "nowrap",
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

export default DifficultySelector;
