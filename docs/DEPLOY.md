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
