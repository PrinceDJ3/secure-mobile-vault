import * as FileSystem from "expo-file-system/legacy";
import * as SecureStore from "expo-secure-store";
import * as SQLite from "expo-sqlite";
import { clearAllSessionData } from "@/ml/sessionLogger";
import { closeDatabase } from "./database";
import { cleanupTempFiles } from "./fileStorage";

const FS = FileSystem as any;

const VAULT_DIRECTORY = `${FS.documentDirectory}vault/`;

const SECURE_STORE_KEYS = [
  "USER_AUTHENTICATED",
  "VAULT_ENCRYPTION_KEY",
  "AUTO_LOCK_TIMEOUT_MS",
];

export async function deleteAllVaultData(): Promise<void> {
  await closeDatabase();
  await SQLite.deleteDatabaseAsync("secure_vault.db");

  const vaultInfo = await FS.getInfoAsync(VAULT_DIRECTORY);
  if (vaultInfo.exists) {
    await FS.deleteAsync(VAULT_DIRECTORY, { idempotent: true });
  }

  await cleanupTempFiles();

  await Promise.all(
    SECURE_STORE_KEYS.map((key) => SecureStore.deleteItemAsync(key)),
  );
  await clearAllSessionData();
}
