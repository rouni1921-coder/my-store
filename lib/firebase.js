import { initializeApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
import { firebaseConfig } from "./config";
import { setAuth } from "./data";

const app = getApps()[0] || initializeApp(firebaseConfig);

export const auth = getAuth(app);
setAuth(auth);
