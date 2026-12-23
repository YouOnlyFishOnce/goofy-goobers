import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';

import { Button, ErrorText } from '@/components/ui';
import { addAttemptPhoto, removeAttemptPhoto, usePhotoUrl } from '@/lib/photos';
import type { Attempt } from '@/lib/types';
import { colors, space } from '@/theme';

type Props = {
  attempt: Pick<Attempt, 'id' | 'user_id' | 'photo_path' | 'status'>;
  isMine: boolean;
  onChange: (photoPath: string | null) => void;
};

/** The doer's optional photo for an objective; friends see it read-only. */
export function AttemptPhoto({ attempt, isMine, onChange }: Props) {
  const url = usePhotoUrl(attempt.photo_path);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isMine && !attempt.photo_path) return null;
  if (isMine && attempt.status === 'abandoned' && !attempt.photo_path) return null;

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const add = (source: 'camera' | 'library') =>
    run(async () => {
      const path = await addAttemptPhoto(attempt, source);
      if (path) onChange(path);
    });
  const remove = () =>
    run(async () => {
      await removeAttemptPhoto(attempt);
      onChange(null);
    });

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>Photo -</Text>
      {attempt.photo_path ? (
        <View style={styles.frame}>
          {url ? <Image source={{ uri: url }} style={styles.image} accessibilityLabel="Objective photo" /> : <ActivityIndicator color={colors.primary} />}
          {busy ? (
            <View style={styles.busy}>
              <ActivityIndicator color={colors.onPrimary} />
            </View>
          ) : null}
        </View>
      ) : (
        <View style={styles.prompt}>
          <Ionicons name="camera-outline" size={22} color={colors.accent} />
          <Text style={styles.promptText}>
            Add a photo so your friends can see it on this objective. Optional.
          </Text>
          {busy ? <ActivityIndicator color={colors.primary} /> : null}
        </View>
      )}
      <ErrorText message={error} />
      {isMine && attempt.status !== 'abandoned' ? (
        <View style={styles.row}>
          <Button
            title={attempt.photo_path ? 'Retake' : 'Take photo'}
            variant="secondary"
            style={styles.flex}
            disabled={busy}
            icon={<Ionicons name="camera-outline" size={18} color={colors.accent} />}
            onPress={() => add('camera')}
          />
          <Button
            title={attempt.photo_path ? 'Replace' : 'Choose photo'}
            variant="secondary"
            style={styles.flex}
            disabled={busy}
            icon={<Ionicons name="image-outline" size={18} color={colors.accent} />}
            onPress={() => add('library')}
          />
        </View>
      ) : null}
      {isMine && attempt.photo_path ? <Button title="Remove photo" variant="ghost" disabled={busy} onPress={remove} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  label: { fontSize: 12, fontWeight: '700', color: colors.ink },
  frame: { aspectRatio: 1, width: '100%', backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  image: { ...StyleSheet.absoluteFill },
  busy: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(22,35,59,0.35)', alignItems: 'center', justifyContent: 'center' },
  prompt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
  },
  promptText: { flex: 1, fontSize: 15, lineHeight: 21, color: colors.ink },
  row: { flexDirection: 'row', gap: space.md },
  flex: { flex: 1 },
});
