# Secure Mobile Vault — Weekly Project Log

A week-by-week record of the goals for the Secure Mobile Vault project since January 2026. 

---

## Week 1: 19 – 25 January 2026

**Goal:** Lay the groundwork for the vault by setting up the core navigation and a persistence layer for vault metadata.

- Set up the new screens for the vault and the settings area, and refactor common UI into reusable components so future features have a clean base.
- Create the SQLite database schema that the vault will rely on for storing metadata.

---

## Week 2: 26 January – 1 February 2026

**Goal:** Build the cryptographic core of the vault and start wiring in the user-facing import flow.

- Add key verification and binary packing so encrypted blobs have a defined, verifiable on-disk format.
- Connect the vault screen to the OS picker (photos, video, documents).

---

## Week 3: 2 – 8 February 2026

**Goal:** Turn the cryptographic primitives into an end-to-end encrypted file storage service, introduce folders, and centralise key management via a React context.

- Build a file storage service with encryption support and item deletion.
- Add file import/export and tidy up temporary files left behind during those flows.
- Design the folder feature end-to-end: data layer (query/update/delete), UI (modal, navigation, deletion), and connect the createFolder service to the modal.
- Introduce a vault context for the encryption key, generate the key during auth, and wire the provider into the root layout. 

---

## Week 4: 9 – 15 February 2026

**Goal:** Close the loop between picking a file and seeing it persisted as an encrypted vault item.

- Connect the file picker to the encrypt-and-store backend so picked files are written through the cryptographic pipeline.
- Fetch and render the resulting encrypted vault items on the vault screen.

---

## Week 5: 16 – 22 February 2026

**Goal:** let users *open* what they store, add basic item management (rename, delete).

- Pull in new packages for in-app viewing of vault content.
- Decrypt and view vault items on tap, including full-screen photos, decrypted video playback, and an in-app document viewer for PDFs.
- Refactor `exportDecrypted` to take id and file extension separately for cleaner call-sites.
- Add long-press to delete vault items, and a rename option for both vault items and folders.

---

## Week 8: 9 – 15 March 2026

**Goal:** Begin the behavioural-monitoring strand of the project — start collecting the data needed for an anomaly detector.

- Create the dedicated `ml/` folder structure and stand up a session logger for ML features.
- Add session tracking so per-session behavioural data starts being captured.

---

## Week 9: 16 – 22 March 2026

**Goal:** Train an Isolation Forest on synthetic behavioural data, export usable thresholds, and ship the on-device scoring pipeline that the auth flow will consume.

- Generate synthetic normal and anomalous samples; train the Isolation Forest on them.
- Evaluate the trained IF and export the model thresholds for the app to use.
- Build the on-device anomaly scorer: feature-vector builder, scoring pipeline, and an `explainScore` helper for debugging.
- Wire the scorer into the auth flow, plus an `AuthContext`.
- Quick fix for auto-lock misbehaving when the app is in the background.

---

## Week 10: 23 – 29 March 2026

**Goal:** Translate anomaly scores into *adaptive security* — change the app's behaviour based on the risk level of the current session, with auto-lock as the first lever.

- Add a settings repository for the auto-lock feature, plus an inactivity provider to allow auto sign-out, and wire it into the root layout.
- Surface auto-lock duration in the settings UI via a picker.
- Introduce a `RiskContext` and `RiskLevelProvider`; set the risk level after the anomaly score is computed.
- Carry "reauth context" fields through the app so files can demand re-authentication when risk is elevated.
- Apply adaptive policies: shortened auto-lock during high risk, file re-auth at elevated risk, and disabled sharing/downloading on high-risk sessions.
- bug fixes shaking the new flows out: re-auth, picker on Android, NullPointerException accessing the DB on Android, and a session-ending issue during vault re-auth.

---

## Week 11: 30 March – 5 April 2026

**Goal:** Add a "factory reset"-style vault wipe

- Tidy up the schema by removing unused database columns/tables.
- Add a function to clear all ML session keys from SecureStore.
- Build `vaultReset` to wipe the database, files, and SecureStore in one go, and expose it via a "delete vault content" settings button.
- Block vault deletion during medium- and high-risk sessions, completing the adaptive-security policy for destructive actions.

---

## Week 12: 6 – 12 April 2026

**Goal:** Build the homescreen show what is in the vault and what the previous session looked like, with the UI reacting to session risk.

- Add helper functions for vault stats, then a stats panel that replaces the old auth card with security-status and storage cards.
- Show file type breakdown and recent activity on the dashboard.
- Remove the debug card and add explanatory comments.
- Show information about the previous session, with colour changes and a warning message that reflect the session's risk level.
- Bug fix for the add-options modal not dismissing.

---

## Week 14: 20 – 26 April 2026

**Goal:** Final-push cleanup before submission: tighten the ML session pipeline, and document the codebase.

- Generate the confusion-matrix graph for the dissertation.
- General tidy-up


---

## Summary of phases

| Phase | Weeks | Focus |
| --- | --- | --- |
| 1. Foundations | Weeks 1 – 2 | Screens, SQLite schema, encryption primitives, picker, CRUD |
| 2. Storage & folders | Weeks 3 – 5 | File-storage service, folders, in-app viewing, item management, key context |
| 3. Behavioural data | Weeks 8 – 9 | Session logger, synthetic data, Isolation Forest, on-device scorer |
| 4. Adaptive security | Weeks 10 – 11 | Risk context, auto-lock, file re-auth, gated deletion, vault reset |
| 5. Dashboard & polish | Week 12 | Vault stats, previous-session view, risk-aware UI |
| 6. Submission prep | Weeks 14 – 15 | Cleanup, comments, confusion matrix, final updates |