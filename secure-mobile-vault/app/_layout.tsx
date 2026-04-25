import { LoadingScreen } from "@/components/LoadingScreen";
import { AuthProvider } from "@/context/AuthContext";
import { InactivityProvider, useInactivity } from "@/context/InactivityContext";
import { RiskLevelProvider, useRiskLevel } from "@/context/RiskContext";
import { VaultProvider } from "@/context/VaultContext";
import { recordSessionEnd } from "@/ml/sessionLogger";
import { DarkTheme, ThemeProvider } from "@react-navigation/native";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, AppStateStatus, View } from "react-native";

const AUTH_KEY = "USER_AUTHENTICATED";

function useProtectedRoute(isAuthenticated: boolean | null) {
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isAuthenticated === null) return;

    const inAuthGroup = segments[0] === "(auth)";

    if (!isAuthenticated && !inAuthGroup) {
      router.replace("/(auth)");
    } else if (isAuthenticated && inAuthGroup) {
      router.replace("/(home)");
    }
  }, [isAuthenticated, segments, router]);
}

export default function RootLayout() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  const checkAuthStatus = useCallback(async () => {
    try {
      const value = await SecureStore.getItemAsync(AUTH_KEY);
      setIsAuthenticated(value === "true");
    } catch (error) {
      console.error("Error checking auth status:", error);
      setIsAuthenticated(false);
    }
  }, []);

  useEffect(() => {
    checkAuthStatus();
  }, [checkAuthStatus]);

  const onSignIn = useCallback(() => {
    setIsAuthenticated(true);
  }, []);

  const onSignOut = useCallback(async () => {
    await recordSessionEnd();
    await SecureStore.deleteItemAsync(AUTH_KEY);
    setIsAuthenticated(false);
  }, []);

  const authContextValue = useMemo(() => ({ onSignIn, onSignOut }), [onSignIn, onSignOut]);

  useProtectedRoute(isAuthenticated);

  if (isAuthenticated === null) {
    return <LoadingScreen />;
  }

  return (
    <AuthProvider value={authContextValue}>
      <RiskLevelProvider>
        <AppSessionManager
          checkAuthStatus={checkAuthStatus}
          onSignOut={onSignOut}
        >
          <VaultProvider>
            <InactivityProvider onTimeout={onSignOut}>
              <AppContent />
            </InactivityProvider>
          </VaultProvider>
        </AppSessionManager>
      </RiskLevelProvider>
    </AuthProvider>
  );
}

function AppSessionManager({
  children,
  checkAuthStatus,
  onSignOut,
}: {
  children: React.ReactNode;
  checkAuthStatus: () => Promise<void>;
  onSignOut: () => Promise<void>;
}) {
  const appState = useRef(AppState.currentState);
  const { reauthInProgress, pickerActive } = useRiskLevel();

  useEffect(() => {
    const handleAppStateChange = async (nextAppState: AppStateStatus) => {
      if (
        appState.current === "active" &&
        nextAppState.match(/inactive|background/)
      ) {
        if (reauthInProgress.current || pickerActive.current) {
          appState.current = nextAppState;
          return;
        }

        try {
          await recordSessionEnd();
          await SecureStore.deleteItemAsync(AUTH_KEY);
        } catch (error) {
          console.error("Error clearing auth on background:", error);
        }
      } else if (
        appState.current !== "active" &&
        nextAppState === "active"
      ) {
        if (!reauthInProgress.current && !pickerActive.current) {
          checkAuthStatus();
        }
      }
      appState.current = nextAppState;
    };

    const subscription = AppState.addEventListener("change", handleAppStateChange);

    return () => {
      subscription?.remove();
    };
  }, [checkAuthStatus, reauthInProgress, pickerActive]);

  return <>{children}</>;
}

function AppContent() {
  const { onUserActivity } = useInactivity();

  return (
    <View
      style={{ flex: 1 }}
      onStartShouldSetResponderCapture={() => {
        onUserActivity();
        return false;
      }}
    >
      <ThemeProvider value={DarkTheme}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(auth)"/>
          <Stack.Screen name="(home)"/>
          <Stack.Screen name="(vault)"/>
          <Stack.Screen name="(settings)"/>
        </Stack>
      </ThemeProvider>
    </View>
  );
}
