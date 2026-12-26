import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SignInPrompt } from '../../components/SignInPrompt';
import {
  Avatar,
  Button,
  Card,
  Empty,
  ErrorBox,
  GigArt,
  Header,
  Loading,
  StatusBadge,
  styles as ui,
} from '../../components/ui';
import { api, useApi } from '../../lib/api';
import { ago, cat, compact, money, pkgLabel, type Listing, type OrderRow } from '../../lib/data';
import { useSession } from '../../lib/session';
import { colors } from '../../lib/theme';

function OrderItem({ o, as }: { o: OrderRow; as: 'buyer' | 'seller' | 'admin' }) {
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

function BuyerOrders() {
  const { data, error, loading, reload } = useApi<{ orders: OrderRow[] }>('/api/orders', 15000);
  const [tab, setTab] = useState<'active' | 'done'>('active');
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox message={error} onRetry={() => reload()} />;
  const all = data?.orders ?? [];
  const active = all.filter((o) => ['in_progress', 'delivered', 'disputed', 'awaiting_payment'].includes(o.status));
  const done = all.filter((o) => !active.includes(o));
  const list = tab === 'active' ? active : done;
  const needs = active.filter((o) => o.status === 'delivered').length;
  return (
    <ScrollView
      contentContainerStyle={{ padding: 18, gap: 12, paddingTop: 4 }}
      refreshControl={<RefreshControl refreshing={false} onRefresh={() => reload()} tintColor={colors.accent} />}
    >
      {needs ? (
        <View
          style={{
            backgroundColor: colors.amberSoft,
            borderRadius: 16,
            padding: 12,
            flexDirection: 'row',
            gap: 8,
            alignItems: 'center',
          }}
        >
          <Ionicons name="hourglass-outline" size={18} color={colors.amber} />
          <Text style={{ color: colors.amber, fontWeight: '700', flex: 1 }}>
            {needs} delivery {needs === 1 ? 'is' : 'are'} waiting for your approval
          </Text>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', backgroundColor: colors.surface2, borderRadius: 14, padding: 4 }}>
        {(['active', 'done'] as const).map((t) => (
          <Pressable
            key={t}
            onPress={() => setTab(t)}
            style={{
              flex: 1,
              paddingVertical: 9,
              borderRadius: 9,
              backgroundColor: tab === t ? colors.surface : 'transparent',
              alignItems: 'center',
            }}
          >
            <Text style={{ fontWeight: '700', color: tab === t ? colors.text : colors.textDim }}>
              {t === 'active' ? `Active (${active.length})` : `Past (${done.length})`}
            </Text>
          </Pressable>
        ))}
      </View>
      {list.length === 0 ? (
        <Empty
          icon="cube-outline"
          title={tab === 'active' ? 'No active orders' : 'No past orders yet'}
          body="Find a service you like and book it. Your money is held until you approve the work."
        >
          <Button title="Explore services" onPress={() => router.push('/')} style={{ marginTop: 8 }} />
        </Empty>
      ) : (
        list.map((o) => <OrderItem key={o.id} o={o} as="buyer" />)
      )}
    </ScrollView>
  );
}

type SellerRes = {
  stats: {
    earned: number;
    pending: number;
    active: number;
    completed: number;
    wallet: number;
    rating: number;
    reviews: number;
  };
  listings: Listing[];
  orders: OrderRow[];
};

function SellerDashboard() {
  const { say, refresh } = useSession();
  const { data, error, loading, reload } = useApi<SellerRes>('/api/seller', 15000);
  const [busy, setBusy] = useState(false);
  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox message={error ?? 'Error'} onRetry={() => reload()} />;
  const s = data.stats;
  const withdraw = async () => {
    setBusy(true);
    try {
      const { amount } = await api<{ amount: number }>('/api/seller/withdraw', { body: {} });
      say(`${money(amount)} sent to your bank (demo)`);
      reload(true);
      refresh();
    } catch (e) {
      say((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const toggle = async (l: Listing) => {
    try {
      await api(`/api/listings/${l.id}`, {
        method: 'PATCH',
        body: { status: l.status === 'active' ? 'paused' : 'active' },
      });
      say(l.status === 'active' ? 'Listing paused' : 'Listing is live again');
      reload(true);
    } catch (e) {
      say((e as Error).message);
    }
  };
  const open = data.orders.filter((o) => ['in_progress', 'delivered', 'disputed'].includes(o.status));
  return (
    <ScrollView
      contentContainerStyle={{ padding: 18, gap: 14, paddingTop: 4 }}
      refreshControl={<RefreshControl refreshing={false} onRefresh={() => reload()} tintColor={colors.accent} />}
    >
      <LinearGradient
        colors={['#065F46', '#10B981']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: 23, padding: 18, gap: 4 }}
      >
        <Text style={{ color: 'rgba(255,255,255,0.85)', fontWeight: '600' }}>Wallet balance</Text>
        <Text style={{ color: '#fff', fontSize: 32, fontWeight: '900' }}>{money(s.wallet)}</Text>
        <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }}>
          {money(s.pending)} still held in escrow on open orders
        </Text>
        <Pressable
          onPress={withdraw}
          disabled={busy || s.wallet <= 0}
          style={{
            marginTop: 12,
            alignSelf: 'flex-start',
            backgroundColor: '#fff',
            paddingHorizontal: 16,
            paddingVertical: 10,
            borderRadius: 14,
            opacity: s.wallet <= 0 ? 0.6 : 1,
          }}
        >
          <Text style={{ color: colors.accentDark, fontWeight: '800' }}>
            {busy ? 'Sending...' : 'Withdraw to bank'}
          </Text>
        </Pressable>
      </LinearGradient>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[
          ['Earned', compact(s.earned)],
          ['Active', String(s.active)],
          ['Rating', s.reviews ? s.rating.toFixed(1) : 'New'],
        ].map(([k, v]) => (
          <Card key={k} style={{ flex: 1, padding: 12, gap: 2 }}>
            <Text style={{ color: colors.textDim, fontSize: 12, fontWeight: '600' }}>{k}</Text>
            <Text
              style={{ color: colors.text, fontSize: 19, fontWeight: '900' }}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {v}
            </Text>
          </Card>
        ))}
      </View>
      <Text style={ui.h2}>Open orders</Text>
      {open.length === 0 ? (
        <Text style={{ color: colors.textDim }}>No open orders right now.</Text>
      ) : (
        open.map((o) => <OrderItem key={o.id} o={o} as="seller" />)
      )}
      <Text style={ui.h2}>Your services</Text>
      {data.listings.map((l) => (
        <Card key={l.id} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', padding: 14 }}>
          <GigArt category={l.category} height={48} radius={12} size={20} style={{ width: 48 }} />
          <Pressable style={{ flex: 1 }} onPress={() => router.push(`/gig/${l.id}`)}>
            <Text style={{ fontWeight: '700', color: colors.text }} numberOfLines={1}>
              {l.title}
            </Text>
            <Text style={{ color: colors.textDim, fontSize: 13 }}>
              {cat(l.category).name} · from {money(l.packages.basic.price)}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => toggle(l)}
            style={{
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: 999,
              backgroundColor: l.status === 'active' ? colors.accentSoft : colors.surface2,
            }}
          >
            <Text
              style={{
                color: l.status === 'active' ? colors.accentDark : colors.textDim,
                fontWeight: '700',
                fontSize: 12,
              }}
            >
              {l.status === 'active' ? 'Live' : 'Paused'}
            </Text>
          </Pressable>
        </Card>
      ))}
      <Text style={{ color: colors.textMuted, fontSize: 12, textAlign: 'center' }}>
        Create new services on the Skillyard website.
      </Text>
    </ScrollView>
  );
}

type AdminRes = {
  totals: { gmv: number; escrow: number; revenue: number; users: number; sellers: number; listings: number };
  disputes: {
    id: number;
    dispute_reason: string;
    price: number;
    buyer_fee: number;
    listing_title: string;
    buyer_name: string;
    seller_name: string;
  }[];
  orders: OrderRow[];
};

function AdminPanel() {
  const { data, error, loading, reload } = useApi<AdminRes>('/api/admin', 15000);
  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox message={error ?? 'Error'} onRetry={() => reload()} />;
  const disputes = data.disputes ?? [];
  const t = data.totals;
  return (
    <ScrollView
      contentContainerStyle={{ padding: 18, gap: 14, paddingTop: 4 }}
      refreshControl={<RefreshControl refreshing={false} onRefresh={() => reload()} tintColor={colors.accent} />}
    >
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {[
          ['Total sales', compact(t.gmv), 'trending-up'],
          ['In escrow now', compact(t.escrow), 'lock-closed'],
          ['Skillyard revenue', compact(t.revenue), 'cash'],
          ['Members', `${t.users} · ${t.sellers} sellers`, 'people'],
        ].map(([k, v, icon]) => (
          <Card key={k} style={{ width: '48%', flexGrow: 1, padding: 14, gap: 6 }}>
            <Ionicons name={icon as 'cash'} size={18} color={colors.accent} />
            <Text style={{ color: colors.textDim, fontSize: 12, fontWeight: '600' }}>{k}</Text>
            <Text style={{ color: colors.text, fontSize: 19, fontWeight: '900' }} numberOfLines={1}>
              {v}
            </Text>
          </Card>
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={ui.h2}>Disputes</Text>
        {disputes.length ? (
          <View style={{ backgroundColor: colors.danger, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 1 }}>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>{disputes.length}</Text>
          </View>
        ) : null}
      </View>
      {disputes.length === 0 ? (
        <Text style={{ color: colors.textDim }}>No open disputes. Nice.</Text>
      ) : (
        disputes.map((d) => (
          <Pressable key={d.id} onPress={() => router.push(`/order/${d.id}`)}>
            <Card style={{ gap: 6, borderColor: '#FECACA' }}>
              <Text style={{ fontWeight: '800', color: colors.text }} numberOfLines={1}>
                #{d.id} · {d.listing_title}
              </Text>
              <Text style={{ color: colors.textDim, fontSize: 13 }}>
                {d.buyer_name} vs {d.seller_name} · {money(d.price + d.buyer_fee)} held
              </Text>
              <Text style={{ color: colors.text, fontSize: 14 }} numberOfLines={2}>
                "{d.dispute_reason}"
              </Text>
              <Text style={{ color: colors.danger, fontWeight: '700', marginTop: 2 }}>Review and decide</Text>
            </Card>
          </Pressable>
        ))
      )}
      <Text style={ui.h2}>Latest orders</Text>
      {data.orders.slice(0, 12).map((o) => (
        <OrderItem key={o.id} o={o} as="admin" />
      ))}
      <Text style={{ color: colors.textMuted, fontSize: 12, textAlign: 'center' }}>
        Users, listings and the full ledger are on the Skillyard website admin panel.
      </Text>
    </ScrollView>
  );
}

export default function Orders() {
  const { user } = useSession();
  const title =
    user?.role === 'seller' ? 'Seller dashboard' : user?.role === 'admin' ? 'Marketplace health' : 'Your orders';
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={title} subtitle={user ? (user.role === 'admin' ? 'Skillyard admin' : user.name) : undefined} />
      {!user ? (
        <SignInPrompt title="Sign in to see orders" body="Track bookings, approve deliveries and release payments." />
      ) : user.role === 'seller' ? (
        <SellerDashboard />
      ) : user.role === 'admin' ? (
        <AdminPanel />
      ) : (
        <BuyerOrders />
      )}
    </View>
  );
}
