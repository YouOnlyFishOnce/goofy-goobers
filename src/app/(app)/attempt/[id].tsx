import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { AttemptPhoto } from '@/components/AttemptPhoto';
import { FriendAction } from '@/components/FriendAction';
import { Avatar, Badge, Button, Card, ErrorText, Loading, Meta } from '@/components/ui';
import { abandonAttempt, getAttempt, getAttemptQr, setAttemptTogether } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { timeAgo } from '@/lib/format';
import { completionUrl } from '@/lib/qr';
import type { AttemptWithDetails } from '@/lib/types';
import { colors, displayFont, fonts, space } from '@/theme';

const POLL_MS = 3000;

export default function AttemptScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useMe();
  const [attempt, setAttempt] = useState<AttemptWithDetails | null>(null);
  const [qr, setQr] = useState<{ token: string; expires_at: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDrop, setConfirmDrop] = useState(false);
  const [busy, setBusy] = useState(false);

  const isMine = attempt?.user_id === userId;
  const live = isMine && attempt?.status === 'in_progress';

  const loadAttempt = useCallback(async () => {
    try {
      setAttempt(await getAttempt(id));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [id]);

  const loadQr = useCallback(async () => {
    try {
      setQr(await getAttemptQr(id));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [id]);

  useEffect(() => {
    loadAttempt();
  }, [loadAttempt]);

  useEffect(() => {
    if (live) loadQr();
  }, [live, loadQr]);

  // Watch for the scan to land, and rotate the code before it expires.
  useEffect(() => {
    if (!live) return;
    const timer = setInterval(() => {
      loadAttempt();
      if (qr && new Date(qr.expires_at).getTime() - Date.now() < 2 * 60 * 1000) loadQr();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [live, qr, loadAttempt, loadQr]);

  if (!attempt) return error ? <ErrorText message={error} /> : <Loading />;

  const category = attempt.objective.category_info;
  const other = isMine ? attempt.scanner : attempt.doer;

  const toggleTogether = async (value: boolean) => {
    setAttempt({ ...attempt, together_requested: value });
    try {
      await setAttemptTogether(attempt.id, value);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      loadAttempt();
    }
  };

  const drop = async () => {
    setBusy(true);
    try {
      await abandonAttempt(attempt.id);
      router.navigate('/go');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const myPoints = isMine ? attempt.doer_points : attempt.scanner_id === userId ? attempt.scanner_points : null;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <View style={styles.metaRow}>
          <Meta label="Goober" value={isMine ? 'You' : (attempt.doer?.display_name ?? '')} />
          <Meta label="Started" value={timeAgo(attempt.started_at)} />
          <Meta label="Category" value={category?.name ?? attempt.objective.category} />
        </View>
        <Text style={styles.title}>{attempt.objective.title}</Text>
        {attempt.status === 'in_progress' ? <Badge label="In progress" /> : null}
        {attempt.status === 'abandoned' ? <Badge label="Dropped" tone="warning" /> : null}
      </View>

      <ErrorText message={error} />

      {live ? (
        <>
          <Card style={styles.qrCard}>
            <Text style={styles.cardTitle}>Have someone scan this</Text>
            <View style={styles.qr}>
              {qr ? <QRCode value={completionUrl(qr.token)} size={220} color={colors.accent} backgroundColor={colors.surface} /> : <Loading />}
            </View>
            <Text style={styles.hint}>
              A goober scans it from the Go tab. Anyone else can use their phone camera and confirm on the web.
            </Text>
            {qr ? <Text style={styles.expiry}>Code refreshes automatically · expires {new Date(qr.expires_at).toLocaleTimeString()}</Text> : null}
          </Card>

          <Card style={styles.togetherCard}>
            <View style={styles.flex}>
              <Text style={styles.cardTitle}>We did it together</Text>
              <Text style={[styles.hint, styles.leftAligned]}>If your scanner confirms too, you both get the same points.</Text>
            </View>
            <Switch
              value={attempt.together_requested}
              onValueChange={toggleTogether}
              trackColor={{ true: colors.primary, false: colors.border }}
            />
          </Card>

          {confirmDrop ? (
            <View style={styles.row}>
              <Button title="Keep going" variant="secondary" style={styles.flex} onPress={() => setConfirmDrop(false)} />
              <Button title="Drop it" variant="danger" style={styles.flex} loading={busy} onPress={drop} />
            </View>
          ) : (
            <Button title="Drop this objective" variant="ghost" onPress={() => setConfirmDrop(true)} />
          )}
        </>
      ) : null}

      {attempt.status === 'completed' ? (
        <Card style={styles.done}>
          <Text style={styles.doneTitle}>completed</Text>
          {myPoints ? <Text style={styles.donePoints}>+{myPoints} points{isMine ? '' : ' for you'}</Text> : null}
          <Text style={[styles.hint, styles.doneHint]}>
            {attempt.completion_mode === 'together'
              ? `Done together with ${attempt.scanner?.display_name ?? 'a goober'}. Same points for both.`
              : attempt.completion_mode === 'goober'
                ? `Vouched by ${attempt.scanner?.display_name ?? 'a goober'}, who earned ${attempt.scanner_points} points.`
                : 'Vouched by someone who is not on Goofy Goobers yet. Base points earned.'}
          </Text>
          {attempt.completed_at ? <Text style={[styles.expiry, styles.doneHint]}>{timeAgo(attempt.completed_at)}</Text> : null}
        </Card>
      ) : null}

      <AttemptPhoto attempt={attempt} isMine={isMine} onChange={(photo_path) => setAttempt({ ...attempt, photo_path })} />

      {attempt.status === 'completed' && other && other.id !== userId && (isMine || attempt.scanner_id === userId) ? (
        <Card style={styles.otherCard}>
          <View style={styles.otherRow}>
            <Avatar emoji={other.avatar_emoji} />
            <View style={styles.flex}>
              <Text style={styles.cardTitle}>{other.display_name}</Text>
              <Text style={[styles.hint, styles.leftAligned]}>@{other.username}</Text>
            </View>
            <Button title="Stats" variant="ghost" onPress={() => router.push(`/user/${other.id}`)} />
          </View>
          <FriendAction meId={userId} otherId={other.id} otherName={other.display_name} />
        </Card>
      ) : null}

      {!isMine && attempt.status === 'in_progress' ? (
        <Card>
          <Text style={styles.hint}>
            {attempt.doer?.display_name} is working on this. Ask them to show their code and scan it from the Go tab.
          </Text>
        </Card>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl * 2, maxWidth: 640, width: '100%', alignSelf: 'center' },
  hero: { gap: space.md, paddingTop: space.md },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between' },
  title: { ...fonts.display, fontSize: 48, lineHeight: 54, textTransform: 'lowercase' },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
  hint: { color: colors.muted, fontSize: 14, textAlign: 'center' },
  leftAligned: { textAlign: 'left' },
  expiry: { color: colors.muted, fontSize: 12, textAlign: 'center' },
  qrCard: { alignItems: 'center', gap: space.md },
  qr: { padding: space.md, borderWidth: 1, borderColor: colors.accent, minHeight: 252, minWidth: 252, alignItems: 'center', justifyContent: 'center' },
  togetherCard: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  row: { flexDirection: 'row', gap: space.md },
  done: {
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  doneTitle: { fontFamily: displayFont, fontSize: 44, lineHeight: 50, color: colors.onPrimary },
  donePoints: { fontSize: 18, fontWeight: '700', color: colors.onPrimary },
  doneHint: { color: colors.onPrimary, opacity: 0.85 },
  otherCard: { gap: space.md },
  otherRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
