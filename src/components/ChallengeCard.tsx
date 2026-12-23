import { StyleSheet, Text, View } from 'react-native';

import { Avatar, Button, Card } from '@/components/ui';
import type { IncomingChallenge } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import { colors, displayFont, space } from '@/theme';

type Props = {
  challenge: IncomingChallenge;
  onTake: () => void;
  onWaive: () => void;
};

/** A challenge sent to this user, with take-it-on and waive actions. */
export function ChallengeCard({ challenge: c, onTake, onWaive }: Props) {
  const taken = c.status === 'accepted';
  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <Avatar emoji={c.challenger?.avatar_emoji ?? '🤪'} />
        <View style={styles.flex}>
          <Text style={styles.meta}>
            {c.challenger?.display_name ?? 'A friend'} challenged you · {timeAgo(c.created_at)}
            {taken ? ' · taken on' : ''}
          </Text>
          <Text style={styles.title}>{c.objective?.title ?? 'An objective'}</Text>
        </View>
        {c.objective ? (
          <View style={styles.points}>
            <Text style={styles.pointsValue}>{c.objective.base_points}</Text>
            <Text style={styles.meta}>pts</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.row}>
        <Button title={taken ? 'Open' : 'Take it on'} style={styles.flex} onPress={onTake} />
        <Button title="Waive" variant="ghost" style={styles.flex} onPress={onWaive} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md, borderLeftWidth: 3, borderLeftColor: colors.ember },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1 },
  meta: { fontSize: 13, color: colors.muted },
  title: { fontSize: 17, fontWeight: '700', color: colors.ink, marginTop: 2 },
  points: { alignItems: 'center' },
  pointsValue: { fontFamily: displayFont, fontSize: 24, lineHeight: 28, color: colors.primary },
});
