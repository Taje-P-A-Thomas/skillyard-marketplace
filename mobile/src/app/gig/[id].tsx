import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GigCard } from '../../components/GigCard';
import { Avatar, Button, Card, ErrorBox, GigArt, Loading, Stars, styles as ui } from '../../components/ui';
import { api, useApi } from '../../lib/api';
import { ago, cat, money, pkgLabel, type Listing, type PackageName } from '../../lib/data';
import { goBack } from '../../lib/nav';
import { useSession } from '../../lib/session';
import { colors } from '../../lib/theme';

type Review = { rating: number; body: string; created_at: string; name: string; color: string };
type Detail = Listing & { reviews: Review[]; more: Listing[] };

export default function Gig() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { user, say } = useSession();
  const { data, error, loading, reload } = useApi<{ listing: Detail }>(`/api/listings/${id}`);
  const [pkg, setPkg] = useState<PackageName>('standard');
  const [busy, setBusy] = useState(false);

  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox message={error ?? 'Not found'} onRetry={() => reload()} />;
  const l = data.listing;
  const p = l.packages[pkg];
  const mine = user?.id === l.seller_id;

  const message = async () => {
    if (!user) {
      router.push('/profile');
      say('Sign in to message sellers');
      return;
    }
    setBusy(true);
    try {
      const { id: conv } = await api<{ id: number }>('/api/conversations', { body: { listingId: l.id } });
      router.push(`/chat/${conv}`);
    } catch (e) {
      say((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 130 }}>
        <View>
          <GigArt category={l.category} height={230 + insets.top} radius={0} size={64} />
          <Pressable
            accessibilityLabel="Back"
            onPress={goBack}
            style={{
              position: 'absolute',
              top: insets.top + 10,
              left: 16,
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: 'rgba(255,255,255,0.92)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="chevron-back" size={22} color={colors.text} />
          </Pressable>
        </View>
        <View style={{ padding: 20, gap: 14 }}>
          <Text
            style={{
              color: colors.accent,
              fontWeight: '800',
              fontSize: 13,
              textTransform: 'uppercase',
              letterSpacing: 0.6,
            }}
          >
            {cat(l.category).name}
          </Text>
          <Text style={{ fontSize: 23, fontWeight: '800', color: colors.text, lineHeight: 29, letterSpacing: -0.3 }}>
            {l.title}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Avatar name={l.seller_name} color={l.seller_color} size={44} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '800', fontSize: 15, color: colors.text }}>{l.seller_name}</Text>
              <Text style={{ color: colors.textDim, fontSize: 13 }} numberOfLines={1}>
                {l.seller_headline} · {l.seller_location}
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 16 }}>
            <Stars rating={l.rating} count={l.review_count} size={14} />
            <Text style={{ color: colors.textDim, fontSize: 14 }}>{l.orders_count} orders</Text>
          </View>

          <Card style={{ padding: 0, overflow: 'hidden' }}>
            <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border }}>
              {(['basic', 'standard', 'premium'] as PackageName[]).map((k) => (
                <Pressable
                  key={k}
                  onPress={() => setPkg(k)}
                  style={{
                    flex: 1,
                    paddingVertical: 13,
                    alignItems: 'center',
                    borderBottomWidth: 3,
                    borderBottomColor: pkg === k ? colors.accent : 'transparent',
                  }}
                >
                  <Text style={{ fontWeight: '800', color: pkg === k ? colors.accent : colors.textDim }}>
                    {pkgLabel(k)}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={{ padding: 16, gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 26, fontWeight: '900', color: colors.text }}>{money(p.price)}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Ionicons name="time-outline" size={16} color={colors.textDim} />
                  <Text style={{ color: colors.textDim, fontWeight: '600' }}>
                    {p.days} day{p.days === 1 ? '' : 's'}
                  </Text>
                </View>
              </View>
              {p.features.map((f) => (
                <View key={f} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                  <Ionicons name="checkmark-circle" size={18} color={colors.accent} />
                  <Text style={{ color: colors.text, flex: 1, fontSize: 15 }}>{f}</Text>
                </View>
              ))}
            </View>
          </Card>

          <View style={{ gap: 6 }}>
            <Text style={ui.h2}>About this service</Text>
            <Text style={{ color: colors.textDim, fontSize: 15, lineHeight: 22 }}>{l.description}</Text>
          </View>

          <View style={{ gap: 10 }}>
            <Text style={ui.h2}>Reviews</Text>
            {l.reviews.length === 0 ? (
              <Text style={{ color: colors.textDim }}>No reviews yet. Be the first to book.</Text>
            ) : (
              l.reviews.slice(0, 5).map((r, i) => (
                <Card key={i} style={{ gap: 8, padding: 14 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Avatar name={r.name} color={r.color} size={30} />
                    <Text style={{ fontWeight: '700', color: colors.text, flex: 1 }}>{r.name}</Text>
                    <Text style={{ color: colors.textMuted, fontSize: 12 }}>{ago(r.created_at)}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 2 }}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Ionicons key={n} name={n <= r.rating ? 'star' : 'star-outline'} size={14} color={colors.gold} />
                    ))}
                  </View>
                  <Text style={{ color: colors.text, fontSize: 14, lineHeight: 20 }}>{r.body}</Text>
                </Card>
              ))
            )}
          </View>

          {l.more.length ? (
            <View style={{ gap: 10 }}>
              <Text style={ui.h2}>More from {l.seller_name.split(' ')[0]}</Text>
              {l.more.slice(0, 3).map((m, i) => (
                <GigCard index={i} key={m.id} l={m} />
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>

      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          paddingHorizontal: 18,
          paddingTop: 12,
          paddingBottom: insets.bottom + 12,
          backgroundColor: colors.surface,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          flexDirection: 'row',
          gap: 10,
        }}
      >
        <Button
          title="Message"
          icon="chatbubble-ellipses-outline"
          kind="ghost"
          onPress={message}
          busy={busy}
          disabled={mine}
          style={{ flex: 1 }}
        />
        <Button
          title={mine ? 'Your service' : `Continue · ${money(p.price)}`}
          disabled={mine || user?.role === 'admin'}
          onPress={() => {
            if (!user) {
              router.push('/profile');
              say('Sign in to book');
              return;
            }
            router.push({ pathname: '/checkout', params: { id: String(l.id), pkg } });
          }}
          style={{ flex: 1.6 }}
        />
      </View>
    </View>
  );
}
