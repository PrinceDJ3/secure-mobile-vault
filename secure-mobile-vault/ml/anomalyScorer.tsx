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
