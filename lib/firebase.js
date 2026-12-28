import { initializeApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// المفتاح يُقرأ من متغيرات البيئة على Vercel، والقيم الاحتياطية تمنع تعطل النشر إن لم تُضف بعد
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyCYfdBi_5JfIEjZxQgNsyIbgIwQNunlqLE",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "my-store-ea178.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "my-store-ea178",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "my-store-ea178.firebasestorage.app",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "163238125374",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:163238125374:web:e81b86d10726200810166f",
};

const app = getApps()[0] || initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
