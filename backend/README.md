# AgTech Backend (Node.js + Express + MySQL)

This backend is written to match the API contract in the supplied AgTech React/Vite frontend.

## 1. Requirements
- Node.js 18 or newer (Node 20 LTS recommended)
- XAMPP with MySQL running for local development
- The frontend running on `http://localhost:5173`

## 2. Create the database
1. Start **MySQL** in XAMPP (Apache is not required for this API).
2. Open phpMyAdmin at `http://localhost/phpmyadmin`.
3. Select **Import**, choose `database/schema.sql`, then click **Import**.
   - The script creates the `agtech` database, tables, and initial disease-library entries.

## 3. Configure the backend
1. Open this `backend` folder in VS Code.
2. Copy `.env.example` and name the copy `.env`.
3. Set `DB_USER`, `DB_PASSWORD`, and other database values to match your XAMPP MySQL setup.
4. Replace `JWT_SECRET` with a long random secret (at least 32 characters).
5. In a terminal opened in this folder run:

```bash
npm install
npm run dev
```

Expected message: `AgTech API running at http://localhost:5000`

Check `http://localhost:5000/api/health`. It should return `{"status":"ok","database":"connected"}`.

## 4. Connect the frontend
In the frontend root `.env`, set:

```env
VITE_USE_MOCK=false
VITE_API_URL=http://localhost:5000/api
```

Restart Vite after changing `.env`:

```bash
npm run dev
```

The supplied frontend's `src/services/api.js` already sends the JWT token and calls the routes implemented here.

## 5. Implemented API

| Method | Endpoint | Auth | Purpose |
|---|---|---:|---|
| POST | `/api/auth/register` | No | Register farmer |
| POST | `/api/auth/login` | No | Login |
| GET | `/api/auth/me` | Yes | Current user |
| GET | `/api/users/profile` | Yes | Profile |
| PUT | `/api/users/profile` | Yes | Update profile |
| PUT | `/api/users/password` | Yes | Change password |
| DELETE | `/api/users/account` | Yes | Delete account |
| GET | `/api/diseases` | No | Disease library |
| GET | `/api/posts` | No | Community posts and comments |
| POST | `/api/posts` | Yes | Create post |
| POST | `/api/posts/:id/comments` | Yes | Add comment |
| GET | `/api/questions` | No | Agronomist questions |
| POST | `/api/questions` | Yes | Ask a question |
| GET | `/api/products` | No | Marketplace listings |
| POST | `/api/products` | Yes | Publish listing |
| GET | `/api/weather?district=Dhaka` | No | Current conditions and forecast |
| POST | `/api/detect` | No | Validates uploaded image; AI model not yet connected |

## 6. Important feature limitations
- **Weather:** Add a valid `OPENWEATHER_API_KEY` in backend `.env` to enable live weather. Without it the endpoint returns HTTP 503 with a setup message; it does not fabricate weather.
- **AI detection:** The image upload endpoint validates JPG/PNG/WebP images up to 5 MB. It deliberately returns HTTP 501 until a real trained plant-disease model or inference API is connected. No fake diagnosis is returned.
- **Expert answers:** Farmers can submit questions and see their status. An authenticated agronomist/admin answering workflow and admin dashboard are not part of the supplied frontend/API contract yet.
- **Marketplace:** Listing creation and browsing are implemented. Payments, order management, seller contact details, and image uploads are not in the supplied frontend contract yet.
- **Production:** Do not use XAMPP on a public production server. Use a managed MySQL database, set strong secrets, restrict CORS to the deployed frontend domain, enable HTTPS, and configure backups.

## 7. Security notes
Passwords are stored as bcrypt hashes. JWT secret is read from environment variables. SQL uses parameterized queries. Do not commit `.env` or expose database credentials in frontend code.
