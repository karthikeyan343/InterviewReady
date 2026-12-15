import React from "react";
import { GoogleOAuthProvider } from "@react-oauth/google";

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

interface AuthGoogleProviderProps {
  children: React.ReactNode;
}

export const AuthGoogleProvider: React.FC<AuthGoogleProviderProps> = ({
  children,
}) => {
  return (
    <GoogleOAuthProvider clientId={googleClientId}>
      {children}
    </GoogleOAuthProvider>
  );
};
