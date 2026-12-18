# FitWith_RD — Personal Fitness & Nutrition OS

A minimalist, offline-ready **Progressive Web App (PWA)** for tracking nutrition, strength workouts, body weight, and daily vitals—powered by **Firebase cloud sync** and a secure **Gemini AI** backend proxy at **$0/month**.

> **Live App:** `https://fitwith-rd.vercel.app` 

## Core Features

### Nutrition & Meal Photo AI
- **Goal-Based Nutrition Targets:** Suggests adult calorie and macro targets using age, sex, weight, height, activity level, and a seven-option goal selector; suggested values remain editable.
- **AI Macro Estimator & Meal Photos:** Type a meal or attach a gallery/live-camera photo, then use Auto-Calc AI to fill the meal description and estimated macros.
- **Meal Notes & Photos:** Add optional preparation details and a compressed photo attachment to any logged meal.
- **Fast Meal Logging:** Use Quick Add, chronological meal logging, copy a previous day or meal slot, and save reusable favorites.
- **Fiber & Recipes:** Track fiber with macros, build multi-ingredient recipes, or look up packaged foods with the optional barcode scanner.

### Workouts & Auto-Muscle Intelligence
- **Collapsible Exercise Cards & PR Tracking:** Fast set/rep/weight logging with individual & bulk expand/collapse controls and automatic **`[NEW PR]`** detection.
- **Auto Muscle & Category Detection:** Classifies every logged exercise by primary muscle group and movement category (instant local classifier + AI fallback).
- **Telemetry-Only AI Calorie Burn:** Estimates per-exercise workout burn calibrated to your latest body weight and duration—displayed strictly as telemetry so calorie targets stay accurate.
- **Exercise Timers:** Start, pause, resume, finish, and reset a timer directly on each exercise; the active timer stays available while navigating and does not change workout duration or burn estimates.
- **Last 7 Days Activity Log & Excel Support:** Filter recent sessions by muscle/category and import/export `.xlsx` and `.csv` workout sheets.

### Analytics, Vitals & Weekly Debrief
- **Weight & Expenditure Trends:** View recorded scale weights with a smoothed EWMA trend, estimated goal date, and adaptive expenditure (falling back to Mifflin–St Jeor when history is limited). Weight trends stay off Workouts.
- **Steps & Walking Estimate:** Overview estimates calories from recorded steps and body weight; it is informational only and is not added back to food targets.
- **Weekly Check-In & Calorie Cycling:** Review a small data-based target adjustment or keep the current plan; optionally redistribute calories across high/low days without changing the weekly average.
- **Daily Requirements & Training Rhythm:** Track calorie, protein, workout, hydration, steps, and sleep fulfillment, with a simplified 12-week workout consistency view.
- **Weekly Weigh-In Schedule:** Configure a weekly weigh-in day (defaults to Sunday); review weigh-in history, long-term stacked volume by muscle group, and 14-day calorie adherence on Weight.
- **7-Day Progress Assessment:** Summarizes weekly adherence, muscle balance, and provides adaptive calorie suggestions.

### Multi-User PWA & Offline Resilience
- **Dark-First Visual System:** Refined dark and light themes with responsive desktop navigation and a mobile bottom dock.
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
