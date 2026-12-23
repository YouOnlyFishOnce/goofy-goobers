import { Link, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { FriendAction } from '@/components/FriendAction';
import { StarMark } from '@/components/StarMark';
import { Avatar, Button, Card, Empty, ErrorText, Loading, Screen } from '@/components/ui';
import { completeAsGoober, completeAsGuest, getPublicAttempt } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { env } from '@/lib/env';
import type { CompletionResult, PublicAttempt } from '@/lib/types';
import { colors, displayFont, space } from '@/theme';

// Landing page for a doer's QR code. Phone cameras open it on the web (guest
// confirm plus a download prompt); the in-app scanner routes here signed in.
export default function CompletionLanding() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const { session, loading: authLoading } = useAuth();
  const [attempt, setAttempt] = useState<PublicAttempt | null | undefined>(undefined);
  const [together, setTogether] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CompletionResult | null>(null);

  const userId = session?.user.id;

  useEffect(() => {
    if (!env.isSupabaseConfigured) {
      setAttempt(null);
      return;
    }
    getPublicAttempt(token)
      .then(setAttempt)
      .catch((e) => {
        setError(e instanceof Error ? e.message : String(e));
        setAttempt(null);
      });
  }, [token]);

  const confirm = async () => {
    if (!attempt) return;
    setBusy(true);
    setError(null);
    try {
      setResult(
        session ? await completeAsGoober(token, attempt.together_requested && together) : await completeAsGuest(token),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  if (attempt === undefined || authLoading) return <Loading />;

  const name = attempt?.doer_display_name ?? 'Your goober';

  return (
    <Screen edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.brandRow}>
          <StarMark size={22} />
          <Text style={styles.brand}>goofy goobers</Text>
          <StarMark size={22} />
        </View>

        {result ? (
          <Card style={styles.done}>
            <Text style={styles.doneTitle}>vouched</Text>
            <Text style={styles.body}>
              {result.mode === 'web'
                ? `${name} earned ${result.doer_points} points thanks to you.`
                : result.mode === 'together'
                  ? `You both earned ${result.doer_points} points for doing it together.`
                  : `${name} earned ${result.doer_points} points and you earned ${result.scanner_points}.`}
            </Text>
            {userId ? (
              <>
                <FriendAction meId={userId} otherId={result.doer_id} otherName={name} />
                <Button title="Back to the app" variant="ghost" onPress={() => router.replace('/home')} />
              </>
            ) : null}
          </Card>
        ) : !attempt ? (
          <Empty
            title="This code isn't active"
            body="It was already used, the objective was dropped, or the link is wrong."
          />
        ) : attempt.is_expired ? (
          <Empty title="This code expired" body={`Ask ${name} to open their code again for a fresh one.`} />
        ) : attempt.doer_id === userId ? (
          <Empty title="That's your own code" body="Someone else has to scan it to vouch for you." />
        ) : (
          <Card style={styles.card}>
            <Avatar emoji={attempt.doer_avatar_emoji} size={72} />
            <Text style={styles.ask}>{name} says they did:</Text>
            <View style={styles.objective}>
              <View style={styles.flex}>
                <Text style={styles.objectiveTitle}>{attempt.objective_title}</Text>
                <Text style={styles.objectiveMeta}>
                  {attempt.category_name} · {attempt.base_points} base pts
                </Text>
              </View>
            </View>
            {attempt.objective_description ? <Text style={styles.body}>{attempt.objective_description}</Text> : null}

            {session && attempt.together_requested ? (
              <View style={styles.togetherRow}>
                <View style={styles.flex}>
                  <Text style={styles.togetherTitle}>We did it together</Text>
                  <Text style={styles.small}>{name} says you did this together. Same points for both.</Text>
                </View>
                <Switch value={together} onValueChange={setTogether} trackColor={{ true: colors.primary, false: colors.border }} />
              </View>
            ) : null}

            <ErrorText message={error} />
            <Button title={`Yes, I vouch for ${name}`} onPress={confirm} loading={busy} style={styles.stretch} />
            <Text style={styles.small}>Only vouch if you actually saw it happen.</Text>
          </Card>
        )}

        {!session ? <DownloadPrompt token={token} /> : null}
        {session && !result ? (
          <Button
            title="Back to the app"
            variant="ghost"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))}
          />
        ) : null}
      </ScrollView>
    </Screen>
  );
}

function DownloadPrompt({ token }: { token: string }) {
  const storeUrl = Platform.OS === 'android' ? env.androidAppUrl : env.iosAppUrl;
  return (
    <Card style={styles.download}>
      <Text style={styles.downloadTitle}>Get Goofy Goobers</Text>
      <Text style={styles.body}>
        Scanning with the app earns you points too, and the person you vouch for gets a bonus. Do goofy objectives, get
        vouched for, make friends.
      </Text>
      {storeUrl ? <Button title="Download the app" onPress={() => Linking.openURL(storeUrl)} style={styles.stretch} /> : null}
      {Platform.OS === 'web' ? (
        <Button
          title="I have the app: open this code there"
          variant="secondary"
          onPress={() => Linking.openURL(`goofygoobers://c/${token}`)}
          style={styles.stretch}
        />
      ) : null}
      <Link href="/" style={styles.link}>
        Sign in or create an account
      </Link>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  stretch: { alignSelf: 'stretch' },
  content: { padding: space.lg, gap: space.lg, maxWidth: 520, width: '100%', alignSelf: 'center' },
  brandRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.md },
  brand: { fontFamily: displayFont, fontSize: 36, lineHeight: 42, color: colors.primary },
  card: { alignItems: 'center', gap: space.md },
  ask: { fontSize: 15, fontWeight: '600', color: colors.ink },
  objective: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    alignSelf: 'stretch',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.ink,
    paddingVertical: space.md,
  },
  objectiveTitle: { fontFamily: displayFont, fontSize: 30, lineHeight: 36, color: colors.primary, textTransform: 'lowercase' },
  objectiveMeta: { color: colors.muted, marginTop: 2 },
  body: { fontSize: 15, color: colors.ink, textAlign: 'center' },
  small: { fontSize: 13, color: colors.muted, textAlign: 'center' },
  togetherRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, alignSelf: 'stretch' },
  togetherTitle: { fontWeight: '700', color: colors.ink },
  done: { alignItems: 'center', gap: space.md, paddingTop: space.xl, borderTopWidth: 3, borderTopColor: colors.primary },
  doneTitle: { fontFamily: displayFont, fontSize: 56, lineHeight: 62, color: colors.primary },
  download: { gap: space.md, alignItems: 'center' },
  downloadTitle: { fontFamily: displayFont, fontSize: 28, lineHeight: 34, color: colors.ink, textTransform: 'lowercase' },
  link: { color: colors.accent, fontWeight: '600', fontSize: 15, paddingVertical: space.sm, textDecorationLine: 'underline' },
});
