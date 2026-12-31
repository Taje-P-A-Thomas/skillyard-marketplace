import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ErrorBox,
  Field,
  GigArt,
  Header,
  Loading,
  Row,
  StatusBadge,
  styles as ui,
} from '../../components/ui';
import { api, useApi } from '../../lib/api';
import { ago, money, pkgLabel, type OrderStatus } from '../../lib/data';
import { openPaypalCheckout, useOnReturnToApp, usePaypal } from '../../lib/paypal';
import { useSession } from '../../lib/session';
import { colors } from '../../lib/theme';

type Ledger = { kind: string; amount: number; note: string; created_at: string };
type Order = {
  id: number;
  status: OrderStatus;
  package: string;
  price: number;
  buyer_fee: number;
  commission: number;
  days: number;
  requirements: string;
  delivery_note: string | null;
  dispute_reason: string | null;
  resolution: string | null;
  created_at: string;
  buyer_id: number;
  seller_id: number;
  conversation_id: number | null;
  listing_title: string;
  category: string;
  buyer_name: string;
  buyer_color: string;
  seller_name: string;
  seller_color: string;
  review: { rating: number; body: string } | null;
  ledger: Ledger[];
};

const STEPS = ['Paid', 'Working', 'Delivered', 'Paid out'];
function stepOf(s: OrderStatus) {
  return s === 'awaiting_payment'
    ? -1
    : s === 'in_progress' || s === 'disputed'
      ? 1
      : s === 'delivered'
        ? 2
        : s === 'completed'
          ? 3
          : 0;
}

export default function OrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, say, refresh } = useSession();
  const { data, error, loading, reload, setData } = useApi<{ order: Order }>(`/api/orders/${id}`, 8000);
  const [mode, setMode] = useState<null | 'deliver' | 'revision' | 'dispute' | 'resolve'>(null);
  const [note, setNote] = useState('');
  const [stars, setStars] = useState(5);
  const [busy, setBusy] = useState<string | null>(null);
  const paypal = usePaypal();
  // Coming back from the PayPal test checkout in the browser: show the new state at once.
  useOnReturnToApp(() => reload(true));

  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox message={error ?? 'Not found'} onRetry={() => reload()} />;
  const o = data.order;
  const isBuyer = user?.id === o.buyer_id;
  const isSeller = user?.id === o.seller_id;
  const isAdmin = user?.role === 'admin';
  const step = stepOf(o.status);
  const held = o.price + o.buyer_fee;
  const net = o.price - o.commission;

  const act = async (action: string, payload: Record<string, unknown> = {}, done?: string) => {
    setBusy(action);
    try {
      const r = await api<{ order: Order }>(`/api/orders/${o.id}`, { body: { action, ...payload } });
      setData(r);
      setMode(null);
      setNote('');
      if (done) say(done);
      if (action === 'approve' || action === 'resolve' || action === 'cancel') refresh();
    } catch (e) {
      say((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const payWithPaypal = async () => {
    setBusy('paypal');
    try {
      await openPaypalCheckout(o.id);
    } catch (e) {
      say((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const noteBox = ({
    label,
    placeholder,
    action,
    cta,
    payload,
    done,
  }: {
    label: string;
    placeholder: string;
    action: string;
    cta: string;
    payload: (n: string) => Record<string, unknown>;
    done: string;
  }) => (
    <View style={{ gap: 10 }}>
      <Field label={label} value={note} onChangeText={setNote} multiline placeholder={placeholder} autoFocus />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button
          title="Back"
          kind="ghost"
          onPress={() => {
            setMode(null);
            setNote('');
          }}
          style={{ flex: 1 }}
        />
        <Button
          title={cta}
          onPress={() => act(action, payload(note), done)}
          busy={busy === action}
          style={{ flex: 2 }}
          kind={action === 'dispute' ? 'danger' : 'primary'}
        />
      </View>
    </View>
  );

  let next: React.ReactNode = null;
  if (mode === 'deliver')
    next = noteBox({
      label: 'Delivery note',
      placeholder: "What are you delivering? Links, files, what's included...",
      action: 'deliver',
      cta: 'Deliver work',
      payload: (n: string) => ({ note: n }),
      done: 'Delivered. The buyer has been told.',
    });
  else if (mode === 'revision')
    next = noteBox({
      label: 'What should change?',
      placeholder: 'Be specific so the seller can fix it fast',
      action: 'revision',
      cta: 'Ask for changes',
      payload: (n: string) => ({ note: n }),
      done: 'Sent back to the seller',
    });
  else if (mode === 'dispute')
    next = noteBox({
      label: 'What went wrong?',
      placeholder: 'Explain the problem. The money stays held while Skillyard reviews it.',
      action: 'dispute',
      cta: 'Open dispute',
      payload: (n: string) => ({ reason: n }),
      done: 'Dispute opened. The money stays held.',
    });
  else if (isSeller && o.status === 'in_progress')
    next = (
      <View style={{ gap: 10 }}>
        <Text style={{ color: colors.textDim }}>
          Due in {o.days} day{o.days === 1 ? '' : 's'} from payment. You get {money(net)} after approval.
        </Text>
        <Button title="Deliver work" icon="paper-plane" onPress={() => setMode('deliver')} />
        <Button
          title="Cancel and refund buyer"
          kind="ghost"
          onPress={() => act('cancel', {}, 'Cancelled. The buyer was refunded.')}
          busy={busy === 'cancel'}
        />
      </View>
    );
  else if (isBuyer && o.status === 'in_progress')
    next = (
      <View style={{ gap: 10 }}>
        <Text style={{ color: colors.textDim }}>
          {o.seller_name.split(' ')[0]} is working on it. Your {money(held)} is held in escrow.
        </Text>
        <Button
          title="Cancel for a full refund"
          kind="ghost"
          onPress={() => act('cancel', {}, `Cancelled. ${money(held)} refunded.`)}
          busy={busy === 'cancel'}
        />
        <Pressable onPress={() => setMode('dispute')}>
          <Text style={{ color: colors.danger, fontWeight: '700', textAlign: 'center', paddingVertical: 6 }}>
            Report a problem
          </Text>
        </Pressable>
      </View>
    );
  else if (isBuyer && o.status === 'delivered')
    next = (
      <View style={{ gap: 10 }}>
        <Text style={{ color: colors.textDim }}>
          Happy with it? Approving releases {money(net)} to {o.seller_name.split(' ')[0]}.
        </Text>
        <Button
          title="Approve and release payment"
          icon="checkmark-circle"
          onPress={() => act('approve', {}, 'Approved. The seller has been paid.')}
          busy={busy === 'approve'}
        />
        <Button title="Ask for changes" kind="ghost" onPress={() => setMode('revision')} />
        <Pressable onPress={() => setMode('dispute')}>
          <Text style={{ color: colors.danger, fontWeight: '700', textAlign: 'center', paddingVertical: 6 }}>
            Open a dispute
          </Text>
        </Pressable>
      </View>
    );
  else if (isSeller && o.status === 'delivered')
    next = (
      <Text style={{ color: colors.textDim }}>
        Waiting for {o.buyer_name.split(' ')[0]} to approve. {money(net)} is ready to release to you.
      </Text>
    );
  else if (isAdmin && o.status === 'disputed')
    next = (
      <View style={{ gap: 10 }}>
        <Text style={{ color: colors.textDim }}>Decide where the {money(held)} goes.</Text>
        <Button
          title={`Refund buyer ${money(held)}`}
          kind="danger"
          onPress={() => act('resolve', { resolution: 'refund' }, 'Buyer refunded')}
          busy={busy === 'resolve'}
        />
        <Button
          title={`Release ${money(net)} to seller`}
          onPress={() => act('resolve', { resolution: 'release' }, 'Payment released to seller')}
        />
      </View>
    );
  else if (o.status === 'disputed')
    next = (
      <Text style={{ color: colors.textDim }}>
        Skillyard is reviewing this order. The money stays held until it's settled.
      </Text>
    );
  else if (isBuyer && o.status === 'completed' && !o.review)
    next = (
      <View style={{ gap: 10 }}>
        <Text style={{ fontWeight: '700', color: colors.text }}>How did it go?</Text>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable key={n} accessibilityLabel={`${n} stars`} onPress={() => setStars(n)}>
              <Ionicons name={n <= stars ? 'star' : 'star-outline'} size={32} color={colors.gold} />
            </Pressable>
          ))}
        </View>
        <Field value={note} onChangeText={setNote} multiline placeholder="A few words for other buyers" />
        <Button
          title="Post review"
          onPress={() => act('review', { rating: stars, body: note }, 'Thanks for the review')}
          busy={busy === 'review'}
        />
      </View>
    );
  else if (o.status === 'completed')
    next = (
      <Text style={{ color: colors.textDim }}>
        All done. {money(net)} was paid to {o.seller_name.split(' ')[0]}.
      </Text>
    );
  else if (o.status === 'awaiting_payment' && isBuyer)
    next = (
      <View style={{ gap: 10 }}>
        <Button
          title={`Pay ${money(held)} into escrow`}
          onPress={() => act('pay', {}, 'Paid into escrow')}
          busy={busy === 'pay'}
        />
        {paypal ? (
          <>
            <Button
              title="Pay with PayPal (test)"
              icon="logo-paypal"
              kind="ghost"
              onPress={payWithPaypal}
              busy={busy === 'paypal'}
            />
            <Text style={{ color: colors.textDim, fontSize: 13 }}>
              PayPal sandbox test, no real money. It opens in your browser; this order updates when you come back.
            </Text>
          </>
        ) : null}
      </View>
    );
  else
    next = (
      <Text style={{ color: colors.textDim }}>
        {o.resolution ? `Resolution: ${o.resolution}` : 'This order is closed.'}
      </Text>
    );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header
        back
        title={`Order #${o.id}`}
        subtitle={`${pkgLabel(o.package)} · placed ${ago(o.created_at)}`}
        right={<StatusBadge status={o.status} />}
      />
      <ScrollView
        contentContainerStyle={{ padding: 18, gap: 14, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={() => reload()} tintColor={colors.accent} />}
        keyboardShouldPersistTaps="handled"
      >
        <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <GigArt category={o.category} height={60} radius={14} size={24} style={{ width: 60 }} />
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={{ fontWeight: '700', color: colors.text, fontSize: 15 }} numberOfLines={2}>
              {o.listing_title}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Avatar name={o.buyer_name} color={o.buyer_color} size={20} />
              <Ionicons name="arrow-forward" size={12} color={colors.textMuted} />
              <Avatar name={o.seller_name} color={o.seller_color} size={20} />
              <Text style={{ color: colors.textDim, fontSize: 13 }} numberOfLines={1}>
                {o.buyer_name.split(' ')[0]} to {o.seller_name.split(' ')[0]}
              </Text>
            </View>
          </View>
        </Card>

        {step >= 0 && o.status !== 'cancelled' && o.status !== 'refunded' ? (
          <Card style={{ flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 18 }}>
            {STEPS.map((s, i) => (
              <View key={s} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%' }}>
                  <View
                    style={{
                      flex: 1,
                      height: 3,
                      backgroundColor: i === 0 ? 'transparent' : i <= step ? colors.accent : colors.border,
                    }}
                  />
                  <View
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 14,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor:
                        i <= step
                          ? o.status === 'disputed' && i === step
                            ? colors.danger
                            : colors.accent
                          : colors.surface2,
                    }}
                  >
                    <Ionicons
                      name={
                        i <= step ? (o.status === 'disputed' && i === step ? 'alert' : 'checkmark') : 'ellipse-outline'
                      }
                      size={15}
                      color={i <= step ? '#fff' : colors.textMuted}
                    />
                  </View>
                  <View
                    style={{
                      flex: 1,
                      height: 3,
                      backgroundColor:
                        i === STEPS.length - 1 ? 'transparent' : i < step ? colors.accent : colors.border,
                    }}
                  />
                </View>
                <Text
                  style={{
                    fontSize: 12,
                    color: i <= step ? colors.text : colors.textMuted,
                    fontWeight: '600',
                    textAlign: 'center',
                  }}
                >
                  {s}
                </Text>
              </View>
            ))}
          </Card>
        ) : null}

        <Card style={{ gap: 12 }}>
          <Text style={ui.h2}>Next step</Text>
          {next}
        </Card>

        {o.conversation_id ? (
          <Button
            title="Open chat"
            icon="chatbubbles-outline"
            kind="ghost"
            onPress={() => router.push(`/chat/${o.conversation_id}`)}
          />
        ) : null}

        <Card style={{ gap: 8 }}>
          <Text style={ui.h2}>Brief from {o.buyer_name.split(' ')[0]}</Text>
          <Text style={{ color: colors.text, fontSize: 15, lineHeight: 21 }}>
            {o.requirements || 'No brief added.'}
          </Text>
          {o.delivery_note ? (
            <View style={{ marginTop: 6, backgroundColor: colors.amberSoft, padding: 12, borderRadius: 14, gap: 4 }}>
              <Text style={{ fontWeight: '800', color: colors.amber }}>Delivery</Text>
              <Text style={{ color: colors.text, lineHeight: 20 }}>{o.delivery_note}</Text>
            </View>
          ) : null}
          {o.dispute_reason ? (
            <View style={{ marginTop: 6, backgroundColor: colors.dangerSoft, padding: 12, borderRadius: 14, gap: 4 }}>
              <Text style={{ fontWeight: '800', color: colors.danger }}>Dispute</Text>
              <Text style={{ color: colors.text, lineHeight: 20 }}>{o.dispute_reason}</Text>
            </View>
          ) : null}
          {o.review ? (
            <View style={{ marginTop: 6, gap: 4 }}>
              <View style={{ flexDirection: 'row', gap: 2 }}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Ionicons
                    key={n}
                    name={n <= o.review!.rating ? 'star' : 'star-outline'}
                    size={15}
                    color={colors.gold}
                  />
                ))}
              </View>
              <Text style={{ color: colors.text }}>{o.review.body}</Text>
            </View>
          ) : null}
        </Card>

        <Card style={{ gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <Ionicons name="lock-closed" size={18} color={colors.accent} />
            <Text style={ui.h2}>Escrow</Text>
          </View>
          <Row label="Service" value={money(o.price)} />
          <Row label="Buyer service fee" value={money(o.buyer_fee)} />
          <Row label="Paid by buyer" value={money(held)} strong />
          <Row label="Skillyard commission (10%)" value={'-' + money(o.commission)} />
          <Row label="Seller receives" value={money(net)} strong />
          {o.ledger.length ? <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 8 }} /> : null}
          {o.ledger.map((g, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 }}>
              <Badge
                label={g.kind.charAt(0).toUpperCase() + g.kind.slice(1)}
                tone={
                  g.kind === 'release' ? 'green' : g.kind === 'refund' ? 'amber' : g.kind === 'hold' ? 'blue' : 'gray'
                }
              />
              <Text style={{ flex: 1, color: colors.textDim, fontSize: 13 }} numberOfLines={1}>
                {g.note}
              </Text>
              <Text style={{ fontWeight: '700', color: colors.text }}>{money(g.amount)}</Text>
            </View>
          ))}
        </Card>
      </ScrollView>
    </View>
  );
}
