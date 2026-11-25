# CareReceipt Deployment Guide

This document contains the step-by-step production deployment checklist for **Vercel** and **Firebase**.

---

## 1. Firebase Console Setup

### Step 1: Enable Anonymous Authentication
1. Open the [Firebase Console](https://console.firebase.google.com/) and navigate to your project.
2. In the left navigation, go to **Build** > **Authentication**.
3. Click the **Sign-in method** tab.
4. Click on **Anonymous**, toggle **Enable**, and click **Save**.
   *(CareReceipt relies on Anonymous Auth so patients without smartphones or accounts can securely read/write encrypted records and queues).*

### Step 2: Add Authorized Vercel Domain
1. In Firebase Authentication, click the **Settings** tab.
2. Select **Authorized domains**.
3. Click **Add domain** and enter your Vercel deployment domain (e.g. `your-app.vercel.app` or custom domain).
4. Click **Add**.

### Step 3: Publish Firestore Security Rules

You can publish the security rules either via the Firebase Web Console or via the Firebase CLI:

#### Option A: Via Firebase Web Console
1. In the left navigation, go to **Build** > **Firestore Database**.
2. Click the **Rules** tab at the top.
3. Paste the contents of `firestore.rules` from the repository root.
4. Click **Publish**.

#### Option B: Via Firebase CLI
The repository bundles `.firebaserc` (with project ID `ourhealth-ourconcern`) and `firebase.json` so you can deploy rules directly from your terminal:
1. Ensure Firebase CLI is installed:
   ```bash
   npm install -g firebase-tools
   ```
2. Log in with your account:
   ```bash
   firebase login
   ```
3. Deploy Firestore security rules:
   ```bash
   firebase deploy --only firestore:rules
   ```

> [!NOTE]
> **Zero Plaintext Responsibility Notice**: These Firestore rules enforce authenticated access (`request.auth != null`), schema integrity, and size limits. Firestore rules cannot inspect AES-GCM ciphertext integrity or verify ECDSA signatures; cryptographic integrity is guaranteed client-side before write.

---

## 2. Vercel Deployment Setup

### Step 1: Push Repository to GitHub
Connect your GitHub repository to [Vercel](https://vercel.com/). Vercel will automatically detect Vite.

### Step 2: Configure Environment Variables
Under your Vercel Project Settings > **Environment Variables**, add the variables defined in `.env.example`:

#### Client-Side Variables (Bundled into Vite build)
- `VITE_FIREBASE_API_KEY`: Your Firebase Web API key
- `VITE_FIREBASE_AUTH_DOMAIN`: `your-project.firebaseapp.com`
- `VITE_FIREBASE_PROJECT_ID`: `your-project`
- `VITE_FIREBASE_STORAGE_BUCKET`: `your-project.firebasestorage.app`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`: Your sender ID
- `VITE_FIREBASE_APP_ID`: Your Web App ID

#### Server-Side Only Variables (Used by `/api/brief` serverless function)
- `GEMINI_API_KEY`: Your Google Gemini API Key
- `GEMINI_MODEL`: `gemini-2.5-flash`

> [!IMPORTANT]
> **Redeploy Required**: Environment variable changes in Vercel do NOT affect already-built deployments. You must trigger a **Redeploy** from the Deployments tab whenever changing variables.

---

## 3. Local Development & Testing Serverless Functions

- **Vite Frontend Only**:
  ```bash
  npm run dev
  ```
  *(Serves the frontend on `http://localhost:5173`. `/api/brief` will trigger the automatic client-side rule-based fallback).*

- **Full Stack with Serverless Functions (`/api/brief`)**:
  To test the live Gemini proxy locally:
  ```bash
  npx vercel dev
  ```
  *(Vercel CLI starts local serverless function execution on `http://localhost:3000`, reading variables from `.env.local` or `.env`)*.

---

## 4. SPA Routing Configuration (`vercel.json`)
The repository includes `vercel.json` with a single-page app rewrite ensuring direct navigation or page refresh on routes (`/kiosk`, `/card`, `/doctor`, `/admin-proof`, `/map`) correctly serve `index.html` while preserving `/api/*` serverless function routing:

```json
{
  "rewrites": [
    {
      "source": "/((?!api/).*)",
      "destination": "/index.html"
    }
  ]
}
```


---

## 5. Pre-Deployment Checklist

Before going live, verify each item:

### Vercel
- [ ] `VITE_FIREBASE_API_KEY` set in Vercel environment variables
- [ ] `VITE_FIREBASE_AUTH_DOMAIN` set
- [ ] `VITE_FIREBASE_PROJECT_ID` set
- [ ] `VITE_FIREBASE_STORAGE_BUCKET` set
- [ ] `VITE_FIREBASE_MESSAGING_SENDER_ID` set
- [ ] `VITE_FIREBASE_APP_ID` set
- [ ] `GEMINI_API_KEY` set (**server-side only** — do NOT prefix with `VITE_`)
- [ ] `GEMINI_MODEL` set (e.g. `gemini-2.5-flash`)
- [ ] Vercel domain added to Firebase Authorized Domains
- [ ] `vercel.json` SPA rewrite present in repo root (✅ already committed)
- [ ] Triggered a Redeploy after setting environment variables

### Firebase
- [ ] Anonymous Authentication enabled in Firebase Console
- [ ] Firestore database created (Native mode)
- [ ] `firestore.rules` deployed (`firebase deploy --only firestore:rules`)
- [ ] `.firebaserc` project ID matches your Firebase project (currently `ourhealth-ourconcern` — update if different)
- [ ] `firebase.json` present in repo root (✅ already committed)

### Build Verification (run locally before pushing)
```bash
npx tsc --noEmit      # TypeScript type check
npm test -- --run     # All 66 tests
npm run build         # Production bundle
```

---

## 6. Post-Deployment Smoke Test

After deploying to Vercel:

1. Open `https://your-app.vercel.app/kiosk` → confirm it loads (SPA rewrite working)
2. Open `https://your-app.vercel.app/card` → confirm patient list loads (Firebase Auth + Firestore working)
3. Open `https://your-app.vercel.app/doctor` → enable Demo Mode → unlock PIN → confirm AI brief loads or fallback appears
4. Open `https://your-app.vercel.app/admin-proof` → Run Live Verification → confirm ciphertext viewer renders
5. Open `https://your-app.vercel.app/map` → confirm SVG floor plan renders and routing works

---

## 7. `firebase.json` and `.firebaserc` Reference

The repository includes placeholder files so you can run `firebase deploy --only firestore:rules` without additional configuration:

**`.firebaserc`** — sets the default Firebase project:
```json
{
  "projects": {
    "default": "ourhealth-ourconcern"
  }
}
```
> Update `"ourhealth-ourconcern"` to your actual Firebase project ID if different.

**`firebase.json`** — declares Firestore rules deployment target:
```json
{
  "firestore": {
    "rules": "firestore.rules"
  }
}
```

No secrets are stored in either file. The Firebase project ID is not a secret.
