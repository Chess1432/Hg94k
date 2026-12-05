<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/4c2b18fe-fc72-4bcd-bcea-b20c60f90be5

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`


## Deploy to GitHub Pages (HG94K)

This repository is configured as a GitHub Pages project site at `https://chess1432.github.io/Hg94k/`. The Vite base path is `/Hg94k/`, and the client router uses hash-based URLs so page navigation works on static hosting.

1. Push this project to the `main` branch.
2. In GitHub, open **Settings → Pages**.
3. Set **Build and deployment → Source** to **GitHub Actions**.
4. Open **Actions** and wait for **Deploy HG94K to GitHub Pages** to finish successfully.

**Backend limitation:** GitHub Pages only hosts static files. It cannot run `server.ts` or the `/api/*` endpoints. The website shell can load there, but authentication, admin bootstrap, and domain API operations require the backend to be deployed separately to a Node.js hosting provider and the frontend API URLs configured to point to that backend. Do not put private service credentials in the frontend.
