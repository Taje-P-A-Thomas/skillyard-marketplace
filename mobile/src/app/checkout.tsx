import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, ErrorBox, Field, GigArt, Header, Loading, Row, styles as ui } from '../components/ui';
import { api, useApi } from '../lib/api';
import { BUYER_FEE, money, pkgLabel, type Listing, type PackageName } from '../lib/data';
import { openPaypalCheckout, usePaypal } from '../lib/paypal';
import { useSession } from '../lib/session';
import { colors } from '../lib/theme';

const CARDS = [
  { id: 'visa', brand: 'Visa', last4: '4242', from: '#1E293B', to: '#334155' },
  { id: 'mc', brand: 'Mastercard', last4: '5100', from: '#065F46', to: '#10B981' },
];

export default function Checkout() {
  const { id, pkg: pkgParam } = useLocalSearchParams<{ id: string; pkg: PackageName }>();
  const insets = useSafeAreaInsets();
  const { say } = useSession();
  const { data, error, loading, reload } = useApi<{ listing: Listing }>(`/api/listings/${id}`);
  const [pkg, setPkg] = useState<PackageName>(pkgParam || 'standard');
  const [brief, setBrief] = useState('');
  const [card, setCard] = useState('visa');
  const [busy, setBusy] = useState(false);
  const paypal = usePaypal();

  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox message={error ?? 'Not found'} onRetry={() => reload()} />;
  const l = data.listing;
  const p = l.packages[pkg];
  const fee = Math.round(p.price * BUYER_FEE);
  const usingPaypal = Boolean(paypal) && card === 'paypal';

  const pay = async () => {
    if (brief.trim().length < 10) {
      say('Tell the seller a little about what you need');
      return;
    }
    setBusy(true);
    try {
      const { id: orderId } = await api<{ id: number }>('/api/orders', {
        body: { listingId: l.id, package: pkg, requirements: brief },
      });
      if (usingPaypal) {
        // PayPal test checkout opens in the browser; the order screen refreshes when you come back.
        router.replace(`/order/${orderId}`);
        await openPaypalCheckout(orderId);
        say('Finish the PayPal test payment in your browser, then come back');
        return;
      }
      await api(`/api/orders/${orderId}`, { body: { action: 'pay' } });
      say(`${money(p.price + fee)} is held safely in escrow`);
      router.replace(`/order/${orderId}`);
    } catch (e) {
      say((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Header back title="Checkout" subtitle="Your money is held until you approve" />
      <ScrollView
        contentContainerStyle={{ padding: 18, gap: 16, paddingBottom: 130 }}
        keyboardShouldPersistTaps="handled"
      >
        <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <GigArt category={l.category} height={64} radius={14} size={26} style={{ width: 64 }} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '700', color: colors.text, fontSize: 15 }} numberOfLines={2}>
              {l.title}
            </Text>
            <Text style={{ color: colors.textDim, fontSize: 13, marginTop: 2 }}>{l.seller_name}</Text>
          </View>
        </Card>

        <View style={{ gap: 8 }}>
          <Text style={ui.h2}>Package</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(['basic', 'standard', 'premium'] as PackageName[]).map((k) => (
              <Pressable
                key={k}
                onPress={() => setPkg(k)}
                style={{
                  flex: 1,
                  padding: 12,
                  borderRadius: 16,
                  borderWidth: 2,
                  borderColor: pkg === k ? colors.accent : colors.border,
                  backgroundColor: pkg === k ? colors.accentSoft : colors.surface,
                  gap: 2,
                }}
              >
                <Text style={{ fontWeight: '800', color: colors.text }}>{pkgLabel(k)}</Text>
                <Text style={{ color: colors.textDim, fontSize: 13 }}>{money(l.packages[k].price)}</Text>
                <Text style={{ color: colors.textMuted, fontSize: 12 }}>{l.packages[k].days} days</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <Field
          label="What do you need?"
          value={brief}
          onChangeText={setBrief}
          multiline
          placeholder="Describe the job: your business name, dates, address area, style you like..."
        />

        <View style={{ gap: 8 }}>
          <Text style={ui.h2}>Pay with</Text>
          <Text style={{ color: colors.textDim, fontSize: 13 }}>Demo cards only. Nothing is charged.</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {CARDS.map((c) => (
              <Pressable
                key={c.id}
                onPress={() => setCard(c.id)}
                style={{
                  flex: 1,
                  borderRadius: 18,
                  borderWidth: 2,
                  borderColor: card === c.id ? colors.accent : 'transparent',
                }}
              >
                <LinearGradient
                  colors={[c.from, c.to]}
                  style={{ borderRadius: 16, padding: 14, height: 92, justifyContent: 'space-between' }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ color: '#fff', fontWeight: '800' }}>{c.brand}</Text>
                    {card === c.id ? <Ionicons name="checkmark-circle" size={18} color="#fff" /> : null}
                  </View>
                  <Text style={{ color: 'rgba(255,255,255,0.9)', letterSpacing: 2 }}>•••• {c.last4}</Text>
                </LinearGradient>
              </Pressable>
            ))}
          </View>
          {paypal ? (
            <Pressable
              onPress={() => setCard('paypal')}
              accessibilityRole="button"
              accessibilityLabel="Pay with PayPal, test sandbox"
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                padding: 14,
                borderRadius: 16,
                borderWidth: 2,
                borderColor: card === 'paypal' ? colors.accent : colors.border,
                backgroundColor: card === 'paypal' ? colors.accentSoft : colors.surface,
              }}
            >
              <Ionicons name="logo-paypal" size={22} color="#003087" />
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '800', color: colors.text }}>Pay with PayPal (test)</Text>
                <Text style={{ color: colors.textDim, fontSize: 13, marginTop: 2 }}>
                  PayPal sandbox, no real money. Opens in your browser. {paypal.rateText}.
                </Text>
              </View>
              {card === 'paypal' ? <Ionicons name="checkmark-circle" size={20} color={colors.accent} /> : null}
            </Pressable>
          ) : null}
        </View>

        <Card style={{ gap: 2 }}>
          <Row label={`${pkgLabel(pkg)} package`} value={money(p.price)} />
          <Row label="Service fee (5%)" value={money(fee)} />
          <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 6 }} />
          <Row label="Total held in escrow" value={money(p.price + fee)} strong />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, alignItems: 'flex-start' }}>
            <Ionicons name="shield-checkmark" size={18} color={colors.accent} />
            <Text style={{ color: colors.textDim, fontSize: 13, flex: 1, lineHeight: 18 }}>
              The seller is paid only after you approve the work. Cancel before delivery for a full refund.
            </Text>
          </View>
        </Card>
      </ScrollView>
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          padding: 18,
          paddingBottom: insets.bottom + 14,
          backgroundColor: colors.surface,
          borderTopWidth: 1,
          borderTopColor: colors.border,
        }}
      >
        <Button
          title={usingPaypal ? 'Pay with PayPal (test)' : `Pay ${money(p.price + fee)} into escrow`}
          icon={usingPaypal ? 'logo-paypal' : 'lock-closed'}
          onPress={pay}
          busy={busy}
        />
      </View>
    </KeyboardAvoidingView>
  );
}
