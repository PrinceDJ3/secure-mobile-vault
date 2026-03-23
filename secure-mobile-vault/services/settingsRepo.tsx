import * as SecureStore from "expo-secure-store";

const AUTO_LOCK_KEY = "AUTO_LOCK_TIMEOUT_MS";

export const TIMEOUT_OPTIONS = [
  { label: "Off", value: 0 },
  { label: "1 minute", value: 60_000 },
  { label: "5 minutes", value: 300_000 },
  { label: "15 minutes", value: 900_000 },
  { label: "30 minutes", value: 1_800_000 },
  { label: "1 hour", value: 3_600_000 },
] as const;

export async function getAutoLockTimeout(): Promise<number> {
  const val = await SecureStore.getItemAsync(AUTO_LOCK_KEY);
  return val !== null ? parseInt(val, 10) : 0;
}

export async function setAutoLockTimeout(ms: number): Promise<void> {
  await SecureStore.setItemAsync(AUTO_LOCK_KEY, ms.toString());
}
