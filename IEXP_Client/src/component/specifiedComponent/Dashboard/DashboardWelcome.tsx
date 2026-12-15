import React, { useState } from "react";
import { Box, Button, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import { useNavigate } from "react-router-dom";

import NewInterviewModal from "./NewInterviewModal";
import { useCreateInterviewMutation } from "../../../services/apiQueries";

interface NewInterviewData {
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

const getGreeting = (): string => {
  const currentHour = new Date().getHours();
  if (currentHour < 12) {
    return "Good morning";
  }
  if (currentHour < 17) {
    return "Good afternoon";
  }
  return "Good evening";
};

const DashboardWelcome: React.FC = () => {
  const [openModal, setOpenModal] = useState(false);

  const navigate = useNavigate();
  const createInterviewMutation = useCreateInterviewMutation();

  const storedUser = localStorage.getItem("user");
  const user = storedUser ? JSON.parse(storedUser) : null;
  const userName = user?.name || "there";

  const greeting = getGreeting();

  const handleCreateInterview = async (data: NewInterviewData) => {
    try {
      const { interviewId } = await createInterviewMutation.mutateAsync(data);
      setOpenModal(false);
      navigate(`/interviews/${interviewId}`);
    } catch (error) {
      console.error("Create interview error:", error);
      throw error;
    }
  };

  return (
    <>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "20px",
          mb: "28px",
          flexWrap: {
            xs: "wrap",
            sm: "nowrap",
          },
        }}
      >
        <Box>
          <Typography
            sx={{
              fontSize: {
                xs: "20px",
                sm: "28px",
                md: "30px",
              },
              fontWeight: 700,
              color: "#172033",
              lineHeight: 1.25,
              letterSpacing: "-0.5px",
            }}
          >
            {greeting}, {userName}
          </Typography>

          <Typography
            sx={{
              mt: "7px",
              fontSize: "14px",
              color: "#697386",
              fontWeight: 500,
            }}
          >
            Ready for your next interview?
          </Typography>
        </Box>

        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => setOpenModal(true)}
          sx={{
            minWidth: "150px",
            height: "44px",
            px: "18px",
            borderRadius: "10px",
            textTransform: "none",
            fontFamily: '"Manrope", sans-serif',
            fontSize: "13px",
            fontWeight: 700,
            boxShadow: "none",
            "&:hover": {
              boxShadow: "none",
            },
          }}
        >
          New Interview
        </Button>
      </Box>

      <NewInterviewModal
        open={openModal}
        onClose={() => setOpenModal(false)}
        onCreate={handleCreateInterview}
      />
    </>
  );
};

export default DashboardWelcome;
