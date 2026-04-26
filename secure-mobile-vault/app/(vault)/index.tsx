import { CustomTabBar } from "@/components/CustomTabBar";
import { EmptyState } from "@/components/EmptyState";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useRiskLevel } from "@/context/RiskContext";
import { useVault } from "@/context/VaultContext";
// Services layer: all encryption, file I/O, and SQLite access lives behind
// these functions. Keeping them out of the component means the UI never
// handles raw keys, file paths, or SQL directly.
import {
cleanupTempFiles,
  createFolder,
  createVaultItem,
  deleteFolder,
  exportDecryptedFile,
  generateId,
  getChildFolders,
  getRootFolders,
  getVaultItemsByFolder,
  importAndEncryptFile,
  permanentlyDeleteVaultItem,
  renameVaultItem,
  updateFolder,
  type Folder,
  type VaultItem,
} from "@/services";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import * as LocalAuthentication from "expo-local-authentication";
import * as Sharing from "expo-sharing";
import { useVideoPlayer, VideoView } from "expo-video";
import React, { useCallback, useEffect, useState } from "react";
import {ActivityIndicator,Alert, Dimensions,KeyboardAvoidingView,Modal,Platform,Pressable,ScrollView,StyleSheet,TextInput,TouchableOpacity,View,Text} from "react-native";
import { WebView } from "react-native-webview";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

const colors = {
  background: "#000000",
  surface: "#1C1C1E",
  surfaceSecondary: "#2C2C2E",
  primary: "#007AFF",
  primaryMuted: "rgba(0, 122, 255, 0.15)",
  primaryDisabled: "#1A3A5C",
  textPrimary: "#FFFFFF",
  textSecondary: "#888",
  textDisabled: "#555",
  border: "#2C2C2E",
  overlay: "rgba(0, 0, 0, 0.7)",
  folderYellow: "#FFD60A",
  folderYellowMuted: "rgba(255, 214, 10, 0.12)",
  chevron: "#444",
};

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

function getFileExtension(filename: string): string {
  const parts = filename.split(".");
  return parts.length > 1 ? parts.pop()! : "";
}

function getFileType(mimeType: string): "photo" | "video" | "file" {
  if (mimeType.startsWith("image/")) return "photo";
  if (mimeType.startsWith("video/")) return "video";
  return "file";
}

export default function VaultScreen() {
  // In-memory AES key. Null means the user must unlock again.
  const { encryptionKey } = useVault();
  // Risk-level signals from the anomaly detector:
  //   needsFileReauth / fileReauthCompleted – gate file viewing behind biometrics
  //                                           at MEDIUM/HIGH risk.
  //   isExportDisabled                      – hides Share at HIGH risk to block
  //                                           data exfiltration.
  //   reauthInProgress / pickerActive       – refs read by AppSessionManager so
  //                                           biometric prompts and native
  //                                           pickers don't trigger a sign-out.
  const { needsFileReauth, fileReauthCompleted, completeFileReauth, isExportDisabled, reauthInProgress, pickerActive } = useRiskLevel();
  const [showAddModal, setShowAddModal] = useState(false);
  const [showCreateFolderModal, setShowCreateFolderModal] = useState(false);
  const [folderName, setFolderName] = useState("");
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  // Stops a double-tap from opening two pickers at once.
  const [isPicking, setIsPicking] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isDecrypting, setIsDecrypting] = useState(false);
  // `viewerUri` is a temp decrypted file — wiped on close.
  const [viewerItem, setViewerItem] = useState<VaultItem | null>(null);
  const [viewerUri, setViewerUri] = useState<string | null>(null);
  const [showRenameItemModal, setShowRenameItemModal] = useState(false);
  const [renameItemValue, setRenameItemValue] = useState("");
  const [renamingItem, setRenamingItem] = useState<VaultItem | null>(null);
  const [showRenameFolderModal, setShowRenameFolderModal] = useState(false);
  const [renameFolderValue, setRenameFolderValue] = useState("");
  const [renamingFolder, setRenamingFolder] = useState<Folder | null>(null);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [vaultItems, setVaultItems] = useState<VaultItem[]>([]);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  // Parent-folder breadcrumb. Kept in local state so the whole vault stays
  // on one screen and risk/auth gating only has to apply once.
  const [folderStack, setFolderStack] = useState<
    { id: string | null; name: string }[]
  >([]);

  // Root folders use a different query than children of a known folder.
  const loadFolders = useCallback(async () => {
    try {
      const result =
        currentFolderId === null
          ? await getRootFolders()
          : await getChildFolders(currentFolderId);
      setFolders(result);
    } catch (error) {
      console.error("Error loading folders:", error);
    }
  }, [currentFolderId]);

  const loadVaultItems = useCallback(async () => {
    try {
      const items = await getVaultItemsByFolder(currentFolderId);
      setVaultItems(items);
    } catch (error) {
      console.error("Error loading vault items:", error);
    }
  }, [currentFolderId]);

  // Folders and items live in different tables, so load them in parallel.
  const loadContent = useCallback(async () => {
    await Promise.all([loadFolders(), loadVaultItems()]);
  }, [loadFolders, loadVaultItems]);

  useEffect(() => {
    loadContent();
  }, [loadContent]);

  // Push the current location before descending so back can pop to it.
  const navigateIntoFolder = (folder: Folder) => {
    setFolderStack((prev) => [
      ...prev,
      { id: currentFolderId, name: currentFolderId ? "Back" : "Vault" },
    ]);
    setCurrentFolderId(folder.id);
  };

  const navigateBack = () => {
    const prev = folderStack[folderStack.length - 1];
    if (prev) {
      setFolderStack((stack) => stack.slice(0, -1));
      setCurrentFolderId(prev.id);
    }
  };

  // Encrypt → write file → insert DB row, in that order, so a row never
  // points at a missing file. On partial failure we keep what succeeded
  // instead of rolling back.
  const importAssets = async (
    assets: { uri: string; fileName?: string | null; mimeType?: string | null }[],
    defaultType: "photo" | "video" | "file"
  ) => {
    if (!encryptionKey) {
      Alert.alert("Error", "Encryption key not available. Please re-authenticate.");
      return;
    }

    setIsImporting(true);
    let successCount = 0;

    try {
      for (const asset of assets) {
        const id = generateId();
        const fileName = asset.fileName || `${defaultType}_${id}`;
        const mimeType = asset.mimeType || "application/octet-stream";
        const fileType = getFileType(mimeType);
        const extension = getFileExtension(fileName);

        const { filePath, fileSize } = await importAndEncryptFile(
          asset.uri,
          id,
          encryptionKey
        );

        await createVaultItem({
          name: fileName,
          file_type: fileType,
          mime_type: mimeType,
          file_size: fileSize,
          file_extension: extension,
          encrypted_path: filePath,
          folder_id: currentFolderId ?? undefined,
        });

        successCount++;
      }

      await loadContent();
      Alert.alert("Success", `${successCount} item(s) added to vault.`);
    } catch (error) {
      console.error("Error importing files:", error);
      // Partial failures don't abort the batch; report how many succeeded.
      Alert.alert(
        "Error",
        `Failed to import some files. ${successCount} of ${assets.length} succeeded.`
      );
      if (successCount > 0) {
        await loadContent();
      }
    } finally {
      setIsImporting(false);
    }
  };

  const handleCreateFolder = async () => {
    const trimmed = folderName.trim();
    if (!trimmed) {
      Alert.alert("Invalid Name", "Please enter a folder name.");
      return;
    }

    setIsCreatingFolder(true);
    try {
      await createFolder({
        name: trimmed,
        parent_id: currentFolderId ?? undefined,
      });
      setFolderName("");
      setShowCreateFolderModal(false);
      await loadContent();
    } catch (error) {
      console.error("Error creating folder:", error);
      Alert.alert("Error", "Failed to create folder. Please try again.");
    } finally {
      setIsCreatingFolder(false);
    }
  };

  // Picker flows (pickPhotos / pickVideos / pickFiles):
  // set pickerActive.current before launching the native UI so the app
  // doesn't sign out on the background event, and ALWAYS clear it again —
  // even on error — or future real backgrounds will be ignored too.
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

      // Pause inactivity timer while the native picker is open.
      pickerActive.current = true;
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        quality: 1,
      });
      pickerActive.current = false;

      if (!result.canceled && result.assets.length > 0) {
        setShowAddModal(false);
        await importAssets(result.assets, "photo");
      }
    } catch (error) {
      pickerActive.current = false;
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

      pickerActive.current = true;
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['videos'],
        allowsMultipleSelection: true,
        quality: 1,
      });
      pickerActive.current = false;

      if (!result.canceled && result.assets.length > 0) {
        setShowAddModal(false);
        await importAssets(result.assets, "video");
      }
    } catch (error) {
      pickerActive.current = false;
      console.error("Error picking videos:", error);
      Alert.alert("Error", "Failed to open video picker. Please try again.");
    }
  };

  const pickFiles = async () => {
    try {
      pickerActive.current = true;
      // copyToCacheDirectory makes the URI readable no matter what.
      const result = await DocumentPicker.getDocumentAsync({
        multiple: true,
        copyToCacheDirectory: true,
      });
      pickerActive.current = false;

      if (!result.canceled && result.assets.length > 0) {
        setShowAddModal(false);
        await importAssets(
          result.assets.map((a) => ({
            uri: a.uri,
            fileName: a.name,
            mimeType: a.mimeType,
          })),
          "file"
        );
      }
    } catch (error) {
      pickerActive.current = false;
      console.error("Error picking files:", error);
      Alert.alert("Error", "Failed to open file picker. Please try again.");
    }
  };

  // Decrypts to a temp file and shows it in the viewer.
  const openItem = async (item: VaultItem) => {
    setIsDecrypting(true);
    try {
      const tempUri = await exportDecryptedFile(item.encrypted_path, item.id, item.file_extension ?? "", encryptionKey!);

      setViewerItem(item);
      setViewerUri(tempUri);
    } catch (error) {
      console.error("Error viewing item:", error);
      Alert.alert("Error", "Failed to open this file. Please try again.");
    } finally {
      setIsDecrypting(false);
    }
  };

  // Tap-to-view. Needs the encryption key, plus a biometric reauth at
  // MEDIUM/HIGH risk (once per session).
  const handleItemPress = async (item: VaultItem) => {
    if (!encryptionKey) {
      Alert.alert("Error", "Encryption key not available. Please re-authenticate.");
      return;
    }

    if (needsFileReauth && !fileReauthCompleted) {
      // Keeps the session alive while the biometric prompt is on screen.
      reauthInProgress.current = true;
      try {
        const result = await LocalAuthentication.authenticateAsync({
          promptMessage: "Re-authenticate to view files",
          fallbackLabel: "Use passcode",
          disableDeviceFallback: false,
          cancelLabel: "Cancel",
        });

        if (!result.success) return;
        completeFileReauth();
      } finally {
        reauthInProgress.current = false;
      }
    }

    await openItem(item);
  };

  const closeViewer = async () => {
    setViewerItem(null);
    setViewerUri(null);
    // Wipe ALL decrypted copies from the temp directory, not just this item.
    // This protects against earlier viewer sessions that might have crashed
    // before cleanup, and keeps plaintext off disk between views.
    await cleanupTempFiles();
  };

  // Routes the "Add to Vault" rows. Folder swaps to the create-folder modal;
  // the picker rows are guarded by isPicking.
  const handleOptionPress = async (optionId: string) => {
    if (optionId === "folder") {
      setShowAddModal(false);
      setShowCreateFolderModal(true);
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

  // Long-press action sheet for folders.
  const handleFolderLongPress = (folder: Folder) => {
    Alert.alert(folder.name, "What would you like to do?", [
      {
        text: "Rename",
        onPress: () => {
          setRenamingFolder(folder);
          setRenameFolderValue(folder.name);
          setShowRenameFolderModal(true);
        },
      },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          Alert.alert(
            "Delete Folder",
            `Are you sure you want to delete "${folder.name}"? Items inside will be moved to the parent folder.`,
            [
              { text: "Cancel", style: "cancel" },
              {
                text: "Delete",
                style: "destructive",
                onPress: async () => {
                  try {
                    await deleteFolder(folder.id);
                    await loadContent();
                  } catch (error) {
                    console.error("Error deleting folder:", error);
                    Alert.alert("Error", "Failed to delete folder. Please try again.");
                  }
                },
              },
            ],
          );
        },
      },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  const handleRenameFolder = async () => {
    if (!renamingFolder || !renameFolderValue.trim()) return;

    try {
      await updateFolder(renamingFolder.id, { name: renameFolderValue.trim() });
      await loadContent();
      setShowRenameFolderModal(false);
      setRenamingFolder(null);
      setRenameFolderValue("");
    } catch (error) {
      console.error("Error renaming folder:", error);
      Alert.alert("Error", "Failed to rename folder. Please try again.");
    }
  };

  const handleItemLongPress = (item: VaultItem) => {
    Alert.alert(item.name, "What would you like to do?", [
      {
        text: "Rename",
        onPress: () => {
          setRenamingItem(item);
          setRenameItemValue(item.name);
          setShowRenameItemModal(true);
        },
      },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          Alert.alert(
            "Delete File",
            `Are you sure you want to permanently delete "${item.name}"? This cannot be undone.`,
            [
              { text: "Cancel", style: "cancel" },
              {
                text: "Delete",
                style: "destructive",
                onPress: async () => {
                  try {
                    await permanentlyDeleteVaultItem(item.id);
                    await loadContent();
                  } catch (error) {
                    console.error("Error deleting item:", error);
                    Alert.alert(
                      "Error",
                      "Failed to delete item. Please try again.",
                    );
                  }
                },
              },
            ],
          );
        },
      },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  const handleRenameItem = async () => {
    if (!renamingItem || !renameItemValue.trim()) return;

    try {
      await renameVaultItem(renamingItem.id, renameItemValue.trim());
      await loadContent();
      setShowRenameItemModal(false);
      setRenamingItem(null);
      setRenameItemValue("");
    } catch (error) {
      console.error("Error renaming item:", error);
      Alert.alert("Error", "Failed to rename item. Please try again.");
    }
  };

  const isInsideFolder = currentFolderId !== null;

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.contentContainer}
      >
        {isInsideFolder ? (
          <View style={styles.folderHeader}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={navigateBack}
              activeOpacity={0.7}
            >
              <Ionicons name="chevron-back" size={24} color={colors.primary} />
              <Text style={styles.backText}>Back</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScreenHeader title="Vault" subtitle="Your secure storage" />
        )}

        {/* Folder grid */}
        {folders.length > 0 && (
          <View style={styles.foldersSection}>
            <Text style={styles.sectionLabel}>Folders</Text>
            <View style={styles.folderGrid}>
              {folders.map((folder) => (
                <TouchableOpacity
                  key={folder.id}
                  style={styles.folderCard}
                  onPress={() => navigateIntoFolder(folder)}
                  onLongPress={() => handleFolderLongPress(folder)}
                  activeOpacity={0.7}
                >
                  <View style={styles.folderIconContainer}>
                    <Ionicons
                      name="folder"
                      size={32}
                      color={colors.folderYellow}
                    />
                  </View>
                  <Text style={styles.folderName} numberOfLines={1}>
                    {folder.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Vault items list */}
        {vaultItems.length > 0 && (
          <View style={styles.itemsSection}>
            <Text style={styles.sectionLabel}>Files</Text>
            {vaultItems.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.itemRow}
                onPress={() => handleItemPress(item)}
                onLongPress={() => handleItemLongPress(item)}
                activeOpacity={0.6}
              >
                <View style={styles.itemIconContainer}>
                  <Ionicons
                    name={
                      item.file_type === "photo"
                        ? "image"
                        : item.file_type === "video"
                        ? "videocam"
                        : "document"
                    }
                    size={24}
                    color={colors.primary}
                  />
                </View>
                <View style={styles.itemInfo}>
                  <Text style={styles.itemName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.itemMeta}>
                    {item.file_type.charAt(0).toUpperCase() + item.file_type.slice(1)}
                    {item.file_size ? ` · ${(item.file_size / (1024 * 1024)).toFixed(1)} MB`: ""}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            ))}
          </View>
        )}

        {folders.length === 0 && vaultItems.length === 0 && !isInsideFolder && (
          <EmptyState
            icon="lock-closed"
            title="Your Vault is Empty"
            description="This is where your secure items will be stored"
          />
        )}

        {folders.length === 0 && vaultItems.length === 0 && isInsideFolder && (
          <EmptyState
            icon="folder-open-outline"
            title="Folder is Empty"
            description="Add files or create subfolders here"
          />
        )}
      </ScrollView>

      <TouchableOpacity
        style={styles.fab}
        onPress={() => setShowAddModal(true)}
        activeOpacity={0.8}
      >
        <Ionicons name="add" size={28} color={colors.textPrimary} />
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
          {/* Prevents taps on content from dismissing the modal */}
          <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add to Vault</Text>
              <TouchableOpacity onPress={() => setShowAddModal(false)}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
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
                  <Ionicons name={option.icon} size={24} color={colors.primary} />
                </View>
                <View style={styles.optionTextContainer}>
                  <Text style={styles.optionLabel}>{option.label}</Text>
                  <Text style={styles.optionDescription}>
                    {option.description}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.chevron} />
              </TouchableOpacity>
            ))}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Create Folder Modal */}
      <Modal
        visible={showCreateFolderModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setShowCreateFolderModal(false);
          setFolderName("");
        }}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <Pressable
            style={styles.modalOverlay}
            onPress={() => {
              setShowCreateFolderModal(false);
              setFolderName("");
            }}
          >
            <Pressable
              style={styles.modalContent}
              onPress={(e) => e.stopPropagation()}
            >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>New Folder</Text>
              <TouchableOpacity
                onPress={() => {
                  setShowCreateFolderModal(false);
                  setFolderName("");
                }}
              >
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.createFolderBody}>
              <View style={styles.folderPreviewIcon}>
                <Ionicons name="folder" size={48} color={colors.folderYellow} />
              </View>

              <TextInput
                style={styles.folderNameInput}
                placeholder="Folder name"
                placeholderTextColor={colors.textSecondary}
                value={folderName}
                onChangeText={setFolderName}
                autoFocus
                maxLength={50}
                returnKeyType="done"
                onSubmitEditing={handleCreateFolder}
              />

              <View style={styles.createFolderActions}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() => {
                    setShowCreateFolderModal(false);
                    setFolderName("");
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.createButton,
                    !folderName.trim() && styles.createButtonDisabled,
                  ]}
                  onPress={handleCreateFolder}
                  activeOpacity={0.7}
                  disabled={!folderName.trim() || isCreatingFolder}
                >
                  <Text
                    style={[
                      styles.createButtonText,
                      !folderName.trim() && styles.createButtonTextDisabled,
                    ]}
                  >
                    {isCreatingFolder ? "Creating..." : "Create"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* Import loading overlay */}
      {isImporting && (
        <View style={styles.importOverlay}>
          <View style={styles.importCard}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.importText}>Encrypting and importing...</Text>
          </View>
        </View>
      )}

      {/* Decrypting overlay */}
      {isDecrypting && (
        <View style={styles.importOverlay}>
          <View style={styles.importCard}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.importText}>Decrypting file...</Text>
          </View>
        </View>
      )}

      {/* Rename Item Modal */}
      <Modal
        visible={showRenameItemModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowRenameItemModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.renameOverlay}
        >
          <Pressable
            style={styles.renameOverlay}
            onPress={() => setShowRenameItemModal(false)}
          >
            <Pressable style={styles.renameModalContent} onPress={(e) => e.stopPropagation()}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Rename Item</Text>
                <TouchableOpacity onPress={() => setShowRenameItemModal(false)}>
                  <Ionicons name="close" size={24} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
              <View style={styles.createFolderBody}>
                <TextInput
                  style={styles.folderNameInput}
                  value={renameItemValue}
                  onChangeText={setRenameItemValue}
                  placeholder="Enter new name"
                  placeholderTextColor={colors.textDisabled}
                  autoFocus
                  selectTextOnFocus
                />
                <View style={styles.createFolderActions}>
                  <TouchableOpacity
                    style={styles.cancelButton}
                    onPress={() => setShowRenameItemModal(false)}
                  >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.createButton,
                      !renameItemValue.trim() && styles.createButtonDisabled,
                    ]}
                    onPress={handleRenameItem}
                    disabled={!renameItemValue.trim()}
                  >
                    <Text
                      style={[
                        styles.createButtonText,
                        !renameItemValue.trim() && styles.createButtonTextDisabled,
                      ]}
                    >
                      Save
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* Rename Folder Modal */}
      <Modal
        visible={showRenameFolderModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowRenameFolderModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.renameOverlay}
        >
          <Pressable
            style={styles.renameOverlay}
            onPress={() => setShowRenameFolderModal(false)}
          >
            <Pressable style={styles.renameModalContent} onPress={(e) => e.stopPropagation()}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Rename Folder</Text>
                <TouchableOpacity onPress={() => setShowRenameFolderModal(false)}>
                  <Ionicons name="close" size={24} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
              <View style={styles.createFolderBody}>
                <TextInput
                  style={styles.folderNameInput}
                  value={renameFolderValue}
                  onChangeText={setRenameFolderValue}
                  placeholder="Enter new name"
                  placeholderTextColor={colors.textDisabled}
                  autoFocus
                  selectTextOnFocus
                />
                <View style={styles.createFolderActions}>
                  <TouchableOpacity
                    style={styles.cancelButton}
                    onPress={() => setShowRenameFolderModal(false)}
                  >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.createButton,
                      !renameFolderValue.trim() && styles.createButtonDisabled,
                    ]}
                    onPress={handleRenameFolder}
                    disabled={!renameFolderValue.trim()}
                  >
                    <Text
                      style={[
                        styles.createButtonText,
                        !renameFolderValue.trim() && styles.createButtonTextDisabled,
                      ]}
                    >
                      Save
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* One modal per file_type so each viewer (Image / VideoView / WebView)
          mounts and unmounts cleanly with its own native resources. */}

      {/* Photo Viewer Modal */}
      <Modal
        visible={viewerItem?.file_type === "photo" && viewerUri !== null}
        transparent={true}
        animationType="fade"
        onRequestClose={closeViewer}
      >
        <View style={styles.viewerContainer}>
          <View style={styles.viewerHeader}>
            <TouchableOpacity onPress={closeViewer} style={styles.viewerCloseButton}>
              <Ionicons name="close" size={28} color="#FFFFFF" />
            </TouchableOpacity>
            <Text style={styles.viewerTitle} numberOfLines={1}>
              {viewerItem?.name}
            </Text>
            {/* Disabled at HIGH risk to prevent data exfiltration */}
            <TouchableOpacity
              onPress={async () => {
                if (viewerUri && !isExportDisabled) {
                  const isAvailable = await Sharing.isAvailableAsync();
                  if (isAvailable) {
                    await Sharing.shareAsync(viewerUri, {
                      mimeType: viewerItem?.mime_type ?? undefined,
                      dialogTitle: viewerItem?.name,
                    });
                  }
                }
              }}
              style={styles.viewerShareButton}
              disabled={isExportDisabled}
            >
              <Ionicons name="share-outline" size={24} color={isExportDisabled ? "#555" : "#FFFFFF"} />
            </TouchableOpacity>
          </View>
          {isExportDisabled && (
            <Text style={styles.shareDisabledText}>Sharing disabled for this session</Text>
          )}

          {viewerUri && (
            <View style={styles.viewerContentContainer}>
              <Image
                source={{ uri: viewerUri }}
                style={styles.viewerImage}
                contentFit="contain"
              />
            </View>
          )}
        </View>
      </Modal>

      {/* Video Viewer Modal */}
      <Modal
        visible={viewerItem?.file_type === "video" && viewerUri !== null}
        transparent={true}
        animationType="fade"
        onRequestClose={closeViewer}
      >
        <View style={styles.viewerContainer}>
          <View style={styles.viewerHeader}>
            <TouchableOpacity onPress={closeViewer} style={styles.viewerCloseButton}>
              <Ionicons name="close" size={28} color="#FFFFFF" />
            </TouchableOpacity>
            <Text style={styles.viewerTitle} numberOfLines={1}>
              {viewerItem?.name}
            </Text>
            <TouchableOpacity
              onPress={async () => {
                if (viewerUri && !isExportDisabled) {
                  const isAvailable = await Sharing.isAvailableAsync();
                  if (isAvailable) {
                    await Sharing.shareAsync(viewerUri, {
                      mimeType: viewerItem?.mime_type ?? undefined,
                      dialogTitle: viewerItem?.name,
                    });
                  }
                }
              }}
              style={styles.viewerShareButton}
              disabled={isExportDisabled}
            >
              <Ionicons name="share-outline" size={24} color={isExportDisabled ? "#555" : "#FFFFFF"} />
            </TouchableOpacity>
          </View>
          {isExportDisabled && (
            <Text style={styles.shareDisabledText}>Sharing disabled for this session</Text>
          )}

          {viewerUri && (
            <View style={styles.viewerContentContainer}>
              <VideoPlayer uri={viewerUri} />
            </View>
          )}
        </View>
      </Modal>

      {/* Document Viewer Modal */}
      <Modal
        visible={viewerItem?.file_type === "file" && viewerUri !== null}
        transparent={true}
        animationType="fade"
        onRequestClose={closeViewer}
      >
        <View style={styles.viewerContainer}>
          <View style={styles.viewerHeader}>
            <TouchableOpacity onPress={closeViewer} style={styles.viewerCloseButton}>
              <Ionicons name="close" size={28} color="#FFFFFF" />
            </TouchableOpacity>
            <Text style={styles.viewerTitle} numberOfLines={1}>
              {viewerItem?.name}
            </Text>
            <TouchableOpacity
              onPress={async () => {
                if (viewerUri && !isExportDisabled) {
                  const isAvailable = await Sharing.isAvailableAsync();
                  if (isAvailable) {
                    await Sharing.shareAsync(viewerUri, {
                      mimeType: viewerItem?.mime_type ?? undefined,
                      dialogTitle: viewerItem?.name,
                    });
                  }
                }
              }}
              style={styles.viewerShareButton}
              disabled={isExportDisabled}
            >
              <Ionicons name="share-outline" size={24} color={isExportDisabled ? "#555" : "#FFFFFF"} />
            </TouchableOpacity>
          </View>
          {isExportDisabled && (
            <Text style={styles.shareDisabledText}>Sharing disabled for this session</Text>
          )}

          {viewerUri && (
            <View style={styles.viewerDocumentContainer}>
              <WebView
                source={{ uri: viewerUri }}
                style={styles.viewerDocument}
                originWhitelist={["*"]} // Required to allow loading local file:// URIs
                startInLoadingState
                renderLoading={() => (
                  <View style={styles.viewerDocumentLoading}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={styles.importText}>Loading document...</Text>
                  </View>
                )}
              />
            </View>
          )}
        </View>
      </Modal>

      <CustomTabBar />
    </View>
  );
}

function VideoPlayer({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.play();
  });

  return (
    <VideoView
      player={player}
      style={styles.viewerVideo}
      allowsPictureInPicture
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    padding: 20,
    paddingTop: 60,
    paddingBottom: 120,
  },
  fab: {
    position: "absolute",
    right: 20,
    bottom: 100,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 40,
  },
  renameOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: "center",
    alignItems: "center",
  },
  renameModalContent: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    width: SCREEN_WIDTH - 48,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.textPrimary,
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
    backgroundColor: colors.primaryMuted,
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
    color: colors.textPrimary,
    marginBottom: 2,
  },
  optionDescription: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  // Folder navigation header
  folderHeader: {
    marginBottom: 24,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  backText: {
    fontSize: 17,
    color: colors.primary,
    marginLeft: 4,
  },
  // Folders
  foldersSection: {
    marginBottom: 24,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#8E8E93",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 12,
    paddingLeft: 4,
  },
  folderGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  folderCard: {
    width: "47%",
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
  },
  folderIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: colors.folderYellowMuted,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  folderName: {
    fontSize: 14,
    fontWeight: "500",
    color: colors.textPrimary,
    textAlign: "center",
  },
  // Vault items
  itemsSection: {
    marginBottom: 24,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
  },
  itemIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.primaryMuted,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 15,
    fontWeight: "500",
    color: colors.textPrimary,
    marginBottom: 2,
  },
  itemMeta: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  // Import overlay
  importOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.overlay,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 100,
  },
  importCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 32,
    alignItems: "center",
    gap: 16,
  },
  importText: {
    fontSize: 16,
    color: colors.textPrimary,
    fontWeight: "500",
  },
  createFolderBody: {
    padding: 24,
    alignItems: "center",
  },
  folderPreviewIcon: {
    width: 80,
    height: 80,
    borderRadius: 20,
    backgroundColor: colors.folderYellowMuted,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  folderNameInput: {
    width: "100%",
    backgroundColor: colors.surfaceSecondary,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: colors.textPrimary,
    textAlign: "center",
    marginBottom: 24,
  },
  createFolderActions: {
    flexDirection: "row",
    gap: 12,
    width: "100%",
  },
  cancelButton: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    backgroundColor: colors.surfaceSecondary,
    alignItems: "center",
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.textPrimary,
  },
  createButton: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: "center",
  },
  createButtonDisabled: {
    backgroundColor: colors.primaryDisabled,
  },
  createButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.textPrimary,
  },
  createButtonTextDisabled: {
    color: colors.textDisabled,
  },
  viewerContainer: {
    flex: 1,
    backgroundColor: "#000000",
  },
  viewerHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: Platform.OS === "ios" ? 60 : 40,
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: "rgba(0,0,0,0.8)",
    zIndex: 10,
  },
  viewerCloseButton: {
    padding: 8,
  },
  viewerTitle: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
    marginHorizontal: 8,
  },
  viewerShareButton: {
    padding: 8,
  },
  shareDisabledText: {
    color: "#888",
    fontSize: 12,
    textAlign: "center",
    paddingVertical: 4,
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  viewerContentContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  viewerImage: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT * 0.8,
  },
  viewerVideo: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT * 0.7,
  },
  viewerDocumentContainer: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  viewerDocument: {
    flex: 1,
  },
  viewerDocumentLoading: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.background,
  },
});
