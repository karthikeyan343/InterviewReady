import React from "react";
import { Box, Modal, TextField, Typography } from "@mui/material";
import type { NewInterviewModalProps } from "./types";
import { useNewInterviewForm } from "./hooks/useNewInterviewForm";
import ModalHeader from "./components/ModalHeader";
import InterviewTypeSelector from "./components/InterviewTypeSelector";
import ExperienceLevelSelector from "./components/ExperienceLevelSelector";
import DifficultySelector from "./components/DifficultySelector";
import ModalFooter from "./components/ModalFooter";

export const NewInterviewModal: React.FC<NewInterviewModalProps> = ({
  open,
  onClose,
  onCreate,
}) => {
  const {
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
  } = useNewInterviewForm({ onClose, onCreate });

  return (
    <Modal
      open={open}
      onClose={handleClose}
      aria-labelledby="new-interview-modal-title"
      sx={{
        display: "flex",
        justifyContent: "center",
        overflowY: "auto",
        p: {
          xs: "clamp(8px, 1.8dvh, 14px) 10px",
          sm: "clamp(12px, 2.5dvh, 24px) 20px",
        },
      }}
    >
      <Box
        sx={{
          position: "relative",
          my: "auto",
          width: {
            xs: "100%",
            sm: "min(520px, calc(100vw - 40px))",
          },
          maxWidth: {
            xs: "calc(100vw - 20px)",
            sm: "520px",
          },
          overflowX: "hidden",
          backgroundColor: "#ffffff",
          borderRadius: {
            xs: "14px",
            sm: "16px",
          },
          boxShadow: "0 20px 60px rgba(23, 32, 51, 0.16)",
          p: {
            xs: "clamp(14px, 2.2dvh, 20px) clamp(14px, 4vw, 20px)",
            sm: "clamp(16px, 2.6dvh, 26px) clamp(20px, 3vw, 28px)",
          },
          outline: "none",
          fontFamily: '"Manrope", sans-serif',
          boxSizing: "border-box",
        }}
      >
        <ModalHeader onClose={handleClose} />

        {error && (
          <Box
            sx={{
              backgroundColor: "#fff1f1",
              border: "1px solid #ffd6d6",
              borderRadius: "8px",
              px: "12px",
              py: "clamp(6px, 1.1dvh, 10px)",
              mb: "clamp(10px, 1.8dvh, 18px)",
            }}
          >
            <Typography
              sx={{
                fontSize: "clamp(11px, 1.5dvh, 12px)",
                fontWeight: 600,
                color: "#c54444",
                fontFamily: '"Manrope", sans-serif',
                lineHeight: 1.4,
              }}
            >
              {error}
            </Typography>
          </Box>
        )}

        {/* Job Role */}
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
            Job Role
          </Typography>

          <TextField
            fullWidth
            value={role}
            onChange={(event) => {
              setRole(event.target.value);
              setError("");
            }}
            placeholder="e.g. Frontend Developer"
            size="small"
            sx={{
              "& .MuiOutlinedInput-root": {
                height: "clamp(36px, 5.2dvh, 44px)",
                borderRadius: {
                  xs: "8px",
                  sm: "9px",
                },
                fontFamily: '"Manrope", sans-serif',
                fontSize: "clamp(11px, 1.55dvh, 12.5px)",
                "& fieldset": {
                  borderColor: "#dfe4ec",
                },
                "&:hover fieldset": {
                  borderColor: "#bfc8d8",
                },
                "&.Mui-focused fieldset": {
                  borderColor: "#356ae6",
                },
              },
              "& input": {
                padding: {
                  xs: "0 12px",
                  sm: "0 14px",
                },
              },
              "& input::placeholder": {
                color: "#9aa3b2",
                opacity: 1,
              },
            }}
          />
        </Box>

        <InterviewTypeSelector
          interviewType={interviewType}
          onSelectType={setInterviewType}
        />

        <ExperienceLevelSelector
          experienceLevel={experienceLevel}
          onSelectExperienceLevel={setExperienceLevel}
        />

        <DifficultySelector
          difficulty={difficulty}
          onSelectDifficulty={setDifficulty}
        />

        <ModalFooter onCancel={handleClose} onCreate={handleCreate} />
      </Box>
    </Modal>
  );
};

export default NewInterviewModal;
