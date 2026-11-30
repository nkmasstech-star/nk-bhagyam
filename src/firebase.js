// Firebase (web SDK) for the live Community, profiles and Voting. Config values are public identifiers, not secrets.
// Project: malabar-results (nkmasstech@gmail.com)
import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth, signInWithCredential, GoogleAuthProvider, signOut } from 'firebase/auth';

export const app = initializeApp({
  apiKey: 'AIzaSyC7jbvJancYbKhfPpJAY5oKmL29tTZ2LsY', authDomain: 'malabar-results.firebaseapp.com', projectId: 'malabar-results',
  storageBucket: 'malabar-results.firebasestorage.app', messagingSenderId: '946784364439', appId: '1:946784364439:web:2134e0f5fd2d19269d46d2',
});
export const db = getFirestore(app);
export const auth = getAuth(app);
// signs the web SDK in with the Google token the phone already got, so Firestore knows who is writing
export async function webSignIn(idToken, accessToken) {
  const r = await signInWithCredential(auth, GoogleAuthProvider.credential(idToken || null, accessToken || null));
  return r.user;
}
export const webSignOut = () => signOut(auth).catch(() => {});
