import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, ErrorBox, Header, Loading, StatusBadge } from '../../components/ui';
import { api } from '../../lib/api';
import { clock, money } from '../../lib/data';
import { useSession } from '../../lib/session';
import { colors } from '../../lib/theme';

type Msg = {
  id: number;
  sender_id: number;
  body: string;
  kind: string;
  created_at: string;
  sender_name: string;
  sender_color: string;
};
type Info = {
  listing_id: number;
  listing_title: string;
  buyer_id: number;
  buyer_name: string;
  buyer_color: string;
  seller_id: number;
  seller_name: string;
  seller_color: string;
};
type Res = { info: Info; messages: Msg[]; orders: { id: number; status: string; package: string; price: number }[] };

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { user, say } = useSession();
  const [info, setInfo] = useState<Info | null>(null);
  const [orders, setOrders] = useState<Res['orders']>([]);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const last = useRef(0);
  const list = useRef<FlatList<Msg>>(null);

  const poll = useCallback(async () => {
    try {
      const r = await api<Res>(`/api/conversations/${id}?after=${last.current}`);
      setInfo(r.info);
      setOrders(r.orders);
      if (r.messages.length) {
        last.current = r.messages[r.messages.length - 1].id;
        setMsgs((m) => [...m, ...r.messages.filter((x) => !m.some((y) => y.id === x.id))]);
      }
      setError(null);
    } catch (e) {
      if (!info) setError((e as Error).message);
    }
  }, [id, info]);

  useEffect(() => {
    poll();
    const t = setInterval(poll, 3000);
    return () => clearInterval(t);
  }, [poll]);

  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setSending(true);
    setText('');
    try {
      await api(`/api/conversations/${id}`, { body: { body } });
      await poll();
    } catch (e) {
      setText(body);
      say((e as Error).message);
    } finally {
      setSending(false);
    }
  };

  if (error) return <ErrorBox message={error} onRetry={poll} />;
  if (!info) return <Loading />;
  const other =
    user?.id === info.buyer_id
      ? { name: info.seller_name, color: info.seller_color }
      : { name: info.buyer_name, color: info.buyer_color };
  const order = orders[0];

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Header
        back
        title={other.name}
        subtitle={info.listing_title}
        right={<Avatar name={other.name} color={other.color} size={36} />}
      />
      {order ? (
        <Pressable
          onPress={() => router.push(`/order/${order.id}`)}
          style={{
            marginHorizontal: 18,
            marginBottom: 8,
            padding: 12,
            borderRadius: 16,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <Ionicons name="cube-outline" size={18} color={colors.accent} />
          <Text style={{ flex: 1, color: colors.text, fontWeight: '600' }} numberOfLines={1}>
            Order #{order.id} · {money(order.price)}
          </Text>
          <StatusBadge status={order.status} />
          <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
        </Pressable>
      ) : (
        <Pressable
          onPress={() => router.push(`/gig/${info.listing_id}`)}
          style={{
            marginHorizontal: 18,
            marginBottom: 8,
            padding: 12,
            borderRadius: 16,
            backgroundColor: colors.accentSoft,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <Ionicons name="pricetag-outline" size={18} color={colors.accentDark} />
          <Text style={{ flex: 1, color: colors.accentDark, fontWeight: '700' }} numberOfLines={1}>
            View the service and book
          </Text>
          <Ionicons name="chevron-forward" size={16} color={colors.accentDark} />
        </Pressable>
      )}
      <FlatList
        focusable
        accessibilityLabel="Messages"
        ref={list}
        data={msgs}
        keyExtractor={(m) => String(m.id)}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
        ListEmptyComponent={
          <Text style={{ textAlign: 'center', color: colors.textMuted, marginTop: 40 }}>
            Say hello and describe what you need.
          </Text>
        }
        renderItem={({ item: m }) => {
          if (m.kind === 'event')
            return (
              <View
                style={{
                  alignSelf: 'center',
                  flexDirection: 'row',
                  gap: 6,
                  alignItems: 'center',
                  backgroundColor: colors.surface2,
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 14,
                  maxWidth: '92%',
                }}
              >
                <Ionicons name="information-circle" size={15} color={colors.textDim} />
                <Text style={{ color: colors.textDim, fontSize: 13, flexShrink: 1 }}>{m.body}</Text>
              </View>
            );
          const mine = m.sender_id === user?.id;
          return (
            <View
              style={{
                alignSelf: mine ? 'flex-end' : 'flex-start',
                maxWidth: '80%',
                backgroundColor: mine ? colors.accent : colors.surface,
                borderRadius: 21,
                borderBottomRightRadius: mine ? 4 : 18,
                borderBottomLeftRadius: mine ? 18 : 4,
                paddingHorizontal: 14,
                paddingVertical: 9,
                borderWidth: mine ? 0 : 1,
                borderColor: colors.border,
              }}
            >
              <Text style={{ color: mine ? '#fff' : colors.text, fontSize: 15, lineHeight: 21 }}>{m.body}</Text>
              <Text
                style={{
                  color: mine ? 'rgba(255,255,255,0.92)' : colors.textMuted,
                  fontSize: 11,
                  marginTop: 3,
                  alignSelf: 'flex-end',
                }}
              >
                {clock(m.created_at)}
              </Text>
            </View>
          );
        }}
      />
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-end',
          gap: 8,
          paddingHorizontal: 12,
          paddingTop: 8,
          paddingBottom: insets.bottom + 8,
          backgroundColor: colors.surface,
          borderTopWidth: 1,
          borderTopColor: colors.border,
        }}
      >
        <TextInput
          accessibilityLabel="Message"
          value={text}
          onChangeText={setText}
          placeholder="Message"
          placeholderTextColor={colors.textMuted}
          multiline
          style={{
            flex: 1,
            maxHeight: 120,
            minHeight: 44,
            backgroundColor: colors.bg,
            borderRadius: 25,
            paddingHorizontal: 16,
            paddingTop: 12,
            paddingBottom: 12,
            fontSize: 15,
            color: colors.text,
          }}
          onSubmitEditing={send}
          blurOnSubmit={false}
        />
        <Pressable
          accessibilityLabel="Send"
          onPress={send}
          disabled={sending || !text.trim()}
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: text.trim() ? colors.accent : colors.surface2,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="send" size={18} color={text.trim() ? '#fff' : colors.textMuted} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
