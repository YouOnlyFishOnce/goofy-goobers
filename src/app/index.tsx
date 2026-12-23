import { Redirect } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { StarMark } from '@/components/StarMark';
import { Button, ErrorText, Field, Loading, Meta, Screen } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { env } from '@/lib/env';
import { supabase } from '@/lib/supabase';
import { colors, fonts, radius, space } from '@/theme';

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
            <View style={styles.marks}>
              <StarMark size={40} />
              <StarMark size={40} />
            </View>
            <View style={styles.metaRow}>
              <Meta label="Do" value="Goofy things" />
              <Meta label="Get" value="Vouched for" />
              <Meta label="Make" value="Friends" />
            </View>
            <View>
              <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>
                goofy
              </Text>
              <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>
                goobers
              </Text>
            </View>
            <View style={styles.field}>
              <Text style={styles.fieldLine}>Small dares, done in public.</Text>
              <Text style={styles.fieldMeta}>Someone scans your code - you both score.</Text>
            </View>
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
  content: { flexGrow: 1, padding: space.xl, gap: space.xl, maxWidth: 480, width: '100%', alignSelf: 'center' },
  hero: { gap: space.lg },
  marks: { flexDirection: 'row', justifyContent: 'space-between' },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between' },
  title: { ...fonts.display, fontSize: 92, lineHeight: 96, marginBottom: -8 },
  field: { backgroundColor: colors.primary, padding: space.lg, paddingTop: space.xxl, gap: 4 },
  fieldLine: { color: colors.onPrimary, fontSize: 17, fontWeight: '700' },
  fieldMeta: { color: colors.onPrimary, fontSize: 13, opacity: 0.85 },
  form: { gap: space.lg },
  tabs: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.ink },
  tab: { flex: 1, paddingVertical: space.md, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent', marginBottom: -1 },
  tabActive: { borderBottomColor: colors.ink },
  tabText: { fontWeight: '600', color: colors.muted },
  tabTextActive: { color: colors.ink },
  notice: { color: colors.success, fontWeight: '600' },
  setup: { backgroundColor: colors.warningSoft, borderRadius: radius.sm, padding: space.lg, gap: space.xs },
  setupTitle: { fontWeight: '700', color: colors.warning },
  setupBody: { color: colors.ink },
});
