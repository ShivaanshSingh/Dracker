import { useCallback, useEffect, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import {
  formatFirebaseAuthError,
  getFirebaseAuth,
  isFirebaseConfigured,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
  signUpWithEmail,
} from '../lib/firebase';

export interface AuthState {
  user: User | null;
  loading: boolean;
  isConfigured: boolean;
  authError: string | null;
  isSubmitting: boolean;
  signInGoogle: () => Promise<boolean>;
  signInEmail: (email: string, password: string) => Promise<boolean>;
  signUpEmail: (email: string, password: string, displayName?: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  clearError: () => void;
}

export function useAuth(): AuthState {
  const isConfigured = isFirebaseConfigured();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(isConfigured);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(
      auth,
      (nextUser) => {
        setUser(nextUser);
        setLoading(false);
      },
      (err) => {
        setAuthError(formatFirebaseAuthError(err));
        setLoading(false);
      }
    );

    return unsubscribe;
  }, []);

  const clearError = useCallback(() => setAuthError(null), []);

  const signInGoogle = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    setIsSubmitting(true);
    try {
      await signInWithGoogle();
      return true;
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const signInEmail = useCallback(async (email: string, password: string): Promise<boolean> => {
    setAuthError(null);
    setIsSubmitting(true);
    try {
      await signInWithEmail(email, password);
      return true;
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const signUpEmail = useCallback(
    async (email: string, password: string, displayName?: string): Promise<boolean> => {
      setAuthError(null);
      setIsSubmitting(true);
      try {
        await signUpWithEmail(email, password, displayName);
        return true;
      } catch (err) {
        setAuthError(formatFirebaseAuthError(err));
        return false;
      } finally {
        setIsSubmitting(false);
      }
    },
    []
  );

  const signOut = useCallback(async () => {
    setAuthError(null);
    try {
      await signOutUser();
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    }
  }, []);

  return {
    user,
    loading,
    isConfigured,
    authError,
    isSubmitting,
    signInGoogle,
    signInEmail,
    signUpEmail,
    signOut,
    clearError,
  };
}
