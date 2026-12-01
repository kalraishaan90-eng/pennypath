import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { getSupabase, isSupabaseConfigured } from './supabase';
import { storage } from '../storage';
import { UserProfile } from '../types';

const getRepository = () => import('../repository').then((m) => m.repository);

function readSyncDemoActive(): boolean {
  return (
    storage.getSync<string | boolean>('pp_demo_active') === 'true' ||
    storage.getSync<string | boolean>('pp_demo_active') === true ||
    storage.getSync<string | boolean>('pennypath_demo_mode') === 'true' ||
    storage.getSync<string | boolean>('pennypath_demo_mode') === true
  );
}

function readSyncDemoPersona(): 'arjun' | 'meena' | 'aarav' | null {
  const raw =
    storage.getSync<string>('pp_demo_persona') ||
    storage.getSync<string>('pennypath_demo_persona');
  return raw === 'arjun' || raw === 'meena' || raw === 'aarav' ? raw : null;
}

export interface AuthContextType {
  user: { id: string; email?: string; name?: string } | null;
  profile: UserProfile | null;
  isAuthenticated: boolean;
  isGuest: boolean;
  isDemo: boolean;
  isHydrated: boolean;
  demoPersona: 'arjun' | 'meena' | 'aarav' | null;
  isOnboarded: boolean;
  signInWithMagicLink: (email: string) => Promise<{ success: boolean; message?: string; error?: string }>;
  signInWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  signInAsGuest: () => void;
  startDemo: (personaId: 'arjun' | 'meena' | 'aarav') => Promise<void>;
  exitDemo: () => Promise<void>;
  signOut: () => Promise<void>;
  completeOnboarding: (profile: UserProfile) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

type AuthUser = { id: string; email?: string; name?: string };

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Session identity lives in IndexedDB with the rest of the app data, never in
// localStorage. These keys are excluded from backup exports.
const AUTH_USER_KEY = 'pennypath_auth_user';
const GUEST_FLAG_KEY = 'pennypath_is_guest';
const SESSION_HINT_KEY = 'pennypath_has_session';

function hasSessionHint(): boolean {
  try {
    return localStorage.getItem(SESSION_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

function setSessionHint(active: boolean): void {
  try {
    if (active) localStorage.setItem(SESSION_HINT_KEY, '1');
    else localStorage.removeItem(SESSION_HINT_KEY);
  } catch {
    // storage blocked
  }
}

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isGuest, setIsGuest] = useState<boolean>(false);
  // First-time visitors (no session hint) render LandingPage immediately on frame 1;
  // returning users wait for IndexedDB hydration so they never see a landing flash.
  const [isHydrated, setIsHydrated] = useState<boolean>(() => !hasSessionHint());

  const [isDemo, setIsDemo] = useState<boolean>(() => readSyncDemoActive());

  const [demoPersona, setDemoPersona] = useState<'arjun' | 'meena' | 'aarav' | null>(() =>
    readSyncDemoPersona()
  );

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isOnboarded, setIsOnboarded] = useState<boolean>(false);

  const loadProfile = async () => {
    const repository = await getRepository();
    const prof = await repository.getProfile();
    setProfile(prof);
    setIsOnboarded(Boolean(prof && (prof.onboarded || prof.monthlyIncome > 0)));
    setIsDemo(repository.isDemoMode());
    setDemoPersona(repository.getDemoPersona());
  };

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    // Restore the previous session from IndexedDB before deciding which screen
    // to show. If storage is blocked, the in-memory session simply starts empty.
    const hydrate = async () => {
      try {
        await storage.whenReady();
        if (cancelled) return;

        const storedUser = storage.getSync<AuthUser | null>(AUTH_USER_KEY, null);
        if (storedUser) {
          setUser(storedUser);
        }

        const guest = storage.getSync<boolean | string>(GUEST_FLAG_KEY, false);
        const isGuestActive = guest === true || guest === 'true';
        setIsGuest(isGuestActive);

        const hasStoredProfile = Boolean(storage.getSync('pennypath_active_profile', null));
        const isDemoActive = readSyncDemoActive();

        if (storedUser || isGuestActive || isDemoActive || hasStoredProfile || import.meta.env.MODE === 'test') {
          await loadProfile();
          const repository = await getRepository();
          const hasActive = Boolean(storedUser || isGuestActive || repository.isDemoMode());
          if (hasActive) setSessionHint(true);
        } else {
          setIsDemo(false);
          setDemoPersona(null);
        }
      } catch (err) {
        console.warn('[PennyPath Auth] Could not restore local session:', err);
      } finally {
        if (!cancelled) setIsHydrated(true);
      }
    };

    const scheduleHydrate =
      !hasSessionHint() &&
      typeof window !== 'undefined' &&
      window.location.pathname === '/' &&
      import.meta.env.MODE !== 'test';

    let hydrateTimer: ReturnType<typeof setTimeout> | undefined;
    if (scheduleHydrate) {
      hydrateTimer = setTimeout(() => {
        void hydrate();
      }, 2000);
    } else {
      void hydrate();
    }

    // Listen to Supabase auth state only when supabase mode is explicitly
    // enabled. The SDK is loaded on demand, so local-first builds skip it.
    void getSupabase().then((client) => {
      if (!client || cancelled) return;
      const { data: authListener } = client.auth.onAuthStateChange(async (event, session) => {
        if (session?.user) {
          const authUser: AuthUser = {
            id: session.user.id,
            email: session.user.email,
            name: session.user.user_metadata?.full_name || session.user.email?.split('@')[0],
          };
          setUser(authUser);
          setIsGuest(false);
          storage.setSync(AUTH_USER_KEY, authUser);
          storage.remove(GUEST_FLAG_KEY).catch(() => {});
        } else if (event === 'SIGNED_OUT') {
          if (!storage.getSync<boolean>(GUEST_FLAG_KEY, false) && !readSyncDemoActive()) {
            setUser(null);
            storage.remove(AUTH_USER_KEY).catch(() => {});
          }
        }
      });

      unsubscribe = () => authListener?.subscription?.unsubscribe();
    });

    return () => {
      cancelled = true;
      if (hydrateTimer) clearTimeout(hydrateTimer);
      unsubscribe?.();
    };
  }, []);

  const signInWithMagicLink = async (email: string) => {
    const client = await getSupabase();
    if (!isSupabaseConfigured || !client) {
      // Graceful local/offline mock for magic link when Supabase isn't configured or offline
      const mockUser: AuthUser = {
        id: `mock-user-${Date.now()}`,
        email,
        name: email.split('@')[0],
      };
      setUser(mockUser);
      setIsGuest(false);
      storage.setSync(AUTH_USER_KEY, mockUser);
      storage.remove(GUEST_FLAG_KEY).catch(() => {});
      return {
        success: true,
        message: 'A simulated magic link was generated (Offline/Mock Mode). You are now authenticated!',
      };
    }

    try {
      const { error } = await client.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo: window.location.origin,
        },
      });

      if (error) {
        return { success: false, error: error.message };
      }
      return { success: true, message: 'Check your email for the magic login link!' };
    } catch (err: unknown) {
      return { success: false, error: (err as Error).message || 'Failed to send magic link' };
    }
  };

  const signInWithGoogle = async () => {
    const client = await getSupabase();
    if (!isSupabaseConfigured || !client) {
      const mockUser: AuthUser = {
        id: `google-user-${Date.now()}`,
        email: 'user@google.com',
        name: 'Google User',
      };
      setUser(mockUser);
      setIsGuest(false);
      storage.setSync(AUTH_USER_KEY, mockUser);
      storage.remove(GUEST_FLAG_KEY).catch(() => {});
      return { success: true };
    }

    try {
      const { error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        },
      });

      if (error) {
        return { success: false, error: error.message };
      }
      return { success: true };
    } catch (err: unknown) {
      return { success: false, error: (err as Error).message || 'Google sign in failed' };
    }
  };

  const signInAsGuest = () => {
    const guestUser: AuthUser = {
      id: `guest-${Date.now()}`,
      name: 'Guest Explorer',
    };
    setUser(guestUser);
    setIsGuest(true);
    setSessionHint(true);
    storage.setSync(AUTH_USER_KEY, guestUser);
    storage.setSync(GUEST_FLAG_KEY, true);
  };

  const startDemo = async (personaId: 'arjun' | 'meena' | 'aarav') => {
    const repository = await getRepository();
    const demoProf = await repository.seedPersona(personaId);
    const demoUser: AuthUser = {
      id: `demo-${personaId}`,
      name: demoProf.name,
      email: `${personaId}@pennypath.demo`,
    };
    setUser(demoUser);
    setIsDemo(true);
    setDemoPersona(personaId);
    setIsGuest(false);
    setProfile(demoProf);
    setIsOnboarded(true);
    setSessionHint(true);
    storage.setSync(AUTH_USER_KEY, demoUser);
    storage.remove(GUEST_FLAG_KEY).catch(() => {});
  };

  const exitDemo = async () => {
    const repository = await getRepository();
    await repository.exitDemo();
    setIsDemo(false);
    setDemoPersona(null);
    setSessionHint(false);
    await storage.remove('pp_demo_active');
    await storage.remove('pennypath_demo_mode');
    await storage.remove('pp_demo_persona');
    await storage.remove('pennypath_demo_persona');
    await loadProfile();
  };

  const signOut = async () => {
    const client = await getSupabase();
    if (client) {
      await client.auth.signOut();
    }
    setUser(null);
    setIsGuest(false);
    setIsDemo(false);
    setDemoPersona(null);
    setProfile(null);
    setIsOnboarded(false);
    setSessionHint(false);
    await storage.remove(AUTH_USER_KEY);
    await storage.remove(GUEST_FLAG_KEY);
    const repository = await getRepository();
    await repository.resetSeedData();
  };

  const completeOnboarding = async (newProfile: UserProfile) => {
    const saved = { ...newProfile, onboarded: true };
    const repository = await getRepository();
    await repository.saveProfile(saved);
    setProfile(saved);
    setIsOnboarded(true);
    setSessionHint(true);
  };

  const refreshProfile = async () => {
    await loadProfile();
  };

  const isAuthenticated = Boolean(user || isGuest || isDemo);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        isAuthenticated,
        isGuest,
        isDemo,
        isHydrated,
        demoPersona,
        isOnboarded,
        signInWithMagicLink,
        signInWithGoogle,
        signInAsGuest,
        startDemo,
        exitDemo,
        signOut,
        completeOnboarding,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
