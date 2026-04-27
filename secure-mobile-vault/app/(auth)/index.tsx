import { AppCard } from "@/components/AppCard";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useAuth } from "@/context/AuthContext";
import { useRiskLevel } from "@/context/RiskContext";
import { useVault } from "@/context/VaultContext";
import { scoreSession } from "@/ml/anomalyScorer";
import { getLastFeatureVector, injectTestVector, recordUnlockStart, recordUnlockSuccess } from "@/ml/sessionLogger";
import { initialiseVaultStorage } from "@/services";
import { Buffer } from "buffer";
import * as ExpoCrypto from "expo-crypto";
import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";
import { useEffect, useState } from "react";
import { Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";

// SecureStore keys.
// AUTH_KEY flag used by the route guard.
// ENCRYPTION_KEY_STORE holds the base64 AES key it survives sign-out so
// previously-encrypted files stay decryptable. Only the Delete Vault flow
// in Settings clears it.
const AUTH_KEY = "USER_AUTHENTICATED";
const ENCRYPTION_KEY_STORE = "VAULT_ENCRYPTION_KEY";

export default function AuthScreen() {
  const [biometricType, setBiometricType] = useState('')
  const [isChecking, setIsChecking] = useState(true)
  const { onSignIn } = useAuth();
  const { setRiskLevel } = useRiskLevel();
  const { setEncryptionKey } = useVault();

  useEffect(() => {
    checkBiometricSupport();
  }, []);

  // Three-step gate: hardware present → user has enrolled → which kind.
  // The detected type is only used to label the sign-in button (Face / Fingerprint).
  const checkBiometricSupport = async () => {
    try {
      const compatible = await LocalAuthentication.hasHardwareAsync();
      if (!compatible) {
        Alert.alert('Error', 'Biometric authentication is not supported on this device');
        setIsChecking(false);
        return;
      }
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!enrolled) {
        Alert.alert('Error', 'Please set up biometrics on your device to continue.');
        setIsChecking(false);
        return;
      }
      const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
      if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
        setBiometricType('face');
      } else if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
        setBiometricType('fingerprint');
      } else {
        setBiometricType('Biometric');
      }
    } catch (error) {
      console.error('Error checking biometric support:', error);
      Alert.alert('Error', 'Error checking biometric support. Please try again.');
    } finally {
      setIsChecking(false);
    }
  };

  // Returns the persisted AES key, or generates and stores a fresh one on
  // first launch. The key is only ever held in memory after this call —
  // SecureStore is the source of truth.
  const loadOrCreateEncryptionKey = async (): Promise<Buffer> => {
    const existing = await SecureStore.getItemAsync(ENCRYPTION_KEY_STORE);
    if (existing) {
      return Buffer.from(existing, "base64");
    }

    // First time: generate a random 256-bit key
    const randomBytes = ExpoCrypto.getRandomBytes(32);
    const key = Buffer.from(randomBytes);
    await SecureStore.setItemAsync(ENCRYPTION_KEY_STORE, key.toString("base64"));
    return key;
  };

  // Sign-in flow. Steps, in order:
  //   1. record the unlock attempt (ML telemetry)
  //   2. prompt biometric (or passcode fallback)
  //   3. on success: record the success, score the previous session, load
  //      the encryption key into context, prepare vault directories,
  //      flip the auth flag, and call onSignIn so the route guard moves
  //      the user to /(home).
  const handleBiometricAuth = async () => {
    try {
      await recordUnlockStart();

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Authenticate to continue',
        fallbackLabel: 'Use passcode',
        disableDeviceFallback: false,
        cancelLabel: 'Cancel',
      });
      if (result.success) {
        await recordUnlockSuccess();

        // DEV: uncomment ONE line below to force a risk level for testing
        await injectTestVector("LOW");
        // await injectTestVector("MEDIUM");
        // await injectTestVector("HIGH");

        // The risk level updates the RiskContext as soon as the model returns.
        getLastFeatureVector().then((vector) => {
          const assessment = scoreSession(vector);
          if (assessment) {
            console.log(`[ML] Risk: ${assessment.risk} | Score: ${assessment.score.toFixed(4)}`);
            setRiskLevel(assessment.risk);
          }
        });

        const key = await loadOrCreateEncryptionKey();
        setEncryptionKey(key);
        await initialiseVaultStorage();

        await SecureStore.setItemAsync(AUTH_KEY, 'true');
        onSignIn();
      } else {
        Alert.alert('Error', 'Authentication failed. Please try again.');
      }
    } catch (error) {
      console.error('Error authenticating with biometrics:', error);
      Alert.alert('Error', 'Authentication failed. Please try again.');
    }
  };

  if (isChecking) {
    return <LoadingScreen message="Setting up authentication..." />;
  }

  return (
    <View style={styles.container}>
      <AppCard style={styles.signInCard} padding={40} borderRadius={20}>
        <Text style={styles.title}>Welcome Back</Text>
        <Text style={styles.subtitle}>
          Sign in using {biometricType || 'biometric authentication'}
        </Text>
        
        <TouchableOpacity 
          style={styles.button}
          onPress={handleBiometricAuth}
        >
          <Text style={styles.buttonText}>
            Authenticate with {biometricType || 'Biometrics'}
          </Text>
        </TouchableOpacity>
      </AppCard>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000', 
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  signInCard: {
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#FFFFFF', 
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 16,
    color: '#8E8E93', 
    textAlign: 'center',
    marginBottom: 40,
  },
  button: {
    backgroundColor: '#0A84FF', 
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});
