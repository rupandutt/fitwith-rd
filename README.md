# FitWith_RD — Personal Fitness & Nutrition OS

A minimalist, offline-ready **Progressive Web App (PWA)** for tracking nutrition, strength workouts, body weight, and daily vitals—powered by **Firebase cloud sync** and a secure **Gemini AI** backend proxy at **$0/month**.

> **Live App:** `https://fitwith-rd.vercel.app` 

## Core Features

### Nutrition & Meal Photo AI
- **Goal-Based Nutrition Targets:** Suggests adult calorie and macro targets using age, sex, weight, height, activity level, and one of three weight-loss goals; suggested values remain editable.
- **AI Macro Estimator & Meal Photos:** Type a meal or attach a gallery/live-camera photo, then use Auto-Calc AI to fill the meal description and estimated macros.
- **Meal Notes & Photos:** Add optional preparation details and a compressed photo attachment to any logged meal.
- **1-Tap Favorites:** Save frequently eaten meals for frictionless daily logging.

### Workouts & Auto-Muscle Intelligence
- **Collapsible Exercise Cards & PR Tracking:** Fast set/rep/weight logging with individual & bulk expand/collapse controls and automatic **`[NEW PR]`** detection.
- **Auto Muscle & Category Detection:** Classifies every logged exercise by primary muscle group and movement category (instant local classifier + AI fallback).
- **Telemetry-Only AI Calorie Burn:** Estimates per-exercise workout burn calibrated to your latest body weight and duration—displayed strictly as telemetry so calorie targets stay accurate.
- **Last 7 Days Activity Log & Excel Support:** Filter recent sessions by muscle/category and import/export `.xlsx` and `.csv` workout sheets.

### Analytics, Vitals & Weekly Debrief
- **Daily Requirements Fulfillment:** Color-coded **Red / Orange / Green** compliance chart tracking calories, protein, workouts, hydration, steps, and sleep.
- **Weekly Weigh-In Schedule:** Configurable weekly weigh-in day (defaults to Sunday), with the weight trend chart shown on Overview and weigh-in history, long-term stacked volume by muscle group, and 14-day calorie adherence on Weight.
- **7-Day Progress Assessment:** Summarizes weekly adherence, muscle balance, and provides adaptive calorie suggestions.

### Multi-User PWA & Offline Resilience
- **Light & Midnight Dark Themes:** Crisp, distraction-free UI across desktop and mobile.
- **Offline-First Gym Logging:** Uses `localStorage` caching + Firestore `persistentLocalCache` so sets log cleanly even with zero gym signal.
- **Full Data Portability:** Export Meals/Workouts/Vitals to CSV or `.xlsx`, download/restore Full JSON backups, or delete account data anytime.

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | HTML5, Tailwind CSS, Vanilla ES Modules | Zero-build modular UI with Chart.js & SheetJS |
| **Auth & Database** | Firebase Auth + Cloud Firestore (Spark) | Google & Email/Password login, offline cloud sync |
| **AI Engine** | Google Gemini API (`gemini-3-flash-preview`) | Macro estimation, Food Vision, muscle & burn AI |
| **Serverless Proxy** | Vercel Serverless Functions (`/api/ai.js`) | Secures API keys, verifies Firebase tokens & rate limits |
| **Mobile App** | Web Manifest + Service Worker (PWA) | Native-like full-screen install on iOS & Android |

## Project Structure

```text
fitwith-rd/
├── index.html              # App shell, navigation & theme layout
├── manifest.json           # PWA metadata & standalone configuration
├── sw.js                   # Service worker for offline asset caching
├── vercel.json             # Security headers
├── package.json            # ES module runtime config for Vercel
├── firestore.rules         # Strict per-user database isolation rules
├── api/
│   └── ai.js               # Protected Gemini API proxy + daily rate cap
├── css/
│   └── styles.css          # Light/Dark CSS variables & component styles
├── icons/
│   └── icon.svg            # Scalable FitWith_RD app icon
└── js/
    ├── config.js           # Firebase web config & branding
    ├── constants.js        # Muscle groups, categories & defaults
    ├── state.js            # App state, auto-macro math, modals & toasts
    ├── firebase.js         # Auth & offline Firestore sync listeners
    ├── ai.js               # Gemini client + offline ACSM/macro fallbacks
    ├── analytics.js        # PRs, compliance matrix & 7-day debrief engine
    ├── exports.js          # Excel (.xlsx), CSV & JSON backup tools
    ├── boot.js             # Router, date controls & PWA footer modals
    ├── main.js             # ES module bootstrapper
    └── views/
        ├── overview.js     # KPIs, vitals, charts & Weekly Debrief
        ├── nutrition.js    # Meal logger, favorites & photo-based AI macro estimates
        ├── gym.js          # Exercise cards, PRs, burn & 7-day log
        ├── biometrics.js   # Weekly weigh-ins, long-term muscle volume & calorie adherence
        └── settings.js     # Macro config, Account Sync & data controls
```

## Quick Deployment ($0/Month)

1. **Configure Firebase (Spark Free Plan):**
   - Enable **Google** and **Email/Password** in **Authentication → Sign-in method**.
   - Create a **Firestore Database** in production mode and publish `firestore.rules`.
   - Paste your web app's `firebaseConfig` values into `js/config.js`.

2. **Deploy on Vercel (Free Hobby Plan):**
   - Import this repository on [vercel.com](https://vercel.com) (Framework Preset: `Other`, no build command).
   - Add the following **Environment Variables** in Vercel Project Settings:

| Variable | Required | Description |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Yes | Free API key from [Google AI Studio](https://aistudio.google.com) |
| `FIREBASE_WEB_API_KEY` | Yes | Your Firebase `apiKey` (used by `/api/ai.js` to verify user auth tokens) |
| `GEMINI_MODEL` | No | Optional override (defaults to `gemini-3-flash-preview`) |

3. **Authorize Your Live Domain:**
   - Add your deployed domain (e.g., `fitwith-rd.vercel.app`) under **Firebase Console → Authentication → Settings → Authorized domains**.

## Install on Mobile (PWA)

- **iPhone (Safari):** Open the live URL → tap **Share** → **Add to Home Screen**.
- **Android (Chrome):** Open the live URL → tap **`⋮`** → **Install app** (or **Add to Home screen**).

## Security & Privacy

- **Strict User Isolation:** Firestore security rules guarantee each user can only read and write documents under their own authenticated `uid`.
- **Zero Exposed AI Keys:** `GEMINI_API_KEY` never touches browser code; all AI requests route through `/api/ai.js` with Firebase ID token verification and a built-in per-user daily cap.
- **User Ownership:** Users can export all personal logs (CSV/Excel/JSON) or permanently delete their cloud and local data directly from **Settings**.

## Author & Disclaimer

Built by **Rupan Dutta**
- GitHub: [@rupandutt](https://github.com/rupandutt)
- Instagram: [@aghori_banda](https://instagram.com/aghori_banda)
- Contact: `duttard27@gmail.com`

*Disclaimer: FitWith_RD is designed for personal fitness tracking and informational purposes only and is not a substitute for professional medical or nutritional advice.*
