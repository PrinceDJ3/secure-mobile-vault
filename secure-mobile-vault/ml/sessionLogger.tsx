//Behavioural data collection for Isolation Forest anomaly detection.

import * as SecureStore from "expo-secure-store";

const Keys = {
  UNLOCK_START: "ml_unlock_start",
  LAST_ACCESS: "ml_last_access",
  SESSION_START: "ml_session_start",
  PREV_SESSION_START: "ml_prev_session_start",
  HOUR_SIN: "ml_hour_sin",
  HOUR_COS: "ml_hour_cos",
  DAY_OF_WEEK: "ml_day_of_week",
  TIME_SINCE_LAST: "ml_time_since_last_access",
  UNLOCK_DURATION: "ml_unlock_duration",
  LAST_FEATURE_VECTOR: "ml_last_feature_vector",
} as const;

// Called when the auth prompt is displayed to the user.
export async function recordUnlockStart(): Promise<void> {
  await SecureStore.setItemAsync(Keys.UNLOCK_START, Date.now().toString());
}

// Called after successful auth. Computes time-based features and starts session timer.
export async function recordUnlockSuccess(): Promise<void> {
  const now = Date.now();
  const nowDate = new Date(now);

  const unlockStartRaw = await SecureStore.getItemAsync(Keys.UNLOCK_START);
  const unlockStart = unlockStartRaw ? parseInt(unlockStartRaw, 10) : now;
  const unlockDuration = (now - unlockStart) / 1000;

  const [lastAccessRaw, prevSessionRaw] = await Promise.all([
    SecureStore.getItemAsync(Keys.LAST_ACCESS),
    SecureStore.getItemAsync(Keys.SESSION_START),
  ]);
  const timeSinceLastAccess = lastAccessRaw
    ? (now - parseInt(lastAccessRaw, 10)) / (1000 * 60 * 60)
    : 0;

  // Cyclic encoding so 23:59 and 00:01 are close in feature space
  const hour = nowDate.getHours() + nowDate.getMinutes() / 60;
  const hourSin = Math.sin((2 * Math.PI * hour) / 24);
  const hourCos = Math.cos((2 * Math.PI * hour) / 24);
  const dayOfWeek = (nowDate.getDay() + 6) % 7; // Sunday=0 → Monday=0 based

  const writes: Promise<void>[] = [
    SecureStore.setItemAsync(Keys.UNLOCK_DURATION, unlockDuration.toString()),
    SecureStore.setItemAsync(
      Keys.TIME_SINCE_LAST,
      timeSinceLastAccess.toString(),
    ),
    SecureStore.setItemAsync(Keys.HOUR_SIN, hourSin.toString()),
    SecureStore.setItemAsync(Keys.HOUR_COS, hourCos.toString()),
    SecureStore.setItemAsync(Keys.DAY_OF_WEEK, dayOfWeek.toString()),
    SecureStore.setItemAsync(Keys.LAST_ACCESS, now.toString()),
    SecureStore.setItemAsync(Keys.SESSION_START, now.toString()),
  ];
  if (prevSessionRaw) {
    writes.push(
      SecureStore.setItemAsync(Keys.PREV_SESSION_START, prevSessionRaw),
    );
  }
  await Promise.all(writes);
}

// Called when app goes to background. Assembles and persists the final feature vector.
export async function recordSessionEnd(): Promise<void> {
  const now = Date.now();

  const [
    sessionStartRaw,
    hourSinRaw,
    hourCosRaw,
    dayOfWeekRaw,
    timeSinceLastRaw,
    unlockDurationRaw,
  ] = await Promise.all([
    SecureStore.getItemAsync(Keys.SESSION_START),
    SecureStore.getItemAsync(Keys.HOUR_SIN),
    SecureStore.getItemAsync(Keys.HOUR_COS),
    SecureStore.getItemAsync(Keys.DAY_OF_WEEK),
    SecureStore.getItemAsync(Keys.TIME_SINCE_LAST),
    SecureStore.getItemAsync(Keys.UNLOCK_DURATION),
  ]);

  // No session was started (e.g. app backgrounded before auth)
  if (!sessionStartRaw) return;

  const MAX_SESSION_DURATION = 600; // 10 minutes — prevents corrupted sessions from skewing scores
  const rawDuration = (now - parseInt(sessionStartRaw, 10)) / 1000;
  const sessionDuration = Math.min(rawDuration, MAX_SESSION_DURATION);

  const vector: number[] = [
    parseFloat(hourSinRaw ?? "0"),
    parseFloat(hourCosRaw ?? "0"),
    parseInt(dayOfWeekRaw ?? "0", 10),
    parseFloat(timeSinceLastRaw ?? "0"),
    parseFloat(unlockDurationRaw ?? "0"),
    sessionDuration,
  ];

  await SecureStore.setItemAsync(
    Keys.LAST_FEATURE_VECTOR,
    JSON.stringify(vector),
  );

  if (__DEV__) {
    console.log("[ML] Feature vector:", vector);
  }
}

export async function clearAllSessionData(): Promise<void> {
  await Promise.all(
    Object.values(Keys).map((key) => SecureStore.deleteItemAsync(key)),
  );
}

/** Returns the last completed feature vector, or null if none exists yet. */
export async function getLastFeatureVector(): Promise<number[] | null> {
  const raw = await SecureStore.getItemAsync(Keys.LAST_FEATURE_VECTOR);
  if (!raw) return null;
  return JSON.parse(raw) as number[];
}

/**
 * DEV-only: injects a pre-crafted feature vector that produces the desired
 * risk level when scored. Vector order:
 * [hour_sin, hour_cos, day_of_week, time_since_last_access, unlock_duration, session_duration]
 */
export async function injectTestVector(
  risk: "LOW" | "MEDIUM" | "HIGH",
): Promise<void> {
  if (!__DEV__) return;

  const vectors: Record<string, number[]> = {
    LOW: [-0.147, -0.431, 3, 12, 3, 125],
    MEDIUM: [-0.147, -0.431, 3, 50, 3, 125],
    HIGH: [-0.147, -0.431, 3, 100, 15, 125],
  };

  await SecureStore.setItemAsync(
    Keys.LAST_FEATURE_VECTOR,
    JSON.stringify(vectors[risk]),
  );
  console.log(`[ML][TEST] Injected ${risk} test vector`);
}
