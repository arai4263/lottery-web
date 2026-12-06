import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// ★ Firebaseコンソールからコピーした設定値に書き換えてください
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "seihoryo-lottery-app.firebaseapp.com",
  projectId: "seihoryo-lottery-app",
  storageBucket: "seihoryo-lottery-app.firebasestorage.app",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
