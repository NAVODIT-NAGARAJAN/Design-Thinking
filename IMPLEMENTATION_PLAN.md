# Implementation Plan — Agricultural Analytics Platform

## 1. Crop Data Collection Module

Farmers input and manage historical crop data for analytics.

### 1.1 Data Inputs (Farmer-Provided)

- **Crop type** — Type/variety of crop grown
- **Planting date** — When the crop was planted
- **Harvest date** — When the crop was (or will be) harvested
- **Fertilizer usage** — Amount/type of fertilizer used
- **Previous yield** — Recorded yield from the season (for historical analytics)

### 1.2 Storage

- All historical crop data is stored in **PostgreSQL** (linked to farms and farmers).
- If the `crops` table already exists, run the migration script `backend/migrations/add_crop_data_columns.sql` to add `harvest_date`, `fertilizer_usage`, and `previous_yield` columns.

### 1.3 Backend APIs

- **Add crop data** — `POST /crops/{farm_id}` — Create a new crop record with the above fields.
- **Update crop records** — `PUT /crops/{crop_id}` — Update an existing crop record.
- **Fetch crop history** — `GET /crops/history` — Get all crop records for the logged-in farmer (across farms).
- **View analytics of past yields** — `GET /crops/analytics` — Return analytics (e.g. summaries, trends) of past yields.

### 1.4 Frontend

- **Forms** — React forms to add and edit crop data (crop type, planting date, harvest date, fertilizer usage, previous yield), with farm selection where needed.
- **Data tables** — React data tables to list crop history (filterable/sortable where applicable).
- **Analytics view** — UI to display past yield analytics (e.g. by crop, by farm, over time).

---

## 2. Weather Data Integration Module

Backend integrates with a weather provider (**OpenWeatherMap** or **Weatherbit**) to support farm decisions.

### 2.1 Data to Fetch

- **Temperature**
- **Rainfall / precipitation**
- **Humidity**
- **Wind speed**
- **7-day forecast**

### 2.2 Storage

- Store fetched weather responses in **PostgreSQL** for auditability, caching, and analytics.
- Store both **current** and **forecast** payloads with timestamps per location.

### 2.3 Backend APIs

- **Current weather** — `GET /weather/current?location=...`
- **7-day forecast** — `GET /weather/forecast?location=...`

### 2.4 Frontend

- **Dashboard cards** for current weather metrics (temperature, humidity, wind, rainfall).
- **Charts** for 7-day forecast trends (temperature and rainfall) in the farmer dashboard.

---

*Other platform features (auth, farms, soil, predictions, recommendations) are implemented as per existing project structure.*

## 3. Soil Health Management Module

Farmers can store soil test reports over time for each farm.

### 3.1 Soil parameters (Farmer input)

- **Soil pH**
- **Nitrogen**
- **Phosphorus**
- **Potassium**
- **Organic carbon**

### 3.2 Storage

- Store soil health records in **PostgreSQL** linked to farms and farmers.
- If the existing `soil_health` table is missing the new field, run the migration script `backend/migrations/add_soil_organic_carbon.sql`.

### 3.3 Backend APIs

- **Add soil test report** — `POST /soil/{farm_id}`
- **Update soil data** — `PUT /soil/{soil_id}`
- **Fetch soil health history** — `GET /soil/{farm_id}` (per farm) and `GET /soil/history` (all farms for the logged-in farmer)

### 3.4 Frontend

- Soil data entry form (pH, N, P, K, organic carbon)
- History table (records over time)
- Visualization charts (trend-style or summary charts)

---

## 4. Crop Yield Prediction API Module (Model-ready)

Expose a prediction API that returns yield estimates in a stable, structured format so an ML model can be integrated later without breaking clients.

### 4.1 Backend API

- **Predict yield** — `POST /predict-yield`

### 4.2 Input parameters

- `crop_type`
- `soil_ph`
- `nitrogen`
- `phosphorus`
- `potassium`
- `rainfall`
- `temperature`
- `humidity`

### 4.3 Output

- `predicted_yield`

### 4.4 Design notes

- Validation on all inputs (required fields, numeric ranges).
- Structured JSON responses (success flag, data payload, optional metadata).
- Initial implementation can be a rule-based / mock predictor; replaceable with an ML model later.

---

## 5. Rule-based Agricultural Recommendation Engine

Generate actionable recommendations based on **crop data**, **soil test data**, and **weather conditions**.

### 5.1 Recommendation types

- **Irrigation scheduling**
- **Fertilizer suggestions**
- **Pest risk alerts**
- **Crop health monitoring**

### 5.2 Example rule

- IF `rainfall < threshold` THEN recommend irrigation.

### 5.3 Backend logic

- Fetch latest crop record per farm (crop type + dates).
- Fetch latest soil record per farm (pH + N/P/K + organic carbon).
- Use latest weather (current + forecast) for the farm location (stored in DB).
- Apply rules to generate a list of recommendations and store them per farm.

### 5.4 Backend APIs

- `GET /recommendations/{farm_id}` should generate and return recommendations for that farm using rules.

### 5.5 Frontend

- Display recommendations on the **Recommendations** page (already exists).
- Show a small **Active Recommendations** preview in the **farmer dashboard** (top items).

---

## 6. Farmer-friendly Dashboard Interface

Create a mobile-responsive, farmer-friendly dashboard UI using **React.js + Tailwind CSS**.

### 6.1 Dashboard should display

- **Crop yield prediction** (latest prediction + quick link to predict)
- **Weather forecast** (current snapshot + 7-day trend chart)
- **Soil health indicators** (latest pH + organic carbon, trend chart)
- **Farm statistics** (number of farms, crop records, soil reports)
- **Recommended farming actions** (top actionable recommendations)

### 6.2 UI/UX requirements

- Mobile-first responsive layout (cards stack on mobile, grid on desktop)
- Clear icons and visual indicators
- Lightweight charts (sparklines / mini bars) suitable for low-bandwidth use

---

## 7. Multilingual Support (i18n)

Add multilingual support so farmers can use the app in:

- **English**
- **Tamil**
- **Hindi**
- **Telugu**

### 7.1 Requirements

- Use an i18n framework/pattern with a `t(key)` translation function.
- Provide a simple **language switcher** visible in the UI.
- Translate key UI strings: **dashboard labels**, **buttons**, and **alerts** (loading, empty states, errors).

### 7.2 Implementation notes

- Store selected language in `localStorage` so it persists across sessions.
- Default fallback language should be English.

---

## 8. Farmer Notification System (Push + In-App)

Send targeted alerts to farmers for weather, pests, irrigation, and fertilizer needs via **Firebase Cloud Messaging (FCM)** push notifications and an in-app inbox.

### 8.1 Notification Types

| Type | Trigger Condition |
|---|---|
| 🌦️ **Weather Alert** | Temperature > 38°C or < 10°C, Rainfall > 50 mm |
| 🐛 **Pest Warning** | Humidity > 80% |
| 💧 **Irrigation Reminder** | Rainfall < 2 mm |
| 🌿 **Fertilizer Suggestion** | Nitrogen < 20, Phosphorus < 15, or Potassium < 15 |

### 8.2 Backend

- **`Notification` model** — `notifications` table (farmer_id, type, title, body, is_read, sent_at)
- **`fcm_token` field** — Added to `Farmer` model to store device push token
- **`backend/fcm.py`** — Firebase Admin SDK helper; gracefully no-ops if unconfigured
- **`backend/notification_triggers.py`** — Rule engine: evaluates weather + soil values, returns trigger list
- **`backend/migrations/add_notifications.sql`** — Migration for existing databases
- **`FIREBASE_SERVICE_ACCOUNT_JSON`** env var — Path to Firebase service account key file

**New API endpoints (`/notifications/`):**
- `POST /notifications/register-token` — Save farmer's FCM device token
- `GET /notifications/` — List all notifications (newest first)
- `PUT /notifications/{id}/read` — Mark as read
- `DELETE /notifications/{id}` — Delete notification
- `POST /notifications/trigger/{farm_id}` — Run rules + send push + save to DB

### 8.3 Frontend

- **`src/firebase.js`** — Firebase JS SDK init + `requestNotificationPermission()` helper
- **`public/firebase-messaging-sw.js`** — Service worker for background push delivery
- **`src/context/NotificationContext.jsx`** — Requests permission, registers FCM token, polls inbox every 60 s, exposes `unreadCount`, `markRead`, `deleteNotification`
- **`src/pages/Notifications.jsx`** — Full inbox page with colour-coded badges, trigger panel, mark-read/delete actions
- **`Layout.jsx`** — Bell icon 🔔 in header and sidebar Notifications link, both show live unread count badge
- **`firebase` npm package** — Added to `package.json`

### 8.4 Setup Instructions

**Backend:**
1. Go to [Firebase Console](https://console.firebase.google.com) → Project Settings → Service Accounts → Generate new private key
2. Save the JSON file, then set in `backend/.env`:
   ```
   FIREBASE_SERVICE_ACCOUNT_JSON=/path/to/serviceAccountKey.json
   ```
3. Run `pip install firebase-admin==6.5.0` (or `pip install -r requirements.txt`)
4. For existing databases, run **`backend/migrations/add_notifications.sql`**

**Frontend:**
1. Go to Firebase Console → Project Settings → General → Your apps → Add Web App
2. Copy config values to `frontend/.env` (see `frontend/.env.example`)
3. For push: Firebase Console → Cloud Messaging → Web Push certificates → generate VAPID key → `VITE_FIREBASE_VAPID_KEY`
4. Run `npm install` (firebase is already in package.json)

> **Note:** Push notifications require HTTPS in production. In development (localhost), the browser will prompt for permission but FCM delivery requires a real Firebase project with valid keys. In-app inbox notifications work fully without FCM configuration.

---

## 9. Data Visualization Module

Rich, interactive charts using **Recharts** (React-native, no Canvas dependency) giving farmers an at-a-glance visual understanding of their platform data.

### 9.1 Charts Delivered

| Chart | Data Source | Chart Type |
|---|---|---|
| **Crop Yield Trend** | `previous_yield` across crop records | Area chart |
| **Records by Crop Type** | `/crops/analytics` by_crop breakdown | Bar chart |
| **7-Day Temperature** | Weather forecast max/min °C | Dual-line chart |
| **Rainfall & Humidity** | Weather forecast precipitation + RH% | Bar + Line combo |
| **Soil NPK Trends** | Soil history N, P, K over time | Multi-line chart |
| **Soil pH & Organic Carbon** | Soil history pH + OC trend | Dual-axis area chart |
| **Soil Nutrient Radar** | Latest soil test all nutrients | Radar / spider chart |

### 9.2 New Files

- **`src/pages/Analytics.jsx`** — Dedicated analytics page with all 6+ chart sections
  - Farm selector (when farmer has multiple farms)
  - KPI summary strip (total records, data points at a glance)
  - Empty-state handling for each chart
  - Reference lines on pH chart (optimal range 6.0–7.5)
  - Soil nutrient profile panel with ideal-range guidance

### 9.3 Modified Files

- **`package.json`** — `recharts^2.12.7` added
- **`App.jsx`** — `/analytics` route added
- **`Layout.jsx`** — 📊 Analytics added to sidebar

### 9.4 Setup

```powershell
cd "C:\Users\ADMIN\OneDrive\Desktop\Project & Design Thinking\frontend"
npm install
# recharts will be installed automatically
```

Navigate to `/analytics` to see the full dashboard. Charts populate as data is added through other pages.
