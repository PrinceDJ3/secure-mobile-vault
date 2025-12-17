import { useRouter } from "expo-router";
import { StyleSheet, Text, TouchableOpacity, View, Alert} from "react-native";
import { useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";
import * as LocalAuthentication from "expo-local-authentication";

const AUTH_KEY = "USER_AUTHENTICATED";

export default function AuthScreen() {
  const [biometricType, setBiometricType] = useState('')
  const [isChecking, setIsChecking] = useState(true)
  const router = useRouter();

  useEffect(() => {
    checkBiometricSupport();
  }, []);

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

  const handleBiometricAuth = async () => {
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Authenticate to continue',
        fallbackLabel: 'Use passcode',
        disableDeviceFallback: false,
        cancelLabel: 'Cancel',
      });
      if (result.success) {
        await SecureStore.setItemAsync(AUTH_KEY, 'true');
        router.replace('/(home)');
      } else {
        Alert.alert('Error', 'Authentication failed. Please try again.');
      }
    } catch (error) {
      console.error('Error authenticating with biometrics:', error);
      Alert.alert('Error', 'Authentication failed. Please try again.');
    }
  };
  if (isChecking) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Setting up authentication...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.signInCard}>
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
      </View>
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
  loadingText: {
    color: '#FFFFFF',
    fontSize: 18,
  },
  signInCard: {
    backgroundColor: '#1C1C1E', 
    borderRadius: 20,
    padding: 40,
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2C2C2E',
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

