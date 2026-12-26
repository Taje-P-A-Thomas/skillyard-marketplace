import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { cat, money, type Listing } from '../lib/data';
import { colors, shadow } from '../lib/theme';
import { Avatar, GigArt, Stars } from './ui';
import { FadeIn } from './Motion';

export function GigCard({ l, wide, index = 0 }: { l: Listing; wide?: boolean; index?: number }) {
  return (
    <FadeIn index={index}>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push(`/gig/${l.id}`)}
        style={({ pressed }) => [
          {
            backgroundColor: colors.surface,
            borderRadius: 21,
            borderWidth: 1,
            borderColor: colors.border,
            overflow: 'hidden',
            opacity: pressed ? 0.92 : 1,
            ...shadow,
          },
          wide ? { width: 260 } : null,
        ]}
      >
        <GigArt category={l.category} height={wide ? 110 : 120} radius={0} />
        <View style={{ padding: 14, gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Avatar name={l.seller_name} color={l.seller_color} size={24} />
            <Text style={{ fontWeight: '700', color: colors.text, fontSize: 13, flex: 1 }} numberOfLines={1}>
              {l.seller_name}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 12 }} numberOfLines={1}>
              {l.seller_location}
            </Text>
          </View>
          <Text
            style={{ color: colors.text, fontSize: 15, fontWeight: '600', lineHeight: 20, minHeight: 40 }}
            numberOfLines={2}
          >
            {l.title}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Stars rating={l.rating} count={l.review_count} />
            <Text style={{ color: colors.textDim, fontSize: 13 }}>
              From <Text style={{ color: colors.text, fontWeight: '800' }}>{money(l.packages.basic.price)}</Text>
            </Text>
          </View>
          {!wide ? (
            <Text style={{ color: colors.textMuted, fontSize: 12 }}>
              {cat(l.category).name} · {l.orders_count} orders
            </Text>
          ) : null}
        </View>
      </Pressable>
    </FadeIn>
  );
}
