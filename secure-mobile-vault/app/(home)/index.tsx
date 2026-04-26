import { AppCard } from "@/components/AppCard";
import { CustomTabBar } from "@/components/CustomTabBar";
import { ScreenHeader } from "@/components/ScreenHeader";
import { scoreSession, SessionScore } from "@/ml/anomalyScorer";
import { getLastFeatureVector } from "@/ml/sessionLogger";
import { VaultItem } from "@/services/database";
import { getActiveVaultItems } from "@/services/vaultRepository";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import * as SecureStore from "expo-secure-store";
import React, { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

const RISK_COLORS = {
  LOW: "#30D158",
  MEDIUM: "#FF9F0A",
  HIGH: "#FF453A",
} as const;

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const value = bytes / Math.pow(1024, i);
  return `${value % 1 === 0 ? value : value.toFixed(1)} ${units[i]}`;
}

// Relative timestamp ("Just now", "5m ago", "Yesterday", …) used for
// per-item activity. Falls back to a short date once it's older than a week.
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

// Absolute time-of-day formatter for the "Last session" line —
// "Today at 4:12 PM" / "Apr 25 at 4:12 PM".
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

// Aggregates counts/sizes for the dashboard cards.
// Assumes `items` is already ordered DESC.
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

export default function HomeScreen() {
  const [stats, setStats] = useState<VaultStats>({
    total: 0,
    photos: 0,
    videos: 0,
    files: 0,
    totalBytes: 0,
    lastItem: null,
  });
  const [lastAccess, setLastAccess] = useState<string | null>(null);
  const [lastScore, setLastScore] = useState<SessionScore | null>(null);

  // Re-runs every time the Home screen opens focus so the dashboard reflects
  // changes made elsewhere (new items, new session, updated risk score).
  useFocusEffect(
    useCallback(() => {
      // Guard against setting state after the screen loses focus mid-fetch.
      let cancelled = false;
      (async () => {
        // Three independent reads — fired in parallel and awaited together.
        const [items, accessRaw, featureVector] = await Promise.all([
          getActiveVaultItems(),
          SecureStore.getItemAsync("ml_prev_session_start"),
          getLastFeatureVector(),
        ]);
        if (cancelled) return;
        setStats(computeStats(items));
        setLastAccess(accessRaw);
        // Run the anomaly model on the previous session's features so the
        // user sees the risk verdict for the session they just finished.
        setLastScore(scoreSession(featureVector));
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
            <Ionicons
              name="shield-checkmark"
              size={20}
              color="#30D158"
            />
            <Text style={styles.securityText}>
              All {stats.total} {stats.total === 1 ? "item" : "items"} encrypted
            </Text>
          </View>
          {lastAccess && (
            <View style={styles.securityRow}>
              <Ionicons
                name="lock-closed"
                size={20}
                color={RISK_COLORS[lastScore?.risk ?? "LOW"]}
              />
              <Text style={styles.securityText}>
                Last session: {formatLastAccess(parseInt(lastAccess, 10))}
              </Text>
            </View>
          )}
          {lastScore && lastScore.risk !== "LOW" && (
            <View style={styles.securityRow}>
              <Ionicons
                name="warning"
                size={20}
                color={RISK_COLORS[lastScore.risk]}
              />
              <Text style={[styles.securityText, { color: RISK_COLORS[lastScore.risk] }]}>
                Last session was {lastScore.risk.toLowerCase()} risk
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
});
