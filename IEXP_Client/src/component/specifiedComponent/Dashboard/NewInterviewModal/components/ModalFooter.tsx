import React from "react";
import { Box, Button } from "@mui/material";

interface ModalFooterProps {
  onCancel: () => void;
  onCreate: () => void;
}

export const ModalFooter: React.FC<ModalFooterProps> = ({ onCancel, onCreate }) => {
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "row",
        justifyContent: "flex-end",
        gap: {
          xs: "8px",
          sm: "9px",
        },
        pt: "clamp(2px, 0.4dvh, 4px)",
        width: "100%",
      }}
    >
      <Button
        variant="outlined"
        onClick={onCancel}
        sx={{
          height: "clamp(36px, 5dvh, 42px)",
          minHeight: "clamp(36px, 5dvh, 42px)",
          px: {
            xs: "14px",
            sm: "17px",
          },
          borderRadius: {
            xs: "8px",
            sm: "9px",
          },
          textTransform: "none",
          fontFamily: '"Manrope", sans-serif',
          fontSize: "clamp(10.5px, 1.5dvh, 11.5px)",
          fontWeight: 700,
          borderColor: "#dce2ec",
          color: "#697386",
          whiteSpace: "nowrap",
          "&:hover": {
            borderColor: "#c5ccd8",
            backgroundColor: "#f7f9fc",
          },
        }}
      >
        Cancel
      </Button>

      <Button
        variant="contained"
        onClick={onCreate}
        sx={{
          height: "clamp(36px, 5dvh, 42px)",
          minHeight: "clamp(36px, 5dvh, 42px)",
          px: {
            xs: "15px",
            sm: "18px",
          },
          borderRadius: {
            xs: "8px",
            sm: "9px",
          },
          textTransform: "none",
          fontFamily: '"Manrope", sans-serif',
          fontSize: "clamp(10.5px, 1.5dvh, 11.5px)",
          fontWeight: 700,
          boxShadow: "none",
          whiteSpace: "nowrap",
          "&:hover": {
            boxShadow: "none",
          },
        }}
      >
        Create Interview
      </Button>
    </Box>
  );
};

export default ModalFooter;
