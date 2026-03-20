/**
 * MODEL parameters are loaded from model_thresholds.json, exported from a
 * The means/stds replicate the StandardScaler transform on the JS side.
 * The threshold is the learned decision boundary (model.offset_) from the IF.
 */

import modelThresholds from "./model_thresholds.json";

interface ModelParams {
  readonly threshold: number;
  readonly threshold_medium: number;
  readonly threshold_high: number;
  readonly feature_names: readonly string[];
  readonly means: readonly number[];
  readonly stds: readonly number[];
  readonly mins: readonly number[];
  readonly maxs: readonly number[];
  readonly contamination: number;
  readonly n_estimators: number;
  readonly training_samples: number;
  readonly roc_auc: number;
}

const MODEL: ModelParams = Object.freeze(modelThresholds);

type Risk = "LOW" | "MEDIUM" | "HIGH";

export interface SessionScore {
  score: number;
  distance: number;
  risk: Risk;
  anomaly: boolean;
  features: {
    hour_sin: number;
    hour_cos: number;
    day_of_week: number;
    time_since_last_access: number;
    unlock_duration: number;
    session_duration: number;
  };
}

interface SessionData {
  hour: number;
  day_of_week: number;
  time_since_last_access: number;
  unlock_duration: number;
  session_duration: number;
}

export function buildFeatureVector(sessionData: SessionData): number[] {
  const hourSin = Math.sin((2 * Math.PI * sessionData.hour) / 24);
  const hourCos = Math.cos((2 * Math.PI * sessionData.hour) / 24);

  return [
    hourSin,
    hourCos,
    sessionData.day_of_week,
    sessionData.time_since_last_access,
    sessionData.unlock_duration,
    sessionData.session_duration,
  ];
}

function normalise(features: number[]): number[] {
  return features.map(
    (value, i) => (value - MODEL.means[i]) / MODEL.stds[i],
  );
}

function computeDistance(normalised: number[]): number {
  return Math.sqrt(normalised.reduce((sum, v) => sum + v * v, 0));
}

function classifyRisk(score: number): Risk {
  if (score >= MODEL.threshold) return "LOW";
  if (score >= MODEL.threshold_high) return "MEDIUM";
  return "HIGH";
}

export function scoreSession(
  featureVector: number[] | null | undefined,
): SessionScore | null {
  if (!featureVector || !Array.isArray(featureVector) || featureVector.length !== 6) {
    return null;
  }

  const normalised = normalise(featureVector);
  const distance = computeDistance(normalised);
  const score = -(distance / 6);

  return {
    score,
    distance,
    risk: classifyRisk(score),
    anomaly: score < MODEL.threshold,
    features: {
      hour_sin: featureVector[0],
      hour_cos: featureVector[1],
      day_of_week: featureVector[2],
      time_since_last_access: featureVector[3],
      unlock_duration: featureVector[4],
      session_duration: featureVector[5],
    },
  };
}

export function explainScore(
  featureVector: number[] | null | undefined,
): string | null {
  const result = scoreSession(featureVector);
  if (!result) return null;

  const normalised = normalise(featureVector!);

  const lines = MODEL.feature_names.map((name, i) => {
    const raw = featureVector![i];
    const scaled = normalised[i];
    const direction = scaled >= 0 ? "↑ above normal" : "↓ below normal";
    const label = name.padEnd(24);
    return `${label}: ${raw.toFixed(1).padStart(7)} (scaled: ${scaled.toFixed(2).padStart(6)}) ${direction}`;
  });

  lines.push(
    `Score: ${result.score.toFixed(2)} | Risk: ${result.risk} | Anomaly: ${result.anomaly}`,
  );

  return lines.join("\n");
}
