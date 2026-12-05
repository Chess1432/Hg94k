import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from '../lib/firebase';
import { OperationType, handleFirestoreError } from '../lib/firestoreError';
import { sanitizeText } from '../domain/domainLogic';
import type { UserProfile, UserRole } from '../domain/types';

const BOOTSTRAP_OWNER_EMAIL = 'tassanaitongyong99@gmail.com';

interface RegistrationMeta {
  displayName?: string;
  company?: string;
  phone?: string;
}

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  verifiedRole: UserRole;
  weakAdminPasswordWarning: boolean;
  loading: boolean;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (params: {
    email: string;
    password: string;
    displayName: string;
    company?: string;
    phone?: string;
  }) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [verifiedRole, setVerifiedRole] = useState<UserRole>('customer');
  const [weakAdminPasswordWarning, setWeakAdminPasswordWarning] = useState(false);
  const [loading, setLoading] = useState(true);

  const inFlightSyncRef = useRef<Map<string, Promise<void>>>(new Map());
  const pendingRegMetaRef = useRef<Map<string, RegistrationMeta>>(new Map());

  const syncUserProfileAndRole = useCallback(async (user: User, extra?: RegistrationMeta) => {
    const existingSync = inFlightSyncRef.current.get(user.uid);
    if (existingSync) {
      return existingSync;
    }

    const syncPromise = (async () => {
      const path = `users/${user.uid}`;
      const userRef = doc(db, 'users', user.uid);
      const emailKey = (user.email || '').toLowerCase();
      const regMeta = extra || pendingRegMetaRef.current.get(emailKey);
      if (emailKey) {
        pendingRegMetaRef.current.delete(emailKey);
      }

      let loadedProfile: UserProfile | null = null;
      let snapExists = false;

      try {
        const snap = await getDoc(userRef);
        snapExists = snap.exists();
        if (snapExists) {
          loadedProfile = snap.data() as UserProfile;
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, path);
      }

      if (!snapExists) {
        const isVerifiedOwner =
          emailKey === BOOTSTRAP_OWNER_EMAIL && user.emailVerified === true;
        const initialRole: UserRole = isVerifiedOwner ? 'admin' : 'customer';

        const safeDisplayName =
          sanitizeText(regMeta?.displayName || '', 100) ||
          sanitizeText(user.displayName || '', 100) ||
          sanitizeText((user.email || '').split('@')[0] || '', 100) ||
          'สมาชิก HG94K';

        const newProfile: UserProfile = {
          uid: user.uid,
          email: sanitizeText(user.email || '', 160),
          displayName: safeDisplayName,
          company: sanitizeText(regMeta?.company || '', 120),
          phone: sanitizeText(regMeta?.phone || '', 30),
          role: initialRole,
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        try {
          await setDoc(userRef, newProfile);
          loadedProfile = { ...newProfile };
        } catch (error) {
          // If another tab created the profile between getDoc and setDoc, read it back cleanly
          try {
            const retrySnap = await getDoc(userRef);
            if (retrySnap.exists()) {
              loadedProfile = retrySnap.data() as UserProfile;
            } else {
              handleFirestoreError(error, OperationType.CREATE, path);
            }
          } catch {
            handleFirestoreError(error, OperationType.CREATE, path);
          }
        }
      }

      // Re-verify role on backend via Firebase ID token (never trust frontend claims alone)
      let backendRole: UserRole = loadedProfile?.role === 'admin' ? 'admin' : 'customer';
      let weakWarn = false;
      try {
        const idToken = await user.getIdToken();
        const resp = await fetch('/api/auth/verify-role', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
        });
        if (resp.ok) {
          const data = (await resp.json()) as {
            verifiedRole?: UserRole;
            weakAdminPasswordWarning?: boolean;
          };
          if (data.verifiedRole === 'admin' || loadedProfile?.role === 'admin') {
            backendRole = 'admin';
          }
          weakWarn = Boolean(data.weakAdminPasswordWarning);
        }
      } catch {
        // Non-fatal if network check fails; Firestore security rules still enforce strict RBAC
      }

      setProfile(loadedProfile);
      setVerifiedRole(backendRole);
      setWeakAdminPasswordWarning(weakWarn);
    })();

    inFlightSyncRef.current.set(user.uid, syncPromise);
    try {
      await syncPromise;
    } finally {
      inFlightSyncRef.current.delete(user.uid);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          await syncUserProfileAndRole(user);
        } catch (err) {
          console.error(err);
        }
      } else {
        setProfile(null);
        setVerifiedRole('customer');
        setWeakAdminPasswordWarning(false);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [syncUserProfileAndRole]);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    await syncUserProfileAndRole(cred.user);
  }, [syncUserProfileAndRole]);

  const registerWithEmail = useCallback(
    async (params: {
      email: string;
      password: string;
      displayName: string;
      company?: string;
      phone?: string;
    }) => {
      const normalizedEmail = params.email.trim().toLowerCase();
      const cleanName = sanitizeText(params.displayName, 100);
      pendingRegMetaRef.current.set(normalizedEmail, {
        displayName: cleanName,
        company: params.company,
        phone: params.phone,
      });

      try {
        const cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
        if (cleanName) {
          await updateProfile(cred.user, { displayName: cleanName });
        }
        await syncUserProfileAndRole(cred.user, {
          displayName: cleanName,
          company: params.company,
          phone: params.phone,
        });
      } catch (err) {
        pendingRegMetaRef.current.delete(normalizedEmail);
        throw err;
      }
    },
    [syncUserProfileAndRole]
  );

  const loginWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    await syncUserProfileAndRole(cred.user);
  }, [syncUserProfileAndRole]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setVerifiedRole('customer');
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      await syncUserProfileAndRole(auth.currentUser);
    }
  }, [syncUserProfileAndRole]);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        verifiedRole,
        weakAdminPasswordWarning,
        loading,
        loginWithEmail,
        registerWithEmail,
        loginWithGoogle,
        logout,
        requestPasswordReset,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
