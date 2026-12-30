import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { ago, money, pkgLabel, type OrderRow } from '../lib/data';
import { colors } from '../lib/theme';
import { Avatar, Card, GigArt, StatusBadge } from './ui';

/** One order in a list: what it is, who it's with, its price and status. */
export function OrderItem({ o, as }: { o: OrderRow; as: 'buyer' | 'seller' | 'admin' }) {
  const who =
    as === 'buyer' ? { name: o.seller_name, color: o.seller_color } : { name: o.buyer_name, color: o.buyer_color };
  return (
    <Pressable onPress={() => router.push(`/order/${o.id}`)} style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1 })}>
      <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'center', padding: 14 }}>
        <GigArt category={o.category} height={56} radius={14} size={22} style={{ width: 56 }} />
        <View style={{ flex: 1, gap: 5 }}>
          <Text style={{ fontWeight: '700', color: colors.text, fontSize: 15 }} numberOfLines={1}>
            {o.listing_title}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Avatar name={who.name} color={who.color} size={18} />
            <Text style={{ color: colors.textDim, fontSize: 13, flex: 1 }} numberOfLines={1}>
              {as === 'admin' ? `${o.buyer_name.split(' ')[0]} to ${o.seller_name.split(' ')[0]}` : who.name} ·{' '}
              {pkgLabel(o.package)} · {ago(o.created_at)}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <StatusBadge status={o.status} />
            <Text style={{ fontWeight: '800', color: colors.text }}>{money(o.price)}</Text>
          </View>
        </View>
      </Card>
    </Pressable>
  );
}
