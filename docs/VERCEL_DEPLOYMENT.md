# Deploying Skill-Twin Frontend on Vercel

Because Skill-Twin uses **Socket.IO WebSockets**, **Node.js worker clustering**, **Argon2id**, and **SQL.js WASM** on the backend, **Vercel hosts the React/Vite frontend (`client/`)**, while your Express + Socket.IO server runs on **Railway, Koyeb, Render, or AWS**.

*(Note: If you deploy the whole app with our `Dockerfile` on Koyeb / Railway / Render / AWS App Runner, it already serves both the frontend and backend from one URL—you only need Vercel if you specifically want Vercel's global frontend edge CDN.)*

---

## Click-by-Click Vercel Deployment (`client/`)

1. Open **[vercel.com/new](https://vercel.com/new)** and import **`Deadloxx-tech/skill-twin-engine`**.
2. Set **Root Directory** to **`client`** *(important — click Edit next to Root Directory and pick `client`)*.
   - Vercel reads [`client/vercel.json`](../client/vercel.json) automatically (`npm run build`, output `dist`, SPA `/index.html` rewrites).
3. Under **Environment Variables** in Vercel, add:
   - **`VITE_API_URL`** = `https://<your-backend-url>` *(e.g. `https://skill-twin-engine.onrender.com` or your Koyeb/Railway URL — no trailing slash)*
   - **`VITE_SOCKET_URL`** = `https://<your-backend-url>`
4. Click **Deploy**. Vercel gives you a live URL such as `https://skill-twin-engine.vercel.app`.

---

## Backend Settings Needed When Using a Separate Vercel Domain

In your backend host (**Render / Koyeb / Railway / AWS** Environment Variables), set:
- **`CORS_ORIGIN`** = `https://skill-twin-engine.vercel.app` *(your exact Vercel URL)*
- **`COOKIE_SAMESITE`** = `none` *(allows secure `HttpOnly` refresh cookies between `*.vercel.app` and your backend HTTPS domain)*
- **`COOKIE_SECURE`** = `true`

---

## Alternative: Keep Cookies Strictly Same-Origin Using Vercel Rewrites
If you prefer `COOKIE_SAMESITE=strict`, update [`client/vercel.json`](../client/vercel.json) to proxy `/api/v1/(.*)` to your backend URL before `/(.*)` and leave `VITE_API_URL` unset (keep `VITE_SOCKET_URL` set to your backend URL for WebSockets).
