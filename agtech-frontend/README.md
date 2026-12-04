# AgTech – Smart Agriculture System (Frontend)

React + Vite frontend. Works right away with built-in sample data; switch to your Node/Express backend when it is ready.

## Run it
```bash
npm install
npm run dev        # opens http://localhost:5173
```
Any email and a password of 6+ characters will log you in while sample data is on.

## Connect the real backend
Edit `.env`:
```
VITE_USE_MOCK=false
VITE_API_URL=http://localhost:5000/api
```
All requests go through `src/services/api.js`, which adds the login token (JWT) automatically.

## API your backend needs to provide
| Page | Request | Returns |
|---|---|---|
| Login | `POST /auth/login` {email, password} | `{ token, user:{id,name,email,role,district} }` |
| Register | `POST /auth/register` {name, email, password, phone, district} | same as login |
| Diseases | `GET /diseases` | `[{id,name,crop,symptoms,treatment}]` |
| Community | `GET /posts`, `POST /posts` {title, body}, `POST /posts/:id/comments` {text} | posts: `[{id,title,body,author,district,comments:[{id,author,text}]}]` |
| Ask Expert | `GET /questions`, `POST /questions` {question} | `[{id,question,answer,status,agronomist}]` |
| Marketplace | `GET /products?...`, `POST /products` {type,title,quantity,district,price} | `[{id,type,title,quantity,district,price}]` |
| Weather | `GET /weather?district=` | `{district,temp,condition,alert,forecast:[{day,temp,condition}]}` |
| AI Detection | `POST /detect` (form-data field `image`) | `{ disease, confidence, treatment }` |

## Folders
- `src/pages` – one file per page
- `src/components` – Navbar, Footer, ProtectedRoute, Loader
- `src/context` – login state (AuthContext)
- `src/services/api.js` – all backend calls
- `src/data/mock.js` – sample data
