# Secure Mobile Vault

## Prerequisites

Before you begin, make sure you have the following installed:

### Required Software

1. **Node.js** (v18 or higher)
   - Download: https://nodejs.org/
   - Verify installation: `node --version`

2. **npm** (comes with Node.js)
   - Verify installation: `npm --version`

4. **Expo Go App** (on Mobile)
   - iOS: Download from App Store
   - Android: Download from Google Play Store

### Or

- **Android Studio** (for Android emulator)
- **Xcode** (for iOS simulator - Mac only)

---

## Installation & Setup

### Step 1: Get the Source Code

Clone the repository from GitLab:

```bash
git clone https://campus.cs.le.ac.uk/gitlab/ug_project/25-26/dojs1.git
cd dojs1
```

(If you already have the source as a zip / archive, just unzip it and `cd` into the resulting `dojs1` folder.)

### Step 2: Navigate to the App

The mobile app source lives inside the `secure-mobile-vault/` subfolder of the repository. All install and run commands must be executed from there:

```bash
cd secure-mobile-vault
```

### Step 3: Install Dependencies

```bash
npm install
```

This will install all packages declared in `package.json`, including React Native, Expo, expo-router, expo-sqlite, expo-secure-store, expo-local-authentication, crypto-js, and the test/lint toolchain (Jest, ESLint, TypeScript).

**Note:** This may take a few minutes depending on your internet connection.

---
## Running the Application

### Start the Development Server

```bash
npm start
```

You'll see a QR code and several options:

```
› Metro waiting on exp://192.168.1.X:8081
› Scan the QR code above with Expo Go (Android) or the Camera app (iOS)

› Press a │ open Android
› Press i │ open iOS simulator
› Press w │ open web

› Press ? │ show all commands
```

Make sure it says  Using **Expo Go** and not **development build**. If so press s to switch over.

### Option 1: Run on Physical Device

Ensure that the physical device is connected to the same WI-FI network as your computer

1. Open **Expo Go** app
2. Scan the QR code from the terminal
3. App will load on your device

### Option 2: Run on Emulator/Simulator

**Android Emulator:**
```bash
npm run android
```
(Requires Android Studio with an emulator set up)

**iOS Simulator (Mac only):**
```bash
npm run ios
```
(Requires Xcode installed)

---

## Running the Tests

From inside `secure-mobile-vault/`:

```bash
npm test
```

This runs the Jest test suite under `secure-mobile-vault/tests/`.

---

## Project Structure

The repository has two layers: top-level documentation, and the mobile app itself under `secure-mobile-vault/`.

### Top-level (`/`)

| Path | Description |
| --- | --- |
| `README.md` | This file — install/run instructions and project structure. |
| `PROJECTLOG.md` | High-level project log. |
| `secure-mobile-vault/` | The Expo / React Native mobile app source (everything below). |

### App root (`secure-mobile-vault/`)

| Path | Description |
| --- | --- |
| `package.json` | npm dependencies and scripts (`start`, `android`, `ios`, `web`, `lint`, `test`). |
| `package-lock.json` | Locked dependency versions for reproducible installs. |
| `app.json` | Expo app configuration (name, icon, splash, plugins, permissions). |
| `tsconfig.json` | TypeScript compiler configuration. |
| `babel.config.js` | Babel configuration used by Metro / Expo. |
| `eslint.config.js` | ESLint configuration. |
| `expo-env.d.ts` | Expo-generated TypeScript ambient types. |
| `.gitignore` | Files excluded from version control. |
| `PROJECT_LOG.md` | Week-by-week project log. |

### `app/` — screens (Expo Router)

File-based routing. Each route group corresponds to a section of the app.

| Path | Description |
| --- | --- |
| `app/_layout.tsx` | Root layout: providers (Auth, Vault, Risk, Inactivity) and root navigator. |
| `app/(auth)/_layout.tsx`, `app/(auth)/index.tsx` | Authentication flow (biometric / device credential, anomaly scoring). |
| `app/(home)/_layout.tsx`, `app/(home)/index.tsx` | Home dashboard: vault stats, recent activity, previous-session card. |
| `app/(vault)/_layout.tsx`, `app/(vault)/index.tsx` | Vault browser: folders and encrypted items, view / rename / delete. |
| `app/(settings)/_layout.tsx`, `app/(settings)/index.tsx` | Settings: auto-lock duration, vault wipe, etc. |

### `components/` — reusable UI

| File | Description |
| --- | --- |
| `AppCard.tsx` | Generic card wrapper used across screens. |
| `CustomTabBar.tsx` | Bottom tab bar component. |
| `EmptyState.tsx` | Empty-state placeholder (e.g. empty vault / folder). |
| `LoadingScreen.tsx` | Full-screen loading indicator. |
| `ScreenHeader.tsx` | Shared header for screens. |

### `context/` — React contexts

| File | Description |
| --- | --- |
| `AuthContext.tsx` | Authentication state shared across the app. |
| `VaultContext.tsx` | Holds the in-memory vault encryption key after auth. |
| `RiskContext.tsx` | Current session risk level (low / medium / high), set after anomaly scoring. |
| `InactivityContext.tsx` | Inactivity timer that drives auto-lock / auto sign-out. |

### `services/` — data and crypto layer

| File | Description |
| --- | --- |
| `database.tsx` | SQLite setup and schema migrations. |
| `encryption.tsx` | Encrypt / decrypt primitives, key verification, binary blob format. |
| `fileStorage.tsx` | Encrypted file import, export, thumbnails, deletion, temp cleanup. |
| `vaultRepository.tsx` | CRUD for vault items and folders. |
| `settingsRepo.tsx` | Persistence for user settings (auto-lock duration, etc.). |
| `vaultReset.tsx` | Wipes database, files, and SecureStore in one action. |
| `index.tsx` | Barrel re-export for the services module. |

### `ml/` — behavioural anomaly detection

| File | Description |
| --- | --- |
| `sessionLogger.tsx` | Captures per-session behavioural features used for scoring. |
| `anomalyScorer.tsx` | On-device Isolation Forest scorer + `explainScore` helper. |
| `isolation_forest.py` | Offline training script for the Isolation Forest model. |
| `model_thresholds.json` | Exported thresholds consumed by `anomalyScorer.tsx` at runtime. |
| `confusion_matrix.png` | Confusion-matrix figure generated for the dissertation. |

### `tests/` — Jest test suite

| File | Description |
| --- | --- |
| `encryption.test.tsx` | Tests for `services/encryption.tsx`. |

### `assets/`

| Path | Description |
| --- | --- |
| `assets/images/` | App icons, splash images, and other static image assets referenced from `app.json`. |

