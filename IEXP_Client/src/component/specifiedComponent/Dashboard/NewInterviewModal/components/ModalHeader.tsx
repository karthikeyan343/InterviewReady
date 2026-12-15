import React from "react";
import { Box, IconButton, Typography } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";

interface ModalHeaderProps {
  onClose: () => void;
}

export const ModalHeader: React.FC<ModalHeaderProps> = ({ onClose }) => {
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "space-between",
        mb: "clamp(12px, 2dvh, 20px)",
        gap: "12px",
      }}
    >
      <Box
        sx={{
          minWidth: 0,
          flex: 1,
        }}
      >
        <Typography
          id="new-interview-modal-title"
          sx={{
            fontSize: "clamp(16px, 2.3dvh, 20px)",
            lineHeight: 1.25,
            fontWeight: 800,
            color: "#172033",
            wordBreak: "break-word",
          }}
        >
          Create New Interview
        </Typography>

        <Typography
          sx={{
            fontSize: "clamp(11px, 1.5dvh, 12px)",
            lineHeight: 1.4,
            fontWeight: 500,
            color: "#7a8497",
            mt: "clamp(2px, 0.5dvh, 5px)",
          }}
        >
          Set up your interview preferences
        </Typography>
      </Box>

      <IconButton
        onClick={onClose}
        aria-label="Close"
        sx={{
          width: "clamp(28px, 4dvh, 34px)",
          height: "clamp(28px, 4dvh, 34px)",
          minWidth: "clamp(28px, 4dvh, 34px)",
          minHeight: "clamp(28px, 4dvh, 34px)",
          flexShrink: 0,
          color: "#7a8497",
          borderRadius: "9px",
          "&:hover": {
            backgroundColor: "#f5f7fb",
          },
          "&:active": {
            backgroundColor: "#eef2f8",
          },
        }}
      >
        <CloseIcon
          sx={{
            fontSize: {
              xs: "18px",
              sm: "19px",
            },
          }}
        />
      </IconButton>
    </Box>
  );
};

export default ModalHeader;
