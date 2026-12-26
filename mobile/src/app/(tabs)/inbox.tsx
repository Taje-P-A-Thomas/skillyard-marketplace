import { router } from 'expo-router';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { SignInPrompt } from '../../components/SignInPrompt';
import { Avatar, Empty, ErrorBox, Header, Loading } from '../../components/ui';
import { useApi } from '../../lib/api';
import { ago } from '../../lib/data';
import { useSession } from '../../lib/session';
import { colors } from '../../lib/theme';

type Conv = {
  id: number;
  updated_at: string;
  listing_title: string;
  other_name: string;
  other_color: string;
  last_body: string | null;
  last_sender: number | null;
  last_at: string | null;
};

function List() {
  const { user } = useSession();
  const { data, error, loading, reload } = useApi<{ conversations: Conv[] }>('/api/conversations', 6000);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox message={error} onRetry={() => reload()} />;
  return (
    <FlatList
      data={data?.conversations ?? []}
      keyExtractor={(c) => String(c.id)}
      refreshControl={<RefreshControl refreshing={false} onRefresh={() => reload()} tintColor={colors.accent} />}
      contentContainerStyle={{ paddingBottom: 24 }}
      ListEmptyComponent={
        <Empty
          icon="chatbubbles-outline"
          title="No messages yet"
          body="Message a seller from any service page to ask questions before you book."
        />
      }
      renderItem={({ item: c }) => (
        <Pressable
          onPress={() => router.push(`/chat/${c.id}`)}
          style={({ pressed }) => ({
            flexDirection: 'row',
            gap: 12,
            paddingHorizontal: 18,
            paddingVertical: 14,
            alignItems: 'center',
            backgroundColor: pressed ? colors.surface2 : 'transparent',
          })}
        >
          <Avatar name={c.other_name} color={c.other_color} size={48} />
          <View style={{ flex: 1, gap: 2, borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: 14 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Text style={{ fontWeight: '800', color: colors.text, fontSize: 15, flex: 1 }} numberOfLines={1}>
                {c.other_name}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 12 }}>{ago(c.last_at || c.updated_at)}</Text>
            </View>
            <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '600' }} numberOfLines={1}>
              {c.listing_title}
            </Text>
            <Text style={{ color: colors.textDim, fontSize: 14 }} numberOfLines={1}>
              {c.last_sender === user?.id ? 'You: ' : ''}
              {c.last_body || 'No messages yet'}
            </Text>
          </View>
        </Pressable>
      )}
    />
  );
}

export default function Inbox() {
  const { user } = useSession();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Inbox" />
      {user ? (
        <List />
      ) : (
        <SignInPrompt
          title="Sign in to chat"
          body="Message sellers, share details and keep every order's history in one place."
        />
      )}
    </View>
  );
}
