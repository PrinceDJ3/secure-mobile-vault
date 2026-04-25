import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.ensemble import IsolationForest
from sklearn.metrics import roc_auc_score,classification_report,confusion_matrix
import json 

np.random.seed(42)

N_NORMAL   = 1000
N_ANOMALY  = 200        
CONTAMINATION = 0.05

def generate_normal(n):

    day_of_week = np.random.randint(0,7,n).astype(float) 
    cluster = np.random.choice([0, 1, 2], size=n, p=[0.3, 0.4, 0.3])
    hour = np.where(cluster == 0, np.random.normal(9.0, 1.0, n),
           np.where(cluster == 1, np.random.normal(13.5, 1.5, n),
                                   np.random.normal(20.0, 1.5, n)))
    hour = hour.clip(6, 23)

    cluster_t = np.random.choice([0, 1], size=n, p=[0.4, 0.6])
    time_since_last_access = np.where(
        cluster_t == 0,
        np.random.exponential(1.5, n),              # same-session re-access
        np.random.normal(20, 6, n).clip(4, 72)      # next-day access
    )
    unlock_dur  = np.random.normal(3.0, 1.5, n).clip(0.5, 12)   # seconds
    session_dur = np.random.normal(120, 80, n).clip(5, 600)      # seconds

    hour_sin = np.sin(2 * np.pi * hour / 24)
    hour_cos = np.cos(2 * np.pi * hour / 24)
    return np.column_stack([hour_sin, hour_cos, day_of_week, time_since_last_access, unlock_dur, session_dur])

def generate_anomalies(n):
    scenarios = []

    # Scenario A: Late night access, very short session
    n_a = n // 3
    hour_a      = np.random.normal(3.0, 1.0, n_a).clip(0, 5)
    dow_a       = np.random.randint(0, 7, n_a).astype(float)
    time_a      = np.random.exponential(0.5, n_a)
    unlock_a    = np.random.normal(0.3, 0.1, n_a).clip(0.1, 0.8)
    session_a   = np.random.normal(8, 3, n_a).clip(2, 15)

    # Scenario B: Rapid repeated access, very short sessions
    n_b = n // 3
    hour_b      = np.random.normal(14.0, 2.0, n_b).clip(9, 18)
    dow_b       = np.random.randint(0, 7, n_b).astype(float)
    time_b      = np.random.exponential(0.2, n_b)              # rapid re-access
    unlock_b    = np.random.normal(1.5, 0.3, n_b).clip(0.5, 3)
    session_b   = np.random.normal(5, 1, n_b).clip(2, 10)     # very short

    # Scenario C: Unusual early hours, hesitant unlock, unusually long session
    n_c = n - n_a - n_b
    hour_c      = np.random.normal(4.5, 1.0, n_c).clip(0, 6)
    dow_c       = np.random.randint(0, 7, n_c).astype(float)
    time_c      = np.random.normal(200, 30, n_c).clip(100, 300)
    unlock_c    = np.random.normal(15, 3, n_c).clip(10, 25)       # hesitant / probing
    session_c   = np.random.normal(900, 100, n_c).clip(600, 1500) # left open / exfiltration

    for hour, dow, time_s, unlock, session in [
        (hour_a, dow_a, time_a, unlock_a, session_a),
        (hour_b, dow_b, time_b, unlock_b, session_b),
        (hour_c, dow_c, time_c, unlock_c, session_c),
    ]:
        hour_sin = np.sin(2 * np.pi * hour / 24)
        hour_cos = np.cos(2 * np.pi * hour / 24)
        scenarios.append(np.column_stack([
            hour_sin, hour_cos, dow, time_s,
            unlock, session
        ]))

    return np.vstack(scenarios)

FEATURE_NAMES = ["hour_sin", "hour_cos", "day_of_week", "time_since_last_access", "unlock_duration", "session_duration"]

X_normal = generate_normal(N_NORMAL)
X_anomaly = generate_anomalies(N_ANOMALY)

x_all = np.vstack([X_normal, X_anomaly])
y_true = np.array([1] * N_NORMAL + [-1] * N_ANOMALY)

df = pd.DataFrame(x_all, columns=FEATURE_NAMES)
print(df.describe().round(3))

#Train the model
model = IsolationForest(
    n_estimators=200,
    contamination = CONTAMINATION,
    max_samples = 'auto',
    random_state = 42,
    n_jobs = -1
)
model.fit(X_normal) #Train on normal data

y_pred = model.predict(x_all)
scores = model.decision_function(x_all)

print("\n── Model Evaluation ──────────────────────────────────────────")
print(classification_report(y_true, y_pred, target_names=['Anomaly', 'Normal']))
print("Confusion Matrix:")
# Treat "Anomaly" (-1) as the positive class since that's what we want to detect.
cm = confusion_matrix(y_true, y_pred, labels=[-1, 1])
tp, fn = cm[0, 0], cm[0, 1]
fp, tn = cm[1, 0], cm[1, 1]
print(cm)

precision = tp / (tp + fp) if (tp + fp) else 0.0
recall    = tp / (tp + fn) if (tp + fn) else 0.0
f1        = 2 * precision * recall / (precision + recall) if (precision + recall) else 0.0
accuracy  = (tp + tn) / cm.sum()

# Plot confusion matrix as a heatmap with TP/FP/FN/TN labels
labels = ["Anomaly", "Normal"]
cm_df = pd.DataFrame(cm, index=labels, columns=labels)

group_names  = np.array([["TP", "FN"], ["FP", "TN"]])
group_counts = np.array([[f"{v:d}" for v in row] for row in cm])
group_pct    = np.array([[f"{v / cm.sum():.1%}" for v in row] for row in cm])
annotations  = np.array([
    [f"{name}\n{count}\n{pct}"
     for name, count, pct in zip(name_row, count_row, pct_row)]
    for name_row, count_row, pct_row in zip(group_names, group_counts, group_pct)
])

plt.figure(figsize=(6, 5))
sns.heatmap(
    cm_df,
    annot=annotations,
    fmt="",
    cmap="Blues",
    cbar=True,
    linewidths=0.5,
    linecolor="white",
    square=True,
)
plt.title("Isolation Forest - Confusion Matrix")
plt.xlabel("Predicted Label")
plt.ylabel("True Label")
plt.tight_layout()
plt.savefig("ml/confusion_matrix.png", dpi=150)
plt.show()

# ROC-AUC (convert IF labels: -1→0, 1→1)
y_true_bin = (y_true == 1).astype(int)
y_score    = scores  # higher score = more normal
roc_auc    = roc_auc_score(y_true_bin, y_score)
print(f"\nROC-AUC Score: {roc_auc:.4f}")

threshold  = float(model.offset_)
means      = X_normal.mean(axis=0).tolist()
stds       = X_normal.std(axis=0).tolist()

export = {
    "threshold":        round(threshold, 6),
    "threshold_medium": round(threshold * 1.3, 6),
    "threshold_high":   round(threshold * 1.8, 6),
    "feature_names":    FEATURE_NAMES,
    "means":  [round(v, 6) for v in means],
    "stds":   [round(v, 6) for v in stds],
    "mins":   [round(v, 6) for v in X_normal.min(axis=0).tolist()],
    "maxs":   [round(v, 6) for v in X_normal.max(axis=0).tolist()],
    "contamination":    CONTAMINATION,
    "n_estimators":     200,
    "training_samples": N_NORMAL,
    "roc_auc":          round(roc_auc, 4)
}

with open("ml/model_thresholds.json", "w") as f:
    json.dump(export, f, indent=2)