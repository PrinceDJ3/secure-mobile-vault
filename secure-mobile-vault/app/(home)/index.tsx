import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React from "react";
import { Alert, StyleSheet, Text, TouchableOpacity, View, ScrollView } from "react-native";

const AUTH_KEY = "USER_AUTHENTICATED";

export default function HomeScreen() {
  const router = useRouter();
  const handleSignOut = async () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign Out', style: 'destructive', onPress: async () => {
          await SecureStore.deleteItemAsync(AUTH_KEY);
          router.replace('/(auth)');
        } },
      ]);
  };
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <View style={styles.header}>
        <Text style={styles.title}>Home</Text>
        <Text style={styles.subtitle}>
          Welcome to your secure app
        </Text>
      </View>
      
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Authentication Successful</Text>
        <Text style={styles.cardText}>
          Your session is protected by biometric authentication.
        </Text>
        <Text style={styles.cardText}>
          All your data is secure and encrypted.
        </Text>
      </View>

      <TouchableOpacity 
        style={styles.signOutButton}
        onPress={handleSignOut}
        activeOpacity={0.8}
      >
        <Text style={styles.signOutButtonText}>Sign Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000', 
  },
  contentContainer: {
    padding: 20,
    paddingTop: 60,
  },
  header: {
    marginBottom: 32,
  },
  title: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#FFFFFF', 
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#8E8E93',
  },
  card: {
    backgroundColor: '#1C1C1E', 
    borderRadius: 16,
    padding: 24,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#2C2C2E',
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 12,
  },
  cardText: {
    fontSize: 16,
    color: '#8E8E93',
    marginBottom: 8,
    lineHeight: 24,
  },
  signOutButton: {
    backgroundColor: '#FF453A',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 40,
  },
  signOutButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});