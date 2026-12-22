import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, ErrorText } from '@/components/ui';
import { getFriendship, respondFriendRequest, sendFriendRequest } from '@/lib/api';
import type { Friendship } from '@/lib/types';
import { colors, space } from '@/theme';

/** Friend request controls between the signed-in user and someone they've scanned with. */
export function FriendAction({ meId, otherId, otherName }: { meId: string; otherId: string; otherName: string }) {
  const [friendship, setFriendship] = useState<Friendship | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setFriendship(await getFriendship(meId, otherId));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [meId, otherId]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (fn: () => Promise<Friendship>) => {
    setBusy(true);
    setError(null);
    try {
      setFriendship(await fn());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  if (friendship === undefined) return null;

  let content;
  if (friendship?.status === 'accepted') {
    content = <Text style={styles.friends}>🤝 You and {otherName} are friends</Text>;
  } else if (friendship?.status === 'pending' && friendship.requested_by === meId) {
    content = <Text style={styles.pending}>Friend request sent. It becomes a friendship once {otherName} accepts.</Text>;
  } else if (friendship?.status === 'pending') {
    content = (
      <View style={styles.row}>
        <Button title="Accept friend" loading={busy} style={styles.flex} onPress={() => act(() => respondFriendRequest(otherId, true))} />
        <Button title="Decline" variant="ghost" disabled={busy} style={styles.flex} onPress={() => act(() => respondFriendRequest(otherId, false))} />
      </View>
    );
  } else {
    content = (
      <Button title={`Send ${otherName} a friend request`} variant="secondary" loading={busy} onPress={() => act(() => sendFriendRequest(otherId))} />
    );
  }

  return (
    <View style={styles.wrap}>
      {content}
      <ErrorText message={error} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  row: { flexDirection: 'row', gap: space.md },
  flex: { flex: 1 },
  friends: { color: colors.success, fontWeight: '800', textAlign: 'center' },
  pending: { color: colors.muted, fontWeight: '600', textAlign: 'center' },
});
