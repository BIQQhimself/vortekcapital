import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { useNavigate } from 'react-router-dom';

interface Profile {
  id: string;
  email: string;
  phone: string | null;
  full_name: string | null;
  balance: number;
  investment_returns: number;
  referral_code: string | null;
  bonus_code: string | null;
  referred_by: string | null;
  password_reset_required: boolean;
  created_at: string;
  updated_at: string;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  isAdmin: boolean;
  isModerator: boolean;
  isLoading: boolean;
  signUp: (email: string, password: string, fullName: string, phone?: string, referralCode?: string) => Promise<{ error: any }>;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isModerator, setIsModerator] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const fetchProfile = async (userId: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    
    if (data && !error) {
      setProfile(data as Profile);
    }
  };

  const checkAdminRole = async (userId: string) => {
    try {
      // Check admin role
      const { data: adminData, error: adminError } = await supabase.rpc('has_role', {
        _user_id: userId,
        _role: 'admin'
      });
      
      if (adminError) {
        console.log('Admin role check skipped:', adminError.message);
        setIsAdmin(false);
      } else {
        setIsAdmin(adminData === true);
      }

      // Check moderator role
      const { data: modData, error: modError } = await supabase.rpc('has_role', {
        _user_id: userId,
        _role: 'moderator'
      });
      
      if (modError) {
        console.log('Moderator role check skipped:', modError.message);
        setIsModerator(false);
      } else {
        setIsModerator(modData === true);
      }
    } catch (err) {
      console.log('Role check failed, defaulting to false');
      setIsAdmin(false);
      setIsModerator(false);
    }
  };

  const refreshProfile = async () => {
    if (user) {
      await fetchProfile(user.id);
    }
  };

  useEffect(() => {
    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        
        if (session?.user) {
          // Defer Supabase calls with setTimeout
          setTimeout(() => {
            fetchProfile(session.user.id);
            checkAdminRole(session.user.id);
          }, 0);
        } else {
          setProfile(null);
          setIsAdmin(false);
          setIsModerator(false);
        }
        setIsLoading(false);
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      
      if (session?.user) {
        fetchProfile(session.user.id);
        checkAdminRole(session.user.id);
      }
      setIsLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signUp = async (
    email: string, 
    password: string, 
    fullName: string, 
    phone?: string, 
    referralCode?: string
  ) => {
    const redirectUrl = `${window.location.origin}/`;
    
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: {
          full_name: fullName,
          phone: phone || null,
          referral_code: referralCode || null,
        }
      }
    });
    return { error };
  };

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    
    // Log login activity on successful login
    if (!error && data.user) {
      try {
        await supabase.from('activity_logs').insert({
          user_id: data.user.id,
          action_type: 'login',
          description: `User logged in from ${navigator.userAgent.includes('Mobile') ? 'mobile' : 'desktop'} device`,
          metadata: {
            user_agent: navigator.userAgent,
            platform: navigator.platform,
            timestamp: new Date().toISOString()
          }
        });
      } catch (logError) {
        console.error('Failed to log login activity:', logError);
      }
    }
    
    return { error };
  };

  const signOut = async () => {
    // Log logout activity before signing out
    if (user) {
      try {
        await supabase.from('activity_logs').insert({
          user_id: user.id,
          action_type: 'logout',
          description: 'User logged out',
          metadata: { timestamp: new Date().toISOString() }
        });
      } catch (logError) {
        console.error('Failed to log logout activity:', logError);
      }
    }
    
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setProfile(null);
    setIsAdmin(false);
    setIsModerator(false);
  };

  return (
    <AuthContext.Provider value={{
      user,
      session,
      profile,
      isAdmin,
      isModerator,
      isLoading,
      signUp,
      signIn,
      signOut,
      refreshProfile,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
