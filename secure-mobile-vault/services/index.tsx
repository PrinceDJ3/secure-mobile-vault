// Database
export {
  closeDatabase,
  getDatabase,
  type EncryptionMetadata,
  type Folder,
  type Setting,
  type Tag,
  type VaultItem,
  type VaultItemTag,
} from "./database";

// Encryption
export {
  decrypt,
  decryptString,
  encrypt,
  encryptString,
  packEncryptedData,
  unpackEncryptedData,
  type EncryptedData,
} from "./encryption";

// File Storage
export {
  deleteEncryptedFile,
  deleteVaultItemFiles,
  exportDecryptedFile,
  getEncryptedFilePath,
  getThumbnailPath,
  cleanupTempFiles,
  importAndEncryptFile,
  initialiseVaultStorage,
  readEncryptedFile,  
  readThumbnail,
  saveEncryptedFile,
  saveThumbnail,
} from "./fileStorage";

// Vault Repository
export {
  // Folders
  createFolder,
  // Vault Items
  createVaultItem,
  deleteFolder,
  generateId,
  getActiveVaultItems,
  getAllFolders,
  getChildFolders,
  getFavoriteVaultItems,
  getFolderById,
  getRootFolders,
  getVaultItemById,
  getVaultItemsByFolder,
  getVaultItemsByType,
  moveToFolder,
  permanentlyDeleteVaultItem,
  renameVaultItem,
  toggleFavorite,
  updateFolder,
  type CreateFolderInput,
  type CreateVaultItemInput,
} from "./vaultRepository";

// Settings
export {
  getAutoLockTimeout,
  setAutoLockTimeout,
  TIMEOUT_OPTIONS,
} from "./settingsRepo";
