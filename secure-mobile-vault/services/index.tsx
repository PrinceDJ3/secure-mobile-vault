// Database
export {
  closeDatabase,
  getDatabase,
  type Folder,
  type VaultItem,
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
  getFolderById,
  getRootFolders,
  getVaultItemById,
  getVaultItemsByFolder,
  getVaultItemsByType,
  moveToFolder,
  permanentlyDeleteVaultItem,
  renameVaultItem,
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

// Vault Reset
export { deleteAllVaultData } from "./vaultReset";
