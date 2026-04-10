# Deployment Guide — AgriAI Platform

This guide outlines exactly how to deploy the AgriAI platform to free/tier-1 cloud providers: **Render** (Backend + PostgreSQL) and **Vercel** (Frontend).

---

## 🏗️ 1. Infrastructure Overview

*   **Database:** Neon / Render PostgreSQL (Cloud managed)
*   **Backend API:** FastAPI running on Render Web Services via `gunicorn`
*   **Frontend SPA:** React/Vite running on Vercel Edge Network
*   **Push Notifications:** Firebase Cloud Messaging

---

## 🗄️ 2. PostgreSQL Database Setup

1. Wait for Render to finish building the web service (next step). If you use Render Blueprints, the database provisions automatically.
2. If deploying manually on **Neon.tech** or **Supabase**:
   * Create a new PostgreSQL database.
   * Copy the strict connection string: `postgresql://user:password@host/dbname`.

---

## 🚀 3. Backend Deployment (Render)

We have provided a `render.yaml` Blueprint to make deployment one-click.

### Option A: Automatic via Blueprint
1. Commit all your code to a GitHub repository.
2. Sign up at [Render.com](https://render.com/).
3. Dashboard → **New** → **Blueprint**.
4. Connect your repo. Render will read `render.yaml` and provision both the **Web Service** and the **PostgreSQL Database** simultaneously.
5. Provide standard ENV variables in the dashboard when prompted (like `JWT_SECRET_KEY` and your Vercel URL for `ALLOWED_ORIGINS`).

### Option B: Manual setup
1. In Render Dashboard, create a **New API / Web Service**.
2. Connect your repo.
3. Settings:
   * Build Command: `cd backend && pip install -r requirements.txt && alembic upgrade head`
   * Start Command: `cd backend && gunicorn -c gunicorn_conf.py main:app`
4. Set Environment Variables:
   * `PYTHON_VERSION`: `3.11.0`
   * `DATABASE_URL`: *(Your production postgres URI)*
   * `JWT_SECRET_KEY`: *(Generate a secure random string)*
   * `ALLOWED_ORIGINS`: `https://your-frontend-domain.vercel.app`
   * `APP_ENV`: `production`

---

## 🖥️ 4. Frontend Deployment (Vercel)

Vercel is ideal for static React Single Page Applications built with Vite. The `vercel.json` handles React Router SPA fallbacks automatically.

1. Sign up at [Vercel](https://vercel.com/) with GitHub.
2. Click **Add New** → **Project**.
3. Import your repository.
4. **Build Settings**:
   * Framework Preset: **Vite**
   * Build Command: `npm run build`
   * Output Directory: `dist`
   * Install Command: `npm install`
5. **Environment Variables**:
   * `VITE_API_URL`: *(Your new Render Backend URL, e.g., `https://agriai-backend.onrender.com`)*
   * `VITE_FIREBASE_*`: *(Your Firebase config values for push notifications)*
6. Click **Deploy**.

---

## 🔒 5. Production Security & Scalability Notes

*   **CORS Strictness:** Ensure the backend `ALLOWED_ORIGINS` precisely matches your final Vercel frontend URL, without a trailing slash (e.g. `https://my-agri-app.vercel.app`).
*   **JWT Secrets:** Never commit real secrets. Always inject them via the platform dashboard.
*   **Gunicorn Scaling:** The `gunicorn_conf.py` dynamically sizes the worker pool based on CPU threads. If your platform slows down under load, scale up the Render instance type vertically (more CPU = more asynchronous worker threads automatically).
*   **Database Pooling:** The `database.py` includes `pool_pre_ping=True` and connection pooling suitable for standard loads.
*   **Caching:** Frontend assets are automatically cached forever via cache headers injected by `vercel.json`.

---

## 🔄 6. Admin User Setup

After your Postgres database is online, you need to promote one user to an admin via SQL:

```sql
UPDATE farmers SET is_admin = TRUE WHERE email = 'YOUR_EMAIL@agri.com';
```

You can run this query using pgAdmin, DataGrip, or directly through Render's database shell tab.
