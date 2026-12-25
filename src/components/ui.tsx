import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { Ridge } from '@/components/Scenery';
import { StarMark } from '@/components/StarMark';
import { avatarUrl } from '@/lib/photos';
import { colors, fonts, radius, space, displayType } from '@/theme';

export function Screen({ children, edges = ['top'], style }: { children: ReactNode; edges?: Edge[]; style?: StyleProp<ViewStyle> }) {
  return (
    <SafeAreaView edges={edges} style={[styles.screen, style]}>
      {children}
    </SafeAreaView>
  );
}

export function Header({ title, left, right, big }: { title: string; left?: ReactNode; right?: ReactNode; big?: boolean }) {
  if (big) {
    return (
      <View style={styles.headerBig}>
        <View style={styles.headerBigRow}>
          <StarMark size={26} />
          <View style={styles.headerActions}>
            {left}
            {right}
          </View>
        </View>
        <Text style={styles.headerTitleBig} numberOfLines={1} adjustsFontSizeToFit>
          {title}
        </Text>
        <Ridge />
      </View>
    );
  }
  return (
    <View style={styles.header}>
      <View style={styles.headerSide}>{left}</View>
      <Text style={styles.headerTitle} numberOfLines={1}>
        {title}
      </Text>
      <View style={[styles.headerSide, styles.headerRight]}>{right}</View>
    </View>
  );
}

type ButtonProps = {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  icon?: ReactNode;
};

export function Button({ title, onPress, variant = 'primary', disabled, loading, style, icon }: ButtonProps) {
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        styles.button,
        styles[`button_${variant}`],
        pressed && !inactive && styles.buttonPressed,
        inactive && styles.buttonDisabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' || variant === 'danger' ? colors.onPrimary : colors.ink} />
      ) : (
        <View style={styles.buttonInner}>
          {icon}
          <Text style={[styles.buttonText, styles[`buttonText_${variant}`]]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function IconButton({
  onPress,
  children,
  label,
  badge = 0,
}: {
  onPress: () => void;
  children: ReactNode;
  label: string;
  badge?: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label}, ${badge} new` : label}
      onPress={onPress}
      hitSlop={10}
      style={({ pressed }) => [styles.iconButton, pressed && styles.buttonPressed]}
    >
      {children}
      {badge ? (
        <View style={styles.badgeDot}>
          <Text style={styles.badgeDotText}>{badge > 9 ? '9+' : badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  if (!onPress) return <View style={[styles.card, style]}>{children}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.cardPressed, style]}>
      {children}
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      aria-selected={selected}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ label, tone = 'accent' }: { label: string; tone?: 'accent' | 'success' | 'warning' }) {
  const color = { accent: colors.primary, success: colors.success, warning: colors.warning }[tone];
  return (
    <View style={[styles.badge, { borderColor: color }]}>
      <Text style={[styles.badgeText, { color }]}>{label}</Text>
    </View>
  );
}

/** Solid block holding a big points total. */
export function PointsBlock({ value, label = 'Total points', note }: { value: number | string; label?: string; note?: string }) {
  return (
    <View style={styles.pointsBlock}>
      <View style={styles.pointsBody}>
        <View style={styles.flex}>
          <Text style={styles.pointsLabel}>{label} -</Text>
          {note ? <Text style={styles.pointsNote}>{note}</Text> : null}
        </View>
        <Text style={styles.pointsValue} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
      </View>
    </View>
  );
}

/** A "Label -" over value pair, as in a poster's metadata row. */
export function Meta({ label, value, align = 'left' }: { label: string; value: ReactNode; align?: 'left' | 'center' }) {
  return (
    <View style={[styles.meta, align === 'center' && styles.metaCenter]}>
      <Text style={styles.metaLabel}>{label} -</Text>
      <Text style={styles.metaValue}>{value}</Text>
    </View>
  );
}

export function Rule({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.rule, style]} />;
}

export function Field({ label, containerStyle, ...props }: TextInputProps & { label: string; containerStyle?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.field, containerStyle]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput placeholderTextColor={colors.muted} {...props} style={[styles.input, props.style]} />
    </View>
  );
}

/** A profile photo, or the silly face for anyone who hasn't added one. */
export function Avatar({ path, size = 40 }: { path: string | null | undefined; size?: number }) {
  return (
    <View style={[styles.avatar, { width: size, height: size }]}>
      {path ? (
        <Image source={{ uri: avatarUrl(path) }} style={StyleSheet.absoluteFill} accessibilityLabel="Profile photo" />
      ) : (
        <Text style={{ fontSize: size * 0.5 }}>🤪</Text>
      )}
    </View>
  );
}

export function ErrorText({ message }: { message: string | null | undefined }) {
  if (!message) return null;
  return <Text style={styles.error}>{message}</Text>;
}

export function Empty({ title, body, children }: { title: string; body?: string; children?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <StarMark size={32} color={colors.border} />
      <Text style={styles.emptyTitle}>{title}</Text>
      {body ? <Text style={styles.emptyBody}>{body}</Text> : null}
      {children}
    </View>
  );
}

export function Loading() {
  return (
    <View style={styles.loading}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <Text style={styles.sectionTitle}>{children} -</Text>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  headerSide: { width: 56, flexDirection: 'row' },
  headerRight: { justifyContent: 'flex-end' },
  headerTitle: { flex: 1, textAlign: 'center', ...fonts.h2, color: colors.ink },
  headerBig: { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.xs },
  headerBigRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerActions: { flexDirection: 'row', gap: space.sm },
  headerTitleBig: { ...fonts.display, ...displayType(56), textTransform: 'lowercase' },
  button: {
    minHeight: 48,
    borderRadius: radius.sm,
    paddingHorizontal: space.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonInner: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  button_primary: { backgroundColor: colors.accent },
  button_secondary: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.accent },
  button_ghost: { backgroundColor: 'transparent' },
  button_danger: { backgroundColor: colors.danger },
  buttonPressed: { opacity: 0.75 },
  buttonDisabled: { opacity: 0.4 },
  buttonText: { fontSize: 15, fontWeight: '600', letterSpacing: 0.2 },
  buttonText_primary: { color: colors.onPrimary },
  buttonText_secondary: { color: colors.accent },
  buttonText_ghost: { color: colors.muted },
  buttonText_danger: { color: colors.onPrimary },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeDot: {
    position: 'absolute',
    top: 2,
    right: 0,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.ember,
    borderWidth: 2,
    borderColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeDotText: { color: colors.onPrimary, fontSize: 10, fontWeight: '700', lineHeight: 12 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    padding: space.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  cardPressed: { opacity: 0.7 },
  chip: {
    paddingHorizontal: space.md,
    paddingVertical: 6,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { fontSize: 13, fontWeight: '500', color: colors.ink },
  chipTextSelected: { color: colors.onPrimary },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.sm, borderWidth: 1 },
  badgeText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase' },
  flex: { flex: 1 },
  pointsBlock: { flexDirection: 'row', backgroundColor: colors.primary },
  pointsBody: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', padding: space.lg, paddingTop: space.xl, gap: space.md },
  pointsLabel: { color: colors.onPrimary, fontWeight: '700', fontSize: 12 },
  pointsNote: { color: colors.onPrimary, opacity: 0.85, fontSize: 12, marginTop: 2 },
  pointsValue: { ...displayType(64), color: colors.onPrimary },
  meta: { gap: 4 },
  metaCenter: { alignItems: 'center' },
  metaLabel: fonts.label,
  metaValue: fonts.meta,
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  field: { gap: 6 },
  fieldLabel: fonts.label,
  input: {
    minHeight: 48,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: space.md,
    fontSize: 15,
    color: colors.ink,
  },
  avatar: { backgroundColor: colors.accentSoft, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  error: { color: colors.danger, fontWeight: '500' },
  empty: { alignItems: 'center', padding: space.xxl, gap: space.sm },
  emptyTitle: { ...fonts.h2, color: colors.ink, textAlign: 'center', marginTop: space.sm },
  emptyBody: { color: colors.muted, textAlign: 'center', fontSize: 14, lineHeight: 20 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xxl },
  sectionTitle: { ...fonts.label },
});
