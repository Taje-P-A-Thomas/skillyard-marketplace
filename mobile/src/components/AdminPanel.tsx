import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { OrderItem } from './OrderItem';
import { useApi } from '../lib/api';
import { compact, money, type OrderRow } from '../lib/data';
import { colors } from '../lib/theme';
import { Card, ErrorBox, Loading, styles as ui } from './ui';

export type AdminRes = {
  scope: 'full' | 'demo';
  totals: { gmv: number; escrow: number; revenue: number; users: number; sellers: number; listings: number };
  disputes: {
    id: number;
    dispute_reason: string;
    price: number;
    buyer_fee: number;
    listing_title: string;
    buyer_name: string;
    seller_name: string;
    actionable: boolean;
  }[];
  orders: OrderRow[];
  payouts: { waiting: number; sellers_waiting: number; paid_30d: number };
};

/** The admin's phone view: marketplace totals, disputes to settle, payouts (sandbox) and latest orders. */
export function AdminPanel() {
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
      {data.scope === 'demo' ? (
        <Card style={{ backgroundColor: colors.surface2 }}>
          <Text style={{ color: colors.textDim, lineHeight: 20 }}>
            Demo admin: you can act on the sample accounts. Real members show without their name, and only the Skillyard
            team can act on them.
          </Text>
        </Card>
      ) : null}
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
          <View
            style={{ backgroundColor: colors.orangeSoft, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 1 }}
          >
            <Text style={{ color: colors.orange, fontWeight: '800', fontSize: 12 }}>{disputes.length}</Text>
          </View>
        ) : null}
      </View>
      {disputes.length === 0 ? (
        <Text style={{ color: colors.textDim }}>No open disputes. Nice.</Text>
      ) : (
        disputes.map((d) => (
          <Pressable
            key={d.id}
            disabled={!d.actionable}
            accessibilityRole="button"
            accessibilityState={{ disabled: !d.actionable }}
            onPress={() => router.push(`/order/${d.id}`)}
          >
            <Card style={{ gap: 6, borderColor: d.actionable ? colors.orange : colors.border }}>
              <Text style={{ fontWeight: '800', color: colors.text }} numberOfLines={1}>
                #{d.id} · {d.listing_title}
              </Text>
              <Text style={{ color: colors.textDim, fontSize: 13 }}>
                {d.buyer_name} vs {d.seller_name} · {money(d.price + d.buyer_fee)} held
              </Text>
              {d.actionable ? (
                <>
                  <Text style={{ color: colors.text, fontSize: 14 }} numberOfLines={2}>
                    &ldquo;{d.dispute_reason}&rdquo;
                  </Text>
                  <Text style={{ color: colors.orange, fontWeight: '700', marginTop: 2 }}>Review and decide</Text>
                </>
              ) : (
                <Text style={{ color: colors.textDim, fontSize: 13 }}>
                  Between real members: the Skillyard team decides.
                </Text>
              )}
            </Card>
          </Pressable>
        ))
      )}
      {data.payouts ? (
        <>
          <Text style={ui.h2}>Payouts (sandbox)</Text>
          <Card style={{ gap: 4 }}>
            <Text style={{ color: colors.text }}>
              <Text style={{ fontWeight: '800' }}>{money(data.payouts.waiting)}</Text> waiting in{' '}
              {data.payouts.sellers_waiting} sellers&apos; wallets
            </Text>
            <Text style={{ color: colors.textDim, fontSize: 13 }}>
              {money(data.payouts.paid_30d)} paid out in the last 30 days. No real money moves.
            </Text>
          </Card>
        </>
      ) : null}
      <Text style={ui.h2}>Latest orders</Text>
      {data.orders.slice(0, 12).map((o) => (
        <OrderItem key={o.id} o={o} as="admin" />
      ))}
      <Text style={{ color: colors.textMuted, fontSize: 12, textAlign: 'center' }}>
        Members, listings, the full ledger and the audit log are on the Skillyard website admin panel.
      </Text>
    </ScrollView>
  );
}
