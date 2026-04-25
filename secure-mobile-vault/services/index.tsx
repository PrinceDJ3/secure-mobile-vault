// Database
export { type Folder, type VaultItem } from "./database";

// File Storage
export {
  cleanupTempFiles,
  exportDecryptedFile,
  importAndEncryptFile,
  initialiseVaultStorage,
} from "./fileStorage";

// Vault Repository
export {
  createFolder,
  createVaultItem,
  deleteFolder,
  generateId,
  getChildFolders,
  getRootFolders,
  getVaultItemsByFolder,
  permanentlyDeleteVaultItem,
  renameVaultItem,
  updateFolder,
} from "./vaultRepository";

// Settings
export {
  getAutoLockTimeout,
  setAutoLockTimeout,
  TIMEOUT_OPTIONS,
} from "./settingsRepo";

// Vault Reset
export { deleteAllVaultData } from "./vaultReset";
