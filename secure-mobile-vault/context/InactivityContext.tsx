import { useRiskLevel } from "@/context/RiskContext";
import { getAutoLockTimeout } from "@/services";
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

const HIGH_RISK_TIMEOUT_MS = 30_000;

interface InactivityContextValue {
  onUserActivity: () => void;
  reloadTimeout: () => Promise<void>;
}

const InactivityContext = createContext<InactivityContextValue>({
  onUserActivity: () => {},
  reloadTimeout: async () => {},
});

export function useInactivity() {
  return useContext(InactivityContext);
}

interface InactivityProviderProps {
  children: React.ReactNode;
  onTimeout: () => void;
}

export function InactivityProvider({
  children,
  onTimeout,
}: InactivityProviderProps) {
  const { riskLevel } = useRiskLevel();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timeoutMsRef = useRef<number>(0);
  const [ready, setReady] = useState(false);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startTimer = useCallback(() => {
    clearTimer();
    if (timeoutMsRef.current > 0) {
      timerRef.current = setTimeout(onTimeout, timeoutMsRef.current);
    }
  }, [clearTimer, onTimeout]);

  const reloadTimeout = useCallback(async () => {
    const userMs = await getAutoLockTimeout();

    if (riskLevel === "HIGH") {
      timeoutMsRef.current = userMs > 0 ? Math.min(userMs, HIGH_RISK_TIMEOUT_MS) : HIGH_RISK_TIMEOUT_MS;
    } else {
      timeoutMsRef.current = userMs;
    }

    startTimer();
  }, [riskLevel, startTimer]);

  useEffect(() => {
    reloadTimeout().then(() => setReady(true));
    return clearTimer;
  }, [reloadTimeout, clearTimer]);

  const onUserActivity = useCallback(() => {
    if (timeoutMsRef.current > 0) {
      startTimer();
    }
  }, [startTimer]);

  if (!ready) return null;

  return (
    <InactivityContext.Provider value={{ onUserActivity, reloadTimeout }}>
      {children}
    </InactivityContext.Provider>
  );
}
