# AgTech – setup guide

AgTech has **four parts**. A new computer or a hosting service needs all four set up:

| Part | Folder | Needs |
|---|---|---|
| Database | MySQL | A running MySQL server |
| Backend | `backend` | Node.js, a `.env` file |
| Frontend | `agtech-frontend` | Node.js, a `.env` file |
| AI service | `ai-service` | Python 3.10+ |

> The `.env` files are **not** in Git or in the zip, because they hold passwords and keys.
> On a new computer you must create them from the `.env.example` files.

## A. Run on another computer (for example a friend's)

1. **Install** Node.js (LTS), MySQL Server and Python.
2. **Database.** Start MySQL, then in the `backend` folder:
   ```
   npm install
   copy .env.example .env      (Mac/Linux: cp .env.example .env)
   ```
   Open `backend/.env` and fill in:
   - `DB_USER` and `DB_PASSWORD` – your own MySQL user and password
   - `JWT_SECRET` – any random text of 32+ characters
   - `CLOUDINARY_*` – from a free Cloudinary account (needed for images)
   - `OPENWEATHER_API_KEY` – from a free OpenWeatherMap account (needed for weather)

   Then build the database once:
   ```
   npm run migrate
   npm run dev
   ```
3. **Frontend.** In `agtech-frontend`:
   ```
   npm install
   copy .env.example .env
   npm run dev
   ```
   Keep `VITE_USE_MOCK=false`. If it is missing or `true`, the website shows sample data and never talks to the backend.
4. **AI service** (only for disease detection). In `ai-service`:
   ```
   python -m venv venv
   venv\Scripts\activate        (Mac/Linux: source venv/bin/activate)
   pip install -r requirements.txt
   uvicorn main:app --port 8000
   ```
   The first start downloads two small models (about 70 MB in total), so it needs internet and
   takes a few minutes. When it says "model loaded" twice, check it by opening
   `http://127.0.0.1:8000/health` in the browser: it lists which models and crops are ready.
   Rice and wheat come from the second model; the other crops come from the first.
5. Open `http://localhost:5173`.

## B. Deploy online

Your computer's database (`127.0.0.1`) cannot be reached from the internet. That is why the
database failed after deploying. Every part needs an online home:

1. **Database – hosted MySQL.** Create a free MySQL database (for example Aiven, TiDB Cloud or Railway).
   Copy its host, port, user, password and database name. Then, **from your own computer**, put those
   values in `backend/.env` together with `DB_SSL=true`, and run once:
   ```
   cd backend
   npm run migrate
   ```
   This creates all the tables on the hosted database.
2. **Backend – Vercel (project root = `backend`).** In the Vercel project settings add these
   Environment Variables (the same names as in `backend/.env`):
   `DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, DB_SSL=true, JWT_SECRET, JWT_EXPIRES_IN,
   CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET, OPENWEATHER_API_KEY,
   AI_SERVICE_URL, CLIENT_ORIGIN`.
   `CLIENT_ORIGIN` must be the address of your deployed frontend (for example `https://your-site.vercel.app`),
   otherwise the browser blocks the requests.
3. **AI service – its own server.** Vercel cannot run it. Use a service that runs Python, such as
   Hugging Face Spaces (Docker), Render or Railway. Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`.
   Put its public address in the backend's `AI_SERVICE_URL`.
4. **Frontend – Vercel (project root = `agtech-frontend`).** Add:
   `VITE_USE_MOCK=false` and `VITE_API_URL=https://<your-backend>.vercel.app/api`.
   These are read **when the site is built**, so redeploy after changing them.
5. Test: open the site, register, log in, post something, and check the data in the hosted database.

## Quick fixes

| Problem | Cause |
|---|---|
| Website shows sample data only | `VITE_USE_MOCK` is not `false` in the frontend `.env` |
| `JWT_SECRET must be set...` and backend stops | `backend/.env` is missing or has no `JWT_SECRET` |
| `ECONNREFUSED 127.0.0.1:3306` | MySQL is not running, or the `DB_*` values are wrong |
| `Access denied for user` | Wrong `DB_USER` / `DB_PASSWORD` |
| `Unknown database` | Run `npm run migrate` |
| Login works locally but not online (CORS error) | `CLIENT_ORIGIN` does not match the frontend address |
| Images fail to upload (products, posts, questions, disease records) | `CLOUDINARY_*` values missing in `backend/.env` |
| "Take live photo" says the camera needs https or localhost | Open the site as `http://localhost:5173` on the same computer, or use the https address after deploying. On a phone, the button then opens the phone's own camera app |
| After updating the code, posts/questions/diseases give a database error about `image_url` | The new photo columns are missing. Start the backend once (it adds them), or run `npm run migrate`. On Vercel the backend cannot do this by itself, so run `npm run migrate` from your own computer against the hosted database |
| Disease detection fails | AI service is not running, or `AI_SERVICE_URL` is wrong. The detection page shows a red notice when the AI service is offline |
| Detection says "model for Rice is not ready" | That model could not be downloaded (no internet on first start). Check `/health`, fix the connection, restart the AI service |
