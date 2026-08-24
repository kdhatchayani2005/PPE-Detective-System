// PPE Shield — Firebase Client SDK Initializer
// Import this file to access `auth` and `db` singletons.

import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getDatabase, type Database } from "firebase/database";
import { getStorage, type FirebaseStorage } from "firebase/storage";

const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "";
export const isFirebaseConfigured = Boolean(
  apiKey && !apiKey.includes("XXXXXXXX") && apiKey.startsWith("AIza")
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Database | null = null;
let storage: FirebaseStorage | null = null;

if (isFirebaseConfigured) {
  try {
    const firebaseConfig = {
      apiKey:            process.env.NEXT_PUBLIC_FIREBASE_API_KEY!,
      authDomain:        process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN!,
      projectId:         process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID!,
      storageBucket:     process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET!,
      messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID!,
      appId:             process.env.NEXT_PUBLIC_FIREBASE_APP_ID!,
      databaseURL:       process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL!,
    };
    app = getApps().length ? getApp() : initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getDatabase(app);
    storage = getStorage(app);
  } catch (err) {
    console.warn("Firebase init failed — using fallback dev mode:", err);
  }
}

export { app, auth, db, storage };
export default app;

