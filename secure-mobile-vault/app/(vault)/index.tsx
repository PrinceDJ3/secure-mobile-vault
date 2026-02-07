import { CustomTabBar } from "@/components/CustomTabBar";
import { EmptyState } from "@/components/EmptyState";
import { ScreenHeader } from "@/components/ScreenHeader";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import React, { useState } from "react";
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

type AddOption = {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  description: string;
};

const addOptions: AddOption[] = [
  {
    id: "folder",
    icon: "folder-open",
    label: "Folder",
    description: "Create a new folder to organise items",
  },
  {
    id: "photos",
    icon: "images",
    label: "Photos",
    description: "Add photos from your gallery",
  },
  {
    id: "videos",
    icon: "videocam",
    label: "Videos",
    description: "Add videos from your gallery",
  },
  {
    id: "files",
    icon: "document",
    label: "Files",
    description: "Add documents and other files",
  },
];

export default function VaultScreen() {
  const [showAddModal, setShowAddModal] = useState(false);
  const [isPicking, setIsPicking] = useState(false);

  const pickPhotos = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (status !== "granted") {
        Alert.alert(
          "Permission Required",
          "Please allow access to your photo library to add photos."
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        quality: 1,
      });

      if (!result.canceled && result.assets.length > 0) {
        // TODO: Connect to vault logic
        console.log("Selected photos:", result.assets);
        Alert.alert(
          "Photos Selected",
          `${result.assets.length} photo(s) selected. Vault upload coming soon!`
        );
      }
    } catch (error) {
      console.error("Error picking photos:", error);
      Alert.alert("Error", "Failed to open photo picker. Please try again.");
    }
  };

  const pickVideos = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (status !== "granted") {
        Alert.alert(
          "Permission Required",
          "Please allow access to your photo library to add videos."
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['videos'],
        allowsMultipleSelection: true,
        quality: 1,
      });

      if (!result.canceled && result.assets.length > 0) {
        // TODO: Connect to vault logic
        console.log("Selected videos:", result.assets);
        Alert.alert(
          "Videos Selected",
          `${result.assets.length} video(s) selected. Vault upload coming soon!`
        );
      }
    } catch (error) {
      console.error("Error picking videos:", error);
      Alert.alert("Error", "Failed to open video picker. Please try again.");
    }
  };

  const pickFiles = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        multiple: true,
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets.length > 0) {
        // TODO: Connect to vault logic
        console.log("Selected files:", result.assets);
        Alert.alert(
          "Files Selected",
          `${result.assets.length} file(s) selected. Vault upload coming soon!`
        );
      }
    } catch (error) {
      console.error("Error picking files:", error);
      Alert.alert("Error", "Failed to open file picker. Please try again.");
    }
  };

  const handleOptionPress = async (optionId: string) => {
    if (optionId === "folder") {  
      setShowAddModal(false);
      return;
    }
    if (isPicking) return; // Prevent multiple simultaneous picks

    setIsPicking(true);

    try {
      switch (optionId) {
        case "photos":
          await pickPhotos();
          break;
        case "videos":
          await pickVideos();
          break;
        case "files":
          await pickFiles();
          break;
      }
    } finally {
      setIsPicking(false);
      setShowAddModal(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.contentContainer}
      >
        <ScreenHeader title="Vault" subtitle="Your secure storage" />

        <EmptyState
          icon="lock-closed"
          title="Your Vault is Empty"
          description="This is where your secure items will be stored"
        />
      </ScrollView>

      <TouchableOpacity
        style={styles.fab}
        onPress={() => setShowAddModal(true)}
        activeOpacity={0.8}
      >
        <Ionicons name="add" size={28} color="#fff" />
      </TouchableOpacity>

      <Modal
        visible={showAddModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAddModal(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setShowAddModal(false)}
        >
          <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add to Vault</Text>
              <TouchableOpacity onPress={() => setShowAddModal(false)}>
                <Ionicons name="close" size={24} color="#888" />
              </TouchableOpacity>
            </View>

            {addOptions.map((option) => (
              <TouchableOpacity
                key={option.id}
                style={styles.optionRow}
                onPress={() => handleOptionPress(option.id)}
                activeOpacity={0.7}
              >
                <View style={styles.optionIconContainer}>
                  <Ionicons name={option.icon} size={24} color="#007AFF" />
                </View>
                <View style={styles.optionTextContainer}>
                  <Text style={styles.optionLabel}>{option.label}</Text>
                  <Text style={styles.optionDescription}>
                    {option.description}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#444" />
              </TouchableOpacity>
            ))}
          </Pressable>
        </Pressable>
      </Modal>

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
  fab: {
    position: "absolute",
    right: 20,
    bottom: 100,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#007AFF",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#007AFF",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#1C1C1E",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 40,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#2C2C2E",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#fff",
  },
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    paddingHorizontal: 20,
  },
  optionIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "rgba(0, 122, 255, 0.15)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },
  optionTextContainer: {
    flex: 1,
  },
  optionLabel: {
    fontSize: 16,
    fontWeight: "500",
    color: "#fff",
    marginBottom: 2,
  },
  optionDescription: {
    fontSize: 13,
    color: "#888",
  },
});
