import { CustomTabBar } from "@/components/CustomTabBar";
import { EmptyState } from "@/components/EmptyState";
import { ScreenHeader } from "@/components/ScreenHeader";
import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";

export default function VaultScreen() {
  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.contentContainer}>
        <ScreenHeader 
          title="Vault" 
          subtitle="Your secure storage" 
        />

        <EmptyState
          icon="lock-closed"
          title="Your Vault is Empty"
          description="This is where your secure items will be stored"
        />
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
});
