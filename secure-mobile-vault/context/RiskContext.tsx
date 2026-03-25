import React, { createContext, useCallback, useContext, useMemo, useState } from "react";

type Risk = "LOW" | "MEDIUM" | "HIGH";

interface RiskLevelContextValue {
  riskLevel: Risk;
  setRiskLevel: (level: Risk) => void;
  isExportDisabled: boolean;
  requiresReauth: boolean;
}

const RiskLevelContext = createContext<RiskLevelContextValue>({
  riskLevel: "LOW",
  setRiskLevel: () => {},
  isExportDisabled: false,
  requiresReauth: false,
});

export function useRiskLevel() {
  return useContext(RiskLevelContext);
}

export function RiskLevelProvider({ children }: { children: React.ReactNode }) {
  const [riskLevel, setRiskLevelState] = useState<Risk>("LOW");

  const setRiskLevel = useCallback((level: Risk) => {
    setRiskLevelState(level);
  }, []);

  const value = useMemo<RiskLevelContextValue>(() => ({
    riskLevel,
    setRiskLevel,
    isExportDisabled: riskLevel === "HIGH",
    requiresReauth: riskLevel === "MEDIUM" || riskLevel === "HIGH",
  }), [riskLevel, setRiskLevel]);

  return (
    <RiskLevelContext.Provider value={value}>
      {children}
    </RiskLevelContext.Provider>
  );
}
