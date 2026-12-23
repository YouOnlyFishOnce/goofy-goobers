import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors } from '@/theme';

const STROKE = 1.5;

/** Hairline rule that rises into a single mountain peak, used under big headings. */
export function Ridge({ color = colors.ember, style }: { color?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.row, style]}>
      <View style={[styles.line, styles.lead, { backgroundColor: color }]} />
      <Svg width={64} height={20} viewBox="0 0 64 20">
        <Path
          d="M0 19.25 L20 8 L26 12 L38 1.5 L52 13 L56 11 L64 19.25"
          fill="none"
          stroke={color}
          strokeWidth={STROKE}
          strokeLinejoin="miter"
        />
        <Path d="M33.5 5.5 L38 1.5 L42.5 5.2 L39.5 4.4 L38 6 L36 4.4 Z" fill={color} />
      </Svg>
      <View style={[styles.line, styles.flex, { backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', alignSelf: 'stretch', height: 20 },
  line: { height: STROKE },
  lead: { width: 28 },
  flex: { flex: 1 },
});
