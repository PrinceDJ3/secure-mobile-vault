import { AppCard } from "@/components/AppCard";
import { CustomTabBar } from "@/components/CustomTabBar";
import { ScreenHeader } from "@/components/ScreenHeader";
import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

export default function HomeScreen() {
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
});