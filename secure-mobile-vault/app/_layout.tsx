import { LoadingScreen } from "@/components/LoadingScreen";
import { VaultProvider } from "@/context/VaultContext";
import { recordSessionEnd } from "@/ml/sessionLogger";
import { DarkTheme, ThemeProvider } from "@react-navigation/native";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, AppStateStatus } from "react-native";

const AUTH_KEY = "USER_AUTHENTICATED";

function useProtectedRoute() {
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    const checkAndRedirect = async () => {
      try {
        const value = await SecureStore.getItemAsync(AUTH_KEY);
        const isAuthenticated = value === "true";
        const inAuthGroup = segments[0] === "(auth)";

        if (!isAuthenticated && !inAuthGroup) {
          router.replace("/(auth)");
        } else if (isAuthenticated && inAuthGroup) {
          router.replace("/(home)");
        }
      } catch (error) {
        console.error("Error checking auth status in protected route:", error);
        if (segments[0] !== "(auth)") {
          router.replace("/(auth)");
        }
      }
    };

    checkAndRedirect();
  }, [segments, router]);

}

export default function RootLayout() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const appState = useRef(AppState.currentState);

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

  // Clear authentication when app goes to background and re-check when app comes to foreground
  useEffect(() => {
    const handleAppStateChange = async (nextAppState: AppStateStatus) => {
      if (
        appState.current.match(/active|foreground/) &&
        nextAppState.match(/inactive|background/)
      ) {
        try {
          await recordSessionEnd();
          await SecureStore.deleteItemAsync(AUTH_KEY);
          setIsAuthenticated(false);
        } catch (error) {
          console.error("Error clearing auth on background:", error);
        }
      } else if (
        appState.current.match(/inactive|background/) &&
        nextAppState === "active"
      ) {
        checkAuthStatus();
      }
      appState.current = nextAppState;
    };

    const subscription = AppState.addEventListener("change", handleAppStateChange);

    return () => {
      subscription?.remove();
    };
  }, [checkAuthStatus]);

  useProtectedRoute();

  if (isAuthenticated === null) {
    return <LoadingScreen />;
  }

  return (
  <VaultProvider>
    <ThemeProvider value={DarkTheme}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)"/>
        <Stack.Screen name="(home)"/>
        <Stack.Screen name="(vault)"/>
        <Stack.Screen name="(settings)"/>
      </Stack>
    </ThemeProvider>
  </VaultProvider>
  );
  
}
