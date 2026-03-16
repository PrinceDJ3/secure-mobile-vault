import { AppCard } from "@/components/AppCard";
import { CustomTabBar } from "@/components/CustomTabBar";
import { ScreenHeader } from "@/components/ScreenHeader";
import { getLastFeatureVector } from "@/ml/sessionLogger";
import * as SecureStore from "expo-secure-store";
import React, { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

const ML_KEYS = [
  "ml_unlock_start",
  "ml_unlock_duration",
  "ml_time_since_last_access",
  "ml_hour_sin",
  "ml_hour_cos",
  "ml_day_of_week",
  "ml_session_start",
  "ml_last_access",
] as const;

const FEATURE_LABELS = [
  "hour_sin",
  "hour_cos",
  "day_of_week",
  "time_since_last_access",
  "unlock_duration",
  "session_duration",
];

export default function HomeScreen() {
  const [mlData, setMlData] = useState<Record<string, string | null>>({});
  const [featureVector, setFeatureVector] = useState<number[] | null>(null);

  const loadMlData = useCallback(async () => {
    const entries: Record<string, string | null> = {};
    for (const key of ML_KEYS) {
      entries[key] = await SecureStore.getItemAsync(key);
    }
    setMlData(entries);
    setFeatureVector(await getLastFeatureVector());
  }, []);

  useEffect(() => {
    loadMlData();
  }, [loadMlData]);

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.contentContainer}>
        <ScreenHeader 
          title="Home" 
          subtitle="Welcome to your secure app" 
        />

        <AppCard>
          <Text style={styles.cardTitle}>Authentication Successful</Text>
          <Text style={styles.cardText}>
            Your session is protected by biometric authentication.
          </Text>
          <Text style={styles.cardText}>
            All your data is secure and encrypted.
          </Text>
        </AppCard>

        {/* TODO: Remove — temporary ML debug card */}
        <View style={styles.debugCard}>
          <View style={styles.debugHeader}>
            <Text style={styles.debugTitle}>ML Feature Debug</Text>
            <TouchableOpacity onPress={loadMlData} style={styles.refreshButton}>
              <Text style={styles.refreshText}>Refresh</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.debugSectionTitle}>SecureStore Values</Text>
          {ML_KEYS.map((key) => (
            <View key={key} style={styles.debugRow}>
              <Text style={styles.debugKey}>{key.replace("ml_", "")}</Text>
              <Text style={styles.debugValue}>{mlData[key] ?? "null"}</Text>
            </View>
          ))}

          <Text style={[styles.debugSectionTitle, { marginTop: 16 }]}>
            Last Feature Vector
          </Text>
          {featureVector ? (
            featureVector.map((val, i) => (
              <View key={i} style={styles.debugRow}>
                <Text style={styles.debugKey}>{FEATURE_LABELS[i]}</Text>
                <Text style={styles.debugValue}>{val.toFixed(4)}</Text>
              </View>
            ))
          ) : (
            <Text style={styles.debugNull}>
              No vector yet — background the app after auth to generate one
            </Text>
          )}
        </View>
      </ScrollView>
      <CustomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    padding: 20,
    paddingTop: 60,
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
  debugCard: {
    marginTop: 20,
    backgroundColor: '#1C1C1E',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#FF9500',
  },
  debugHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  debugTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FF9500',
  },
  refreshButton: {
    backgroundColor: '#FF9500',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  refreshText: {
    color: '#000',
    fontSize: 13,
    fontWeight: '600',
  },
  debugSectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8E8E93',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  debugRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  debugKey: {
    fontSize: 13,
    color: '#AAAAAA',
    fontFamily: 'Courier',
  },
  debugValue: {
    fontSize: 13,
    color: '#FFFFFF',
    fontFamily: 'Courier',
  },
  debugNull: {
    fontSize: 13,
    color: '#666',
    fontStyle: 'italic',
  },
});