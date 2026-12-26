import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GigCard } from '../../components/GigCard';
import { ErrorBox, Loading, styles as ui } from '../../components/ui';
import { useApi } from '../../lib/api';
import { CATEGORIES, type Listing } from '../../lib/data';
import { useSession } from '../../lib/session';
import { colors } from '../../lib/theme';
import { Image as RNImage } from 'react-native';

export default function Explore() {
  const insets = useSafeAreaInsets();
  const { user } = useSession();
  const [q, setQ] = useState('');
  const popular = useApi<{ listings: Listing[] }>('/api/listings?sort=popular');
  const fresh = useApi<{ listings: Listing[] }>('/api/listings?sort=new');
  const search = () => router.push({ pathname: '/search', params: { q: q.trim() } });

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingBottom: 32 }}
      refreshControl={
        <RefreshControl
          refreshing={false}
          onRefresh={() => {
            popular.reload();
            fresh.reload();
          }}
          tintColor={colors.accent}
        />
      }
    >
      <LinearGradient
        colors={['#065F46', '#059669']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          paddingTop: insets.top + 16,
          paddingHorizontal: 20,
          paddingBottom: 26,
          borderBottomLeftRadius: 32,
          borderBottomRightRadius: 32,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <RNImage
            source={require('../../../assets/logo.png')}
            style={{ width: 34, height: 34, borderRadius: 12 }}
            accessibilityLabel="Skillyard logo"
          />
          <Text style={{ color: '#fff', fontWeight: '900', fontSize: 20, letterSpacing: -0.4, flex: 1 }}>
            skillyard
          </Text>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              backgroundColor: 'rgba(255,255,255,0.16)',
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 999,
            }}
          >
            <Ionicons name="location" size={13} color="#fff" />
            <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>Jamaica</Text>
          </View>
        </View>
        <Text
          style={{ color: '#fff', fontSize: 28, fontWeight: '900', marginTop: 22, letterSpacing: -0.6, lineHeight: 33 }}
        >
          {user ? `Wah gwaan, ${user.name.split(' ')[0]}.` : 'Hire the best local talent.'}
        </Text>
        <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 15, marginTop: 6 }}>
          Pay into escrow. Release it when you're happy.
        </Text>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: '#fff',
            borderRadius: 18,
            marginTop: 18,
            paddingLeft: 14,
            paddingRight: 6,
            height: 52,
          }}
        >
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            accessibilityLabel="Search services"
            value={q}
            onChangeText={setQ}
            onSubmitEditing={search}
            returnKeyType="search"
            placeholder="Logo, plumber, maths tutor..."
            placeholderTextColor={colors.textMuted}
            style={{ flex: 1, fontSize: 15, color: colors.text, paddingHorizontal: 10, height: '100%' }}
          />
          <Pressable
            accessibilityLabel="Search"
            onPress={search}
            style={{
              backgroundColor: colors.accent,
              borderRadius: 14,
              width: 40,
              height: 40,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="arrow-forward" size={18} color="#fff" />
          </Pressable>
        </View>
      </LinearGradient>

      <View style={{ paddingHorizontal: 20, marginTop: 22 }}>
        <Text style={ui.h2}>Browse by category</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
          {CATEGORIES.map((c) => (
            <Pressable
              key={c.id}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/search', params: { category: c.id } })}
              style={({ pressed }) => ({
                width: '21%',
                flexGrow: 1,
                minWidth: 70,
                alignItems: 'center',
                gap: 7,
                paddingVertical: 12,
                backgroundColor: colors.surface,
                borderRadius: 18,
                borderWidth: 1,
                borderColor: colors.border,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <LinearGradient
                colors={[c.from, c.to]}
                style={{ width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}
              >
                <Ionicons name={c.icon} size={20} color="#fff" />
              </LinearGradient>
              <Text
                style={{ fontSize: 12, fontWeight: '700', color: colors.text, textAlign: 'center' }}
                numberOfLines={1}
              >
                {c.name.split(' ')[0]}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={{ marginTop: 26 }}>
        <View
          style={{
            paddingHorizontal: 20,
            flexDirection: 'row',
            alignItems: 'baseline',
            justifyContent: 'space-between',
          }}
        >
          <Text style={ui.h2}>Popular right now</Text>
          <Pressable
            style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
            onPress={() => router.push({ pathname: '/search', params: { sort: 'popular' } })}
          >
            <Text style={{ color: colors.accent, fontWeight: '700' }}>See all</Text>
          </Pressable>
        </View>
        {popular.loading && !popular.data ? (
          <View style={{ height: 200 }}>
            <Loading />
          </View>
        ) : popular.error ? (
          <View style={{ height: 220 }}>
            <ErrorBox message={popular.error} onRetry={() => popular.reload()} />
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 20, gap: 14, paddingVertical: 12 }}
          >
            {popular.data?.listings.slice(0, 6).map((l, i) => (
              <GigCard index={i} key={l.id} l={l} wide />
            ))}
          </ScrollView>
        )}
      </View>

      <View style={{ paddingHorizontal: 20, marginTop: 14 }}>
        <Text style={ui.h2}>New on Skillyard</Text>
        <View style={{ gap: 14, marginTop: 12 }}>
          {fresh.data?.listings.slice(0, 6).map((l, i) => (
            <GigCard index={i} key={l.id} l={l} />
          ))}
        </View>
      </View>

      <View
        style={{
          marginHorizontal: 20,
          marginTop: 24,
          padding: 18,
          borderRadius: 21,
          backgroundColor: colors.accentSoft,
          gap: 10,
        }}
      >
        <Text style={{ fontWeight: '800', color: colors.accentDark, fontSize: 16 }}>How escrow works</Text>
        {[
          ['card', 'You pay when you book. Skillyard holds the money.'],
          ['chatbubbles', 'Chat with the seller while they work.'],
          ['checkmark-circle', 'Approve the delivery and the seller gets paid.'],
        ].map(([icon, text]) => (
          <View key={text} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <Ionicons name={icon as 'card'} size={18} color={colors.accentDark} />
            <Text style={{ color: colors.text, flex: 1, fontSize: 14 }}>{text}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
