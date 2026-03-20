import React, { createContext, useContext } from "react";

interface AuthContextValue {
  onSignIn: () => void;
  onSignOut: () => void;
}

const AuthContext = createContext<AuthContextValue>({
  onSignIn: () => {},
  onSignOut: () => {},
});

export const AuthProvider = AuthContext.Provider;

export function useAuth() {
  return useContext(AuthContext);
}
