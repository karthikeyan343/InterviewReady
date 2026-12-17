import React, { Suspense, lazy, useEffect } from "react";
import { BrowserRouter, Routes, Route, useNavigate, useParams } from "react-router-dom";
import { Box, CircularProgress } from "@mui/material";
import { registerUnauthorizedRedirect } from "./services/apiQueries";

import LandingPage from "./pages/LandingPage";
import ProtectedRoute from "./component/wrapperComponent/ProtectedRoute";
import PublicRoute from "./component/wrapperComponent/PublicRoute";

const LoginPage = lazy(() => import("./pages/LoginPage"));
const RegistrationPage = lazy(() => import("./pages/RegistrationPage"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const InterviewPage = lazy(() => import("./pages/InterviewPage"));
const InterviewsPage = lazy(() => import("./pages/InterviewsPage"));
const ResumePage = lazy(() => import("./pages/ResumePage"));
const ReportsPage = lazy(() => import("./pages/ReportsPage"));
const ReportDetailPage = lazy(() => import("./pages/ReportDetailPage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));

const RouteFallback: React.FC = () => (
  <Box
    sx={{
      minHeight: "100vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "#f6f8fc",
    }}
  >
    <CircularProgress size={32} />
  </Box>
);

const InterviewRouteWrapper: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  return <InterviewPage key={id} />;
};

const AuthRedirectRegistrar: React.FC = () => {
  const navigate = useNavigate();

  useEffect(() => {
    registerUnauthorizedRedirect(() => {
      navigate("/login", { replace: true });
    });
    return () => registerUnauthorizedRedirect(null);
  }, [navigate]);

  return null;
};

const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AuthRedirectRegistrar />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route
            path="/"
            element={<LandingPage />}
          />

          <Route
            path="/login"
            element={
              <PublicRoute>
                <LoginPage />
              </PublicRoute>
            }
          />

          <Route
            path="/register"
            element={
              <PublicRoute>
                <RegistrationPage />
              </PublicRoute>
            }
          />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/interviews"
            element={
              <ProtectedRoute>
                <InterviewsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/interviews/:id"
            element={
              <ProtectedRoute>
                <InterviewRouteWrapper />
              </ProtectedRoute>
            }
          />

          <Route
            path="/resume"
            element={
              <ProtectedRoute>
                <ResumePage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/reports"
            element={
              <ProtectedRoute>
                <ReportsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/reports/:id"
            element={
              <ProtectedRoute>
                <ReportDetailPage />
              </ProtectedRoute>
            }
          />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
};

export default App;