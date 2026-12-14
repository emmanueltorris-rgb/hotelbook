import { useState, useCallback, useEffect } from 'react';
import { AuthContext } from './useAuth';
import { supabase } from '../utils/supabaseClient';

const clearPrivateCaches = () => {
  localStorage.removeItem('hotel_bookings');
  localStorage.removeItem('hotel_cart');
  localStorage.removeItem('user');
  localStorage.removeItem('token');
  localStorage.removeItem('jwtToken');
  sessionStorage.removeItem('hotel_bookings');
  sessionStorage.removeItem('hotel_cart');
};

async function loadProfile(authUser) {
  if (!authUser) return null;
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', authUser.id)
    .maybeSingle();

  if (error) throw error;

  const email = (authUser.email || profile?.email || '').toLowerCase();
  const role = email === 'torrisemanuel@gmail.com' ? 'admin' : (profile?.role || 'guest');

  if (profile && role === 'admin' && profile.role !== 'admin') {
    await supabase.from('profiles').update({ role: 'admin' }).eq('id', authUser.id);
  }

  return {
    uid: authUser.id,
    id: authUser.id,
    email: authUser.email || profile?.email,
    name: profile?.full_name || authUser.user_metadata?.full_name || authUser.user_metadata?.name,
    displayName: profile?.full_name || authUser.user_metadata?.full_name || authUser.user_metadata?.name,
    role,
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const applySession = useCallback(async (session) => {
    if (!session?.user) {
      setUser(null);
      clearPrivateCaches();
      setLoading(false);
      return;
    }
    try {
      const resolvedUser = await loadProfile(session.user);
      setUser(resolvedUser);
    } catch (error) {
      console.error('Unable to load Supabase profile:', error);
      setUser({ uid: session.user.id, id: session.user.id, email: session.user.email, role: 'guest' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getUser().then(({ data: { user: authUser } }) => {
      if (!mounted) return;
      if (authUser) applySession({ user: authUser });
      else {
        setUser(null);
        clearPrivateCaches();
        setLoading(false);
      }
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        setUser(null);
        clearPrivateCaches();
        setLoading(false);
      } else {
        applySession(session);
      }
    });

    return () => subscription.subscription.unsubscribe();
  }, [applySession]);

  const signIn = useCallback(async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    await applySession(data.session);
    return data;
  }, [applySession]);

  const signUp = useCallback(async (email, password, fullName) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    if (error) throw error;
    if (data.session) await applySession(data.session);
    return data;
  }, [applySession]);

  const signInWithGoogle = useCallback(async () => {
    const redirectTo = `${window.location.origin}/`;
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
    if (error) throw error;
  }, []);

  const login = useCallback(async (userData) => {
    await applySession({ user: userData });
  }, [applySession]);

  const logout = useCallback(async () => {
    setUser(null);
    clearPrivateCaches();
    await supabase.auth.signOut();
  }, []);

  const value = {
    user,
    loading,
    isAuthenticated: !!user,
    isAdmin: user?.role === 'admin',
    signIn,
    signUp,
    signInWithGoogle,
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
