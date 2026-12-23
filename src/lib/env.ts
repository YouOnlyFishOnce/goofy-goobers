const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const env = {
  supabaseUrl,
  supabaseKey,
  isSupabaseConfigured: supabaseUrl.length > 0 && supabaseKey.length > 0,
  webUrl: (process.env.EXPO_PUBLIC_WEB_URL ?? 'http://localhost:8081').replace(/\/+$/, ''),
  iosAppUrl: process.env.EXPO_PUBLIC_IOS_APP_URL ?? '',
  androidAppUrl: process.env.EXPO_PUBLIC_ANDROID_APP_URL ?? '',
};
