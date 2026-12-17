import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export interface CloudUserAccountPayload {
  fullName: string;
  email: string;
  phone: string;
  authProvider: 'email' | 'google';
  hasSelfie: boolean;
  hasIdDocument: boolean;
  acceptedTerms: boolean;
  reviewStatus: 'none' | 'under_review' | 'verified';
}

export async function signInWithGooglePopup(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutFirebaseUser(): Promise<void> {
  await signOut(auth);
}

export { onAuthStateChanged, type User };

export async function syncFirebaseUserAccount(
  user: User,
  payload: CloudUserAccountPayload
): Promise<void> {
  if (!user.uid) return;
  const userDocPath = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userDocPath);
  }

  const sanitizedName = (payload.fullName || user.displayName || user.email?.split('@')[0] || 'GeoPulse User').slice(0, 120);
  const sanitizedEmail = (payload.email || user.email || '').slice(0, 200);
  const sanitizedPhone = (payload.phone || user.phoneNumber || '').slice(0, 40);
  const safeReviewStatus: 'none' | 'under_review' =
    payload.reviewStatus === 'under_review' ? 'under_review' : 'none';

  if (!existingSnap.exists()) {
    try {
      await setDoc(ref, {
        uid: user.uid,
        fullName: sanitizedName,
        email: sanitizedEmail,
        phone: sanitizedPhone,
        authProvider: payload.authProvider,
        hasSelfie: payload.hasSelfie,
        hasIdDocument: payload.hasIdDocument,
        acceptedTerms: payload.acceptedTerms,
        reviewStatus: safeReviewStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userDocPath);
    }
  } else {
    const existingData = existingSnap.data();
    if (existingData?.reviewStatus === 'verified') {
      return;
    }
    try {
      await updateDoc(ref, {
        fullName: sanitizedName,
        phone: sanitizedPhone,
        authProvider: payload.authProvider,
        hasSelfie: payload.hasSelfie,
        hasIdDocument: payload.hasIdDocument,
        acceptedTerms: payload.acceptedTerms,
        reviewStatus: safeReviewStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, userDocPath);
    }
  }
}
