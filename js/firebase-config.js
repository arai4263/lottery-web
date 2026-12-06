import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// ★ Firebaseコンソールからコピーした設定値に書き換えてください
const firebaseConfig = {
  apiKey: "AIzaSyApspBUQzT8srU9pILRmY7EypDLQSAvNIs",
  authDomain: "seihoryo-lottery-app.firebaseapp.com",
  databaseURL: "https://seihoryo-lottery-app-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "seihoryo-lottery-app",
  storageBucket: "seihoryo-lottery-app.firebasestorage.app",
  messagingSenderId: "699428483332",
  appId: "1:699428483332:web:f80d3cd888204f3e94a051",
  measurementId: "G-7597KZSLQG
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
