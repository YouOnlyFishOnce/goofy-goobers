import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { colors, duskStripes, radius } from '@/theme';

/** Flat, layered mountain lake at dusk. Scales to fill its box, cropping the sides. */
export function Landscape({ height = 190, style }: { height?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ height, overflow: 'hidden' }, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 360 200" preserveAspectRatio="xMidYMax slice">
        <Defs>
          <LinearGradient id="dusk" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#C9D4E2" />
            <Stop offset="0.55" stopColor={colors.peach} />
            <Stop offset="1" stopColor="#F3DCC4" />
          </LinearGradient>
        </Defs>
        <Rect width="360" height="200" fill="url(#dusk)" />
        <Path d="M0 120 L40 70 L70 92 L110 46 L150 88 L190 60 L230 96 L270 50 L320 92 L360 72 L360 200 L0 200 Z" fill={colors.haze} />
        <Path d="M110 46 L124 62 L114 60 L106 70 L100 58 Z M270 50 L284 66 L272 64 L262 72 L258 62 Z" fill={colors.surface} />
        <Path d="M0 140 L60 104 L100 126 L150 100 L210 132 L260 108 L360 138 L360 200 L0 200 Z" fill={colors.ridge} />
        <Path d="M0 160 L80 140 L150 156 L230 138 L300 150 L360 144 L360 200 L0 200 Z" fill="#3E5F8C" />
        <Rect y="168" width="360" height="32" fill="#4A6D9A" />
        <Path d="M20 178 L120 178 M200 186 L330 186 M60 192 L160 192" stroke={colors.peach} strokeWidth="2" opacity={0.7} />
        <Path d="M214 172 Q250 160 300 170 L300 174 L214 174 Z" fill={colors.ember} />
        <G fill={colors.emberDark}>
          <Path d="M236 170 L242 128 L248 170 Z" />
          <Path d="M250 170 L257 116 L264 170 Z" />
          <Path d="M266 170 L271 136 L276 170 Z" />
          <Path d="M226 170 L230 146 L234 170 Z" />
        </G>
      </Svg>
    </View>
  );
}

/** Thin ridgeline rule used under big headings. */
export function Ridge({ color = colors.ember, style }: { color?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.ridge, style]}>
      <Svg width="100%" height="10" viewBox="0 0 320 10" preserveAspectRatio="none">
        <Path d="M0 9 L40 4 L70 8 L110 1 L150 7 L190 3 L230 8 L270 2 L320 6" fill="none" stroke={color} strokeWidth="1.5" />
      </Svg>
    </View>
  );
}

/** Trail-patch emblem: banded dusk sky behind a snowcapped peak. */
export function PatchBadge({ width = 72 }: { width?: number }) {
  const height = width * 0.62;
  return (
    <View style={[styles.patch, { width, height, borderTopLeftRadius: width * 0.18, borderTopRightRadius: width * 0.18 }]}>
      {duskStripes.map((c) => (
        <View key={c} style={{ flex: 1, backgroundColor: c }} />
      ))}
      <Svg width={width} height={height} viewBox="0 0 320 200" style={StyleSheet.absoluteFill}>
        <Path d="M0 200 L0 190 L62 140 L84 156 L118 112 L140 122 L176 84 L204 108 L232 92 L268 132 L320 168 L320 200 Z" fill={colors.ink} />
        <Path
          d="M100 146 L118 124 L126 130 L134 124 L146 138 L156 128 L166 136 L176 98 L184 118 L178 130 L194 124 L188 138 L204 118 L214 128 L226 104 L236 120 L228 134 L248 128 L232 146 L210 142 L190 154 L168 148 L146 156 L120 152 Z"
          fill={colors.surface}
        />
      </Svg>
    </View>
  );
}

/** Rounded-top patch edge: a column of dusk stripes for the side of a card. */
export function PatchStripes({ width = 14 }: { width?: number }) {
  return (
    <View style={{ width }}>
      {duskStripes.map((c) => (
        <View key={c} style={{ flex: 1, backgroundColor: c }} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  ridge: { height: 10, alignSelf: 'stretch' },
  patch: { overflow: 'hidden', borderBottomLeftRadius: radius.sm, borderBottomRightRadius: radius.sm },
});
