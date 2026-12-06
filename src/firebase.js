
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCGMnBcT0a46JGiqMj1lmJ2bfHPHyi-wl4",
  authDomain: "vendora-a174e.firebaseapp.com",
  projectId: "vendora-a174e",
  storageBucket: "vendora-a174e.firebasestorage.app",
  messagingSenderId: "404108739134",
  appId: "1:404108739134:web:856d310607cbde6658076f",
  measurementId: "G-P7ZKM3EHG8"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export default app;
