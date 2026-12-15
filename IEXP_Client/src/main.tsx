import React from "react";
import ReactDOM from "react-dom/client";
import { createTheme, ThemeProvider } from "@mui/material/styles";

import App from "./App";
import "./index.css";
import { ServerWakeupProvider } from "./context/ServerWakeupContext";

import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./services/queryClient";

const theme = createTheme({
  typography: {
    fontFamily: '"Manrope", sans-serif',
  },
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <ServerWakeupProvider>
          <App />
        </ServerWakeupProvider>
      </ThemeProvider>
    </QueryClientProvider>
  </React.StrictMode>
);