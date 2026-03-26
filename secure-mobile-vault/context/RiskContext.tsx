import React, { createContext, useCallback, useContext, useMemo, useState, useRef } from "react";

type Risk = "LOW" | "MEDIUM" | "HIGH";

interface RiskLevelContextValue {
  riskLevel: Risk;
  setRiskLevel: (level: Risk) => void;
  isExportDisabled: boolean;
  needsFileReauth: boolean;
  fileReauthCompleted: boolean;
  completeFileReauth: () => void;
  reauthInProgress: React.RefObject<boolean>;
  pickerActive: React.RefObject<boolean>;
}

const defaultRef = { current: false };

const RiskLevelContext = createContext<RiskLevelContextValue>({
  riskLevel: "LOW",
  setRiskLevel: () => {},
  isExportDisabled: false,
  needsFileReauth: false,
  fileReauthCompleted: false,
  completeFileReauth: () => {},
  reauthInProgress: defaultRef,
  pickerActive: defaultRef,
});

export function useRiskLevel() {
  return useContext(RiskLevelContext);
}

export function RiskLevelProvider({ children }: { children: React.ReactNode }) {
  const [riskLevel, setRiskLevelState] = useState<Risk>("LOW");
  const [fileReauthCompleted, setFileReauthCompleted] = useState(false);
  const reauthInProgress = useRef(false);
  const pickerActive = useRef(false);

  const setRiskLevel = useCallback((level: Risk) => {
    setRiskLevelState(level);
    setFileReauthCompleted(false);
  }, []);

  const completeFileReauth = useCallback(() => {
    setFileReauthCompleted(true);
  }, []);

  const value = useMemo<RiskLevelContextValue>(() => ({
    riskLevel,
    setRiskLevel,
    isExportDisabled: riskLevel === "HIGH",
    needsFileReauth: riskLevel === "MEDIUM" || riskLevel === "HIGH",
    fileReauthCompleted,
    completeFileReauth,
    reauthInProgress,
    pickerActive,
  }), [riskLevel, setRiskLevel, fileReauthCompleted, completeFileReauth]);

  return (
    <RiskLevelContext.Provider value={value}>
      {children}
    </RiskLevelContext.Provider>
  );
}
