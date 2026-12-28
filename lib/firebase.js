import { initializeApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCYfdBi_8JPIEjZxQgNayIngIwQNuniqLE",
  authDomain: "my-store-ea178.firebaseapp.com",
  projectId: "my-store-ea178",
  storageBucket: "my-store-ea178.firebasestorage.app",
  messagingSenderId: "163238125374",
  appId: "1:163238125374:web:e81b86c10726200810166f",
};

const app = getApps()[0] || initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
