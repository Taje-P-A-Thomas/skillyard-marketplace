import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cat, initials, STATUS } from '../lib/data';
import { goBack } from '../lib/nav';
import { colors, shadow } from '../lib/theme';
import { Shimmer } from './Motion';

type IconName = ComponentProps<typeof Ionicons>['name'];

export function GigArt({
  category,
  height = 120,
  radius = 16,
  size = 40,
  style,
}: {
  category: string;
  height?: number;
  radius?: number;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const c = cat(category);
  return (
    <LinearGradient
      colors={[c.from, c.to]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        { height, borderRadius: radius, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
        style,
      ]}
    >
      <View
        style={{
          position: 'absolute',
          width: height * 1.4,
          height: height * 1.4,
          borderRadius: height,
          backgroundColor: 'rgba(255,255,255,0.12)',
          top: -height * 0.7,
          left: -height * 0.4,
        }}
      />
      <Ionicons name={c.icon} size={size} color="#fff" />
    </LinearGradient>
  );
}

/** White initials, or dark ones on light or mid-tone colours, so they stay readable. */
function inkOn(hex: string) {
  const h = hex.replace('#', '');
  if (h.length !== 6) return '#fff';
  const ch = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const L = 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  return 1.05 / (L + 0.05) >= 4.5 ? '#fff' : '#0B1F1A';
}

export function Avatar({ name, color, size = 36 }: { name: string; color: string; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: inkOn(color), fontWeight: '800', fontSize: Math.max(11, size * 0.36) }}>
        {initials(name)}
      </Text>
    </View>
  );
}

export function Stars({ rating, count, size = 13 }: { rating: number; count?: number; size?: number }) {
  if (!count) return <Text style={{ color: colors.textMuted, fontSize: size }}>New</Text>;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
      <Ionicons name="star" size={size} color={colors.gold} />
      <Text style={{ fontWeight: '700', color: colors.text, fontSize: size }}>{rating.toFixed(1)}</Text>
      <Text style={{ color: colors.textMuted, fontSize: size }}>({count})</Text>
    </View>
  );
}

const TONES = {
  green: [colors.accentSoft, colors.accentDark],
  amber: [colors.amberSoft, colors.amber],
  blue: [colors.blueSoft, colors.blue],
  orange: [colors.orangeSoft, colors.orange],
  red: [colors.dangerSoft, colors.danger],
  gray: [colors.surface2, colors.textDim],
} as const;

export function Badge({ label, tone = 'gray' }: { label: string; tone?: keyof typeof TONES }) {
  const [bg, fg] = TONES[tone];
  return (
    <View
      style={{
        backgroundColor: bg,
        paddingHorizontal: 9,
        paddingVertical: 3,
        borderRadius: 999,
        alignSelf: 'flex-start',
      }}
    >
      <Text style={{ color: fg, fontSize: 12, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const s = STATUS[status] ?? { label: status, tone: 'gray' as const };
  return <Badge label={s.label} tone={s.tone} />;
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  icon,
  disabled,
  busy,
  style,
}: {
  title: string;
  onPress?: () => void;
  kind?: 'primary' | 'ghost' | 'danger' | 'dark';
  icon?: IconName;
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const bg =
    kind === 'primary'
      ? colors.accent
      : kind === 'danger'
        ? colors.dangerSoft
        : kind === 'dark'
          ? colors.ink
          : colors.surface;
  const fg = kind === 'primary' || kind === 'dark' ? '#fff' : kind === 'danger' ? colors.danger : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={disabled || busy ? undefined : onPress}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
        kind === 'ghost' && { borderWidth: 1, borderColor: colors.border },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator accessibilityLabel="Loading" color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
          <Text style={{ color: fg, fontWeight: '700', fontSize: 15 }}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Field(props: TextInputProps & { label?: string }) {
  const { label, style, ...rest } = props;
  return (
    <View style={{ gap: 6 }}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        accessibilityLabel={label || rest.placeholder}
        placeholderTextColor={colors.textMuted}
        {...rest}
        style={[styles.input, rest.multiline && { minHeight: 96, textAlignVertical: 'top', paddingTop: 12 }, style]}
      />
    </View>
  );
}

export function Header({
  title,
  subtitle,
  back,
  right,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
  right?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
      {back ? (
        <Pressable accessibilityLabel="Back" onPress={goBack} hitSlop={10} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
      ) : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.headerSub} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

/** Skeleton cards while data loads, so the screen keeps its shape. */
export function Loading() {
  return (
    <View style={{ flex: 1, padding: 20, gap: 14 }} accessibilityLabel="Loading">
      <Shimmer style={{ height: 28, width: '55%' }} />
      <Shimmer style={{ height: 120 }} />
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <Shimmer style={{ width: 44, height: 44, borderRadius: 22 }} />
          <View style={{ flex: 1, gap: 8 }}>
            <Shimmer style={{ height: 14, width: '70%' }} />
            <Shimmer style={{ height: 12, width: '40%' }} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={[styles.center, { gap: 12 }]}>
      <Ionicons name="cloud-offline-outline" size={40} color={colors.textMuted} />
      <Text style={{ color: colors.textDim, textAlign: 'center', fontSize: 15, maxWidth: 300 }}>{message}</Text>
      {onRetry ? <Button title="Try again" kind="ghost" onPress={onRetry} /> : null}
    </View>
  );
}

export function Empty({
  icon,
  title,
  body,
  children,
}: {
  icon: IconName;
  title: string;
  body?: string;
  children?: ReactNode;
}) {
  return (
    <View style={[styles.center, { gap: 10, paddingVertical: 48 }]}>
      <View
        style={{
          width: 64,
          height: 64,
          borderRadius: 32,
          backgroundColor: colors.accentSoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={icon} size={28} color={colors.accentDark} />
      </View>
      <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>{title}</Text>
      {body ? (
        <Text style={{ color: colors.textDim, textAlign: 'center', maxWidth: 300, lineHeight: 20 }}>{body}</Text>
      ) : null}
      {children}
    </View>
  );
}

export function Row({ label, value, strong, tone }: { label: string; value: string; strong?: boolean; tone?: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, gap: 12 }}>
      <Text
        style={{
          color: strong ? colors.text : colors.textDim,
          fontWeight: strong ? '800' : '500',
          fontSize: 15,
          flexShrink: 1,
        }}
      >
        {label}
      </Text>
      <Text style={{ color: tone ?? colors.text, fontWeight: strong ? '800' : '600', fontSize: 15 }}>{value}</Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  btn: {
    minHeight: 48,
    borderRadius: 16,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 21,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow,
  },
  label: { fontSize: 13, fontWeight: '700', color: colors.textDim },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 48,
    fontSize: 15,
    color: colors.text,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    paddingBottom: 12,
    backgroundColor: colors.bg,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  headerSub: { fontSize: 13, color: colors.textDim, marginTop: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  h2: { fontSize: 18, fontWeight: '800', color: colors.text, letterSpacing: -0.2 },
});
