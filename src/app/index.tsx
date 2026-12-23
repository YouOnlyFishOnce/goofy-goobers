import { Redirect } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, ErrorText, Field, Loading, Screen } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { env } from '@/lib/env';
import { supabase } from '@/lib/supabase';
import { colors, radius, space } from '@/theme';

type Mode = 'sign-in' | 'sign-up';

export default function Welcome() {
  const { session, loading } = useAuth();
  const [mode, setMode] = useState<Mode>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (loading) return <Loading />;
  if (session) return <Redirect href="/home" />;

  const submit = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === 'sign-in') {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (signInError) throw signInError;
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: displayName.trim() || undefined } },
        });
        if (signUpError) throw signUpError;
        if (!data.session) setNotice('Check your email to confirm your account, then sign in.');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const canSubmit = env.isSupabaseConfigured && email.includes('@') && password.length >= 6;

  return (
    <Screen edges={['top', 'bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.hero}>
            <Text style={styles.logo}>🤪</Text>
            <Text style={styles.title}>Goofy Goobers</Text>
            <Text style={styles.tagline}>Do goofy things. Get vouched for. Make friends.</Text>
          </View>

          <View style={styles.form}>
            {!env.isSupabaseConfigured ? (
              <View style={styles.setup}>
                <Text style={styles.setupTitle}>Supabase isn't configured</Text>
                <Text style={styles.setupBody}>
                  Copy .env.example to .env and set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
                  then restart Expo.
                </Text>
              </View>
            ) : null}

            <View style={styles.tabs} role="tablist">
              {(['sign-in', 'sign-up'] as const).map((m) => (
                <Pressable
                  key={m}
                  role="tab"
                  aria-selected={mode === m}
                  onPress={() => setMode(m)}
                  style={[styles.tab, mode === m && styles.tabActive]}
                >
                  <Text style={[styles.tabText, mode === m && styles.tabTextActive]}>
                    {m === 'sign-in' ? 'Sign in' : 'Create account'}
                  </Text>
                </Pressable>
              ))}
            </View>

            {mode === 'sign-up' ? (
              <Field
                label="Display name"
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="Captain Goober"
                maxLength={40}
              />
            ) : null}
            <Field
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
            />
            <Field
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="At least 6 characters"
              secureTextEntry
              autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
              textContentType={mode === 'sign-in' ? 'password' : 'newPassword'}
              onSubmitEditing={canSubmit ? submit : undefined}
            />
            <ErrorText message={error} />
            {notice ? <Text style={styles.notice}>{notice}</Text> : null}
            <Button
              title={mode === 'sign-in' ? 'Sign in' : 'Create account'}
              onPress={submit}
              loading={busy}
              disabled={!canSubmit}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', padding: space.xl, gap: space.xxl, maxWidth: 480, width: '100%', alignSelf: 'center' },
  hero: { alignItems: 'center', gap: space.sm },
  logo: { fontSize: 72 },
  title: { fontSize: 44, fontWeight: '900', color: colors.primary, letterSpacing: -1, textAlign: 'center' },
  tagline: { fontSize: 16, color: colors.muted, textAlign: 'center' },
  form: { gap: space.lg },
  tabs: { flexDirection: 'row', backgroundColor: colors.accentSoft, borderRadius: radius.pill, padding: 4 },
  tab: { flex: 1, paddingVertical: space.sm, borderRadius: radius.pill, alignItems: 'center' },
  tabActive: { backgroundColor: colors.surface },
  tabText: { fontWeight: '800', color: colors.accent },
  tabTextActive: { color: colors.ink },
  notice: { color: colors.success, fontWeight: '600' },
  setup: { backgroundColor: colors.warningSoft, borderRadius: radius.md, padding: space.lg, gap: space.xs },
  setupTitle: { fontWeight: '800', color: colors.warning },
  setupBody: { color: colors.ink },
});
