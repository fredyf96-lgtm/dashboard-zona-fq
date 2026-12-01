import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyAJG0NOn-QgteZ7P7equUxxQiyJI7pVRFY",
  authDomain: "zona-centro-2.firebaseapp.com",
  projectId: "zona-centro-2",
  storageBucket: "zona-centro-2.firebasestorage.app",
  messagingSenderId: "87737894236",
  appId: "1:87737894236:web:f323bf92148c081184ed99",
  measurementId: "G-MPD94CNLVC",
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
