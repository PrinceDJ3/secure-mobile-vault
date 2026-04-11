import { AppCard } from "@/components/AppCard";
import { CustomTabBar } from "@/components/CustomTabBar";
import { ScreenHeader } from "@/components/ScreenHeader";
import { getLastFeatureVector } from "@/ml/sessionLogger";
import { VaultItem } from "@/services/database";
import { getActiveVaultItems } from "@/services/vaultRepository";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import * as SecureStore from "expo-secure-store";
import React, { useCallback, useEffect, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const value = bytes / Math.pow(1024, i);
  return `${value % 1 === 0 ? value : value.toFixed(1)} ${units[i]}`;
}

function getTime(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60_000);
  const diffHours = Math.floor(diffMs / 3_600_000);
  const diffDays = Math.floor(diffMs / 86_400_000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function formatLastAccess(timestampMs: number): string {
  const date = new Date(timestampMs);
  const now = new Date();
  const time = date.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();
  if (isToday) return `Today at ${time}`;
  const dateStr = date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  return `${dateStr} at ${time}`;
}

interface VaultStats {
  total: number;
  photos: number;
  videos: number;
  files: number;
  totalBytes: number;
  lastItem: VaultItem | null;
}

function computeStats(items: VaultItem[]): VaultStats {
  let photos = 0;
  let videos = 0;
  let files = 0;
  let totalBytes = 0;
  for (const item of items) {
    if (item.file_type === "photo") photos++;
    else if (item.file_type === "video") videos++;
    else files++;
    totalBytes += item.file_size ?? 0;
  }
  return {
    total: items.length,
    photos,
    videos,
    files,
    totalBytes,
    lastItem: items.length > 0 ? items[0] : null,
  };
}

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

  const [stats, setStats] = useState<VaultStats>({
    total: 0,
    photos: 0,
    videos: 0,
    files: 0,
    totalBytes: 0,
    lastItem: null,
  });
  const [lastAccess, setLastAccess] = useState<string | null>(null);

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

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        const [items, accessRaw] = await Promise.all([
          getActiveVaultItems(),
          SecureStore.getItemAsync("ml_last_access"),
        ]);
        if (cancelled) return;
        setStats(computeStats(items));
        setLastAccess(accessRaw);
      })();
      return () => {
        cancelled = true;
      };
    }, []),
  );

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.contentContainer}
      >
        <ScreenHeader
          title="Vault"
          subtitle="Your secure storage at a glance"
        />

        <AppCard>
          <View style={styles.securityRow}>
            <Ionicons name="shield-checkmark" size={20} color="#30D158" />
            <Text style={styles.securityText}>
              All {stats.total} {stats.total === 1 ? "item" : "items"} encrypted
            </Text>
          </View>
          {lastAccess && (
            <View style={styles.securityRow}>
              <Ionicons name="lock-closed" size={20} color="#30D158" />
              <Text style={styles.securityText}>
                Last access: {formatLastAccess(parseInt(lastAccess, 10))}
              </Text>
            </View>
          )}
        </AppCard>

        <AppCard>
          <View style={styles.overviewRow}>
            <View style={styles.overviewStat}>
              <Text style={styles.overviewValue}>{stats.total}</Text>
              <Text style={styles.overviewLabel}>
                {stats.total === 1 ? "Item" : "Items"}
              </Text>
            </View>
            <View style={styles.overviewDivider} />
            <View style={styles.overviewStat}>
              <Text style={styles.overviewValue}>
                {formatBytes(stats.totalBytes)}
              </Text>
              <Text style={styles.overviewLabel}>Storage</Text>
            </View>
          </View>
        </AppCard>

        <AppCard>
          <View style={styles.typeRow}>
            <View style={styles.typeStat}>
              <Ionicons name="image" size={22} color="#0A84FF" />
              <Text style={styles.typeCount}>{stats.photos}</Text>
              <Text style={styles.typeLabel}>Photos</Text>
            </View>
            <View style={styles.typeStat}>
              <Ionicons name="videocam" size={22} color="#BF5AF2" />
              <Text style={styles.typeCount}>{stats.videos}</Text>
              <Text style={styles.typeLabel}>Videos</Text>
            </View>
            <View style={styles.typeStat}>
              <Ionicons name="document" size={22} color="#FF9F0A" />
              <Text style={styles.typeCount}>{stats.files}</Text>
              <Text style={styles.typeLabel}>Files</Text>
            </View>
          </View>
        </AppCard>

        <AppCard>
          <View style={styles.recentHeader}>
            <Ionicons name="time" size={18} color="#8E8E93" />
            <Text style={styles.recentTitle}>Recent Activity</Text>
          </View>
          {stats.lastItem ? (
            <Text style={styles.recentText}>
              Last added: {stats.lastItem.name} —{" "}
              {getTime(stats.lastItem.created_at)}
            </Text>
          ) : (
            <Text style={styles.recentEmpty}>No items yet</Text>
          )}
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
    backgroundColor: "#000000",
  },
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    padding: 20,
    paddingTop: 60,
  },
  securityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  securityText: {
    fontSize: 15,
    color: "#FFFFFF",
  },
  overviewRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  overviewStat: {
    flex: 1,
    alignItems: "center",
  },
  overviewValue: {
    fontSize: 28,
    fontWeight: "700",
    color: "#FFFFFF",
    marginBottom: 4,
  },
  overviewLabel: {
    fontSize: 13,
    color: "#8E8E93",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  overviewDivider: {
    width: 1,
    height: 40,
    backgroundColor: "#2C2C2E",
  },
  typeRow: {
    flexDirection: "row",
    justifyContent: "space-around",
  },
  typeStat: {
    alignItems: "center",
    gap: 6,
  },
  typeCount: {
    fontSize: 20,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  typeLabel: {
    fontSize: 12,
    color: "#8E8E93",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  recentHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  recentTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  recentText: {
    fontSize: 14,
    color: "#8E8E93",
    lineHeight: 20,
  },
  recentEmpty: {
    fontSize: 14,
    color: "#666",
    fontStyle: "italic",
  },
  debugCard: {
    marginTop: 20,
    backgroundColor: "#1C1C1E",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#FF9500",
  },
  debugHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  debugTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FF9500",
  },
  refreshButton: {
    backgroundColor: "#FF9500",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  refreshText: {
    color: "#000",
    fontSize: 13,
    fontWeight: "600",
  },
  debugSectionTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "#8E8E93",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  debugRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  debugKey: {
    fontSize: 13,
    color: "#AAAAAA",
    fontFamily: "Courier",
  },
  debugValue: {
    fontSize: 13,
    color: "#FFFFFF",
    fontFamily: "Courier",
  },
  debugNull: {
    fontSize: 13,
    color: "#666",
    fontStyle: "italic",
  },
});
