import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getDatabase, ref, set, get, update, push, onValue, remove } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyCDJv6kjyTqpPjJ8eTjiPN1VFDeDPZ-_RM",
  authDomain: "mnp-gov-project.firebaseapp.com",
  databaseURL: "https://mnp-gov-project-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "mnp-gov-project",
  storageBucket: "mnp-gov-project.firebasestorage.app",
  messagingSenderId: "219231877119",
  appId: "1:219231877119:web:b4be1c0a535d7f847cd9ca",
  measurementId: "G-BWQY4XZ012"
};

export const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);
export const auth = getAuth(app);

export {
  ref, set, get, update, push, onValue, remove,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, signOut
};
