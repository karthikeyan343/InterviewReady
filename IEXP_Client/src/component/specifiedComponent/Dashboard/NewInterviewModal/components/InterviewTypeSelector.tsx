import React from "react";
import { Box, Button, Typography } from "@mui/material";
import type { InterviewType } from "../types";

interface InterviewTypeSelectorProps {
  interviewType: InterviewType;
  onSelectType: (type: InterviewType) => void;
}

const TYPES: InterviewType[] = ["Technical", "Resume-Based", "Mixed"];

export const InterviewTypeSelector: React.FC<InterviewTypeSelectorProps> = ({
  interviewType,
  onSelectType,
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
        Interview Type
      </Typography>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          "@media (max-width: 340px)": {
            gridTemplateColumns: "1fr",
          },
          gap: {
            xs: "6px",
            sm: "8px",
          },
        }}
      >
        {TYPES.map((type) => (
          <Button
            key={type}
            onClick={() => onSelectType(type)}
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
              borderColor: interviewType === type ? "#356ae6" : "#dfe4ec",
              color: interviewType === type ? "#356ae6" : "#697386",
              backgroundColor: interviewType === type ? "#f4f7ff" : "#ffffff",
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
            {type}
          </Button>
        ))}
      </Box>
    </Box>
  );
};

export default InterviewTypeSelector;
