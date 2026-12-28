import { sendEmailVerification } from "firebase/auth";

export const ADMIN_EMAIL = "rouni1921@gmail.com";
export const isAdmin = (user) => user?.email === ADMIN_EMAIL;
export const verify = (user) => sendEmailVerification(user);
