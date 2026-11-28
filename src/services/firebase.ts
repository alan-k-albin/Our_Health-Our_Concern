import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { 
  getFirestore, 
  initializeFirestore, 
  persistentLocalCache, 
  persistentMultipleTabManager,
  Firestore 
} from 'firebase/firestore';
import { getAuth, signInAnonymously, Auth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
let auth: Auth | null = null;
let isConnected = false;

// Check if credentials are valid and not default placeholder, and not in test runner
const isTestMode = import.meta.env.MODE === 'test' || typeof process !== 'undefined' && Boolean(process.env.VITEST);

const hasValidConfig = 
  !isTestMode &&
  typeof firebaseConfig.apiKey === 'string' && 
  firebaseConfig.apiKey.length > 10 &&
  !firebaseConfig.apiKey.includes('Placeholder') &&
  typeof firebaseConfig.projectId === 'string' &&
  !firebaseConfig.projectId.includes('demo');

if (hasValidConfig) {
  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
    
    // Enable modern offline persistence with multi-tab support and ignore undefined properties
    try {
      db = initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
        ignoreUndefinedProperties: true,
      });
    } catch {
      db = getFirestore(app);
    }

    auth = getAuth(app);
    signInAnonymously(auth).catch((err) => {
      console.warn('Anonymous auth offline/fallback:', err.message);
    });
    isConnected = true;
  } catch (err) {
    console.warn('Firebase initialization error, running in local fallback mode:', err);
    isConnected = false;
  }
} else {
  // Graceful local offline mode with seeded data
  isConnected = false;
}

/**
 * Recursively removes undefined fields from an object, array, or nested structure.
 * Firestore throws "Unsupported field value: undefined" if any field value is undefined
 * unless ignored or omitted. This utility guarantees clean payloads for all Firestore writes.
 */
export function stripUndefined<T>(value: T): T {
  if (value === null || typeof value !== 'object') {
    return value;
  }

  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefined(item)) as unknown as T;
  }

  if (value instanceof Date || value instanceof RegExp) {
    return value;
  }

  const result: Record<string, any> = {};
  for (const [key, val] of Object.entries(value)) {
    if (val !== undefined) {
      result[key] = typeof val === 'object' && val !== null ? stripUndefined(val) : val;
    }
  }

  return result as T;
}

export { app, db, auth, isConnected };
