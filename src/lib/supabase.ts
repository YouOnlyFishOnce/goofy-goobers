import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { env } from './env';
import { authStorage } from './storage';

// A placeholder keeps the client constructible so the app can render a setup
// notice instead of crashing when env vars are missing.
export const supabase = createClient(
  env.isSupabaseConfigured ? env.supabaseUrl : 'https://not-configured.supabase.co',
  env.isSupabaseConfigured ? env.supabaseKey : 'not-configured',
  {
    auth: {
      storage: authStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: Platform.OS === 'web',
    },
  },
);

if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}
