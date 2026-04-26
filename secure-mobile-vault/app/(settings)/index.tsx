import { CustomTabBar } from "@/components/CustomTabBar";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useAuth } from "@/context/AuthContext";
import { useInactivity } from "@/context/InactivityContext";
import { useRiskLevel } from "@/context/RiskContext";
import { useVault } from "@/context/VaultContext";
import { deleteAllVaultData, getAutoLockTimeout, setAutoLockTimeout, TIMEOUT_OPTIONS } from "@/services";
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { Alert, LayoutAnimation, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, UIManager, View } from "react-native";



export default function SettingsScreen() {
  const { onSignOut } = useAuth();
  // Lets us push the new timeout into the running inactivity timer.
  const { reloadTimeout } = useInactivity();
  // Read-only risk level — used to block the destructive Delete action.
  const { riskLevel } = useRiskLevel();
  // Cleared on full vault wipe so the next session has to derive a new key.
  const { setEncryptionKey } = useVault();
  // Starts at 0 ("Off") and is replaced once the persisted value loads.
  const [selectedTimeout, setSelectedTimeout] = useState<number>(0);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    getAutoLockTimeout().then(setSelectedTimeout);
  }, []);

  // configureNext animates the next layout pass — used so the options list
  // expands/collapses smoothly instead of snapping.
  const toggleExpanded = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded((prev) => !prev);
  };

  const handleTimeoutChange = async (ms: number) => {
    setSelectedTimeout(ms);
    await setAutoLockTimeout(ms);
    await reloadTimeout();
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded(false);
  };

  const handleSignOut = async () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign Out', style: 'destructive', onPress: onSignOut },
      ]);
  };

  // Destructive wipe. Gated on risk level (blocked at MEDIUM/HIGH so an
  // attacker who reached settings during an anomalous session can't nuke
  // the vault) and behind a double confirmation.
  const handleDeleteVault = () => {
    if (riskLevel === 'HIGH') {
      Alert.alert(
        'Action Blocked',
        'Vault deletion is not available during a high-risk session. Please try again later.',
      );
      return;
    }

    if (riskLevel === 'MEDIUM') {
      Alert.alert(
        'Medium Risk Detected',
        'Your current session has a medium risk score. Vault deletion is not available until the risk level returns to normal.',
      );
      return;
    }

    Alert.alert(
      'Delete Vault Content & Settings',
      'This will permanently delete all files, folders, encryption keys, and settings. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Everything',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Are you sure?',
              'All vault data will be permanently erased and the app will restart fresh.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: async () => {
                    try {
                      // Order matters: wipe disk → drop the in-memory key →
                      // sign out. Anything else risks leaving a key around
                      // pointing at data that's already gone.
                      await deleteAllVaultData();
                      setEncryptionKey(null);
                      onSignOut();
                    } catch (error) {
                      console.error('Failed to delete vault data:', error);
                      Alert.alert('Error', 'Failed to delete vault data. Please try again.');
                    }
                  },
                },
              ],
            );
          },
        },
      ],
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.contentContainer}>
        <ScreenHeader 
          title="Settings" 
          subtitle="Manage your account and preferences" 
        />

        <TouchableOpacity
          style={styles.autoLockRow}
          onPress={toggleExpanded}
          activeOpacity={0.7}
        >
          <View style={styles.autoLockLeft}>
            <Ionicons name="lock-closed-outline" size={20} color="#FFFFFF" />
            <View>
              <Text style={styles.autoLockTitle}>Auto-Lock</Text>
              <Text style={styles.autoLockValue}>
                {TIMEOUT_OPTIONS.find((o) => o.value === selectedTimeout)?.label ?? "Off"}
              </Text>
            </View>
          </View>
          <Ionicons
            name={expanded ? "chevron-up" : "chevron-down"}
            size={20}
            color="#8E8E93"
          />
        </TouchableOpacity>

        {expanded && (
          <View style={styles.optionsContainer}>
            {TIMEOUT_OPTIONS.map((option) => (
              <TouchableOpacity
                key={option.value}
                style={[
                  styles.optionButton,
                  selectedTimeout === option.value && styles.optionButtonSelected,
                ]}
                onPress={() => handleTimeoutChange(option.value)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.optionText,
                    selectedTimeout === option.value && styles.optionTextSelected,
                  ]}
                >
                  {option.label}
                </Text>
                {selectedTimeout === option.value && (
                  <Ionicons name="checkmark-circle" size={20} color="#0A84FF" />
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}

        <TouchableOpacity
          style={[
            styles.deleteVaultButton,
            riskLevel !== 'LOW' && styles.deleteVaultButtonDisabled,
          ]}
          onPress={handleDeleteVault}
          activeOpacity={0.8}
        >
          <Ionicons
            name="trash-outline"
            size={20}
            color={riskLevel !== 'LOW' ? '#8E8E93' : '#FFFFFF'}
          />
          <Text
            style={[
              styles.deleteVaultButtonText,
              riskLevel !== 'LOW' && styles.deleteVaultButtonTextDisabled,
            ]}
          >
            Delete Vault Content & Settings
          </Text>
        </TouchableOpacity>
        {riskLevel !== 'LOW' && (
          <View style={[
            styles.riskBanner,
            riskLevel === 'HIGH' ? styles.riskBannerHigh : styles.riskBannerMedium,
          ]}>
            <Ionicons
              name="warning-outline"
              size={16}
              color={riskLevel === 'HIGH' ? '#FF453A' : '#FFD60A'}
            />
            <Text style={[
              styles.riskBannerText,
              riskLevel === 'HIGH' ? styles.riskBannerTextHigh : styles.riskBannerTextMedium,
            ]}>
              {riskLevel === 'HIGH'
                ? 'Blocked — high-risk session detected'
                : 'Unavailable — elevated risk session'}
            </Text>
          </View>
        )}

        <TouchableOpacity
          style={styles.signOutButton}
          onPress={handleSignOut}
          activeOpacity={0.8}
        >
          <Ionicons name="log-out-outline" size={20} color="#FFFFFF" />
          <Text style={styles.signOutButtonText}>Sign Out</Text>
        </TouchableOpacity>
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
    paddingBottom: 40,
  },
  autoLockRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#1C1C1E",
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginTop: 24,
  },
  autoLockLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  autoLockTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  autoLockValue: {
    fontSize: 13,
    color: "#8E8E93",
    marginTop: 2,
  },
  optionsContainer: {
    backgroundColor: "#1C1C1E",
    borderRadius: 12,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    marginTop: -1,
    overflow: "hidden",
  },
  optionButton: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#2C2C2E",
  },
  optionButtonSelected: {
    backgroundColor: "#0A84FF15",
  },
  optionText: {
    fontSize: 16,
    color: "#FFFFFF",
  },
  optionTextSelected: {
    color: "#0A84FF",
    fontWeight: "600",
  },
  signOutButton: {
    backgroundColor: '#FF453A',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 32,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  signOutButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  deleteVaultButton: {
    backgroundColor: '#1C1C1E',
    borderWidth: 1,
    borderColor: '#FF453A',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  deleteVaultButtonText: {
    color: '#FF453A',
    fontSize: 16,
    fontWeight: '600',
  },
  deleteVaultButtonDisabled: {
    borderColor: '#3A3A3C',
    opacity: 0.6,
  },
  deleteVaultButtonTextDisabled: {
    color: "#8E8E93",
  },
  riskBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    marginTop: 10,
  },
  riskBannerMedium: {
    backgroundColor: '#FFD60A15',
  },
  riskBannerHigh: {
    backgroundColor: '#FF453A15',
  },
  riskBannerText: {
    fontSize: 13,
    fontWeight: '500',
  },
  riskBannerTextMedium: {
    color: '#FFD60A',
  },
  riskBannerTextHigh: {
    color: '#FF453A',
  },
});
