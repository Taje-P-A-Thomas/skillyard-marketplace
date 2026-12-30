import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { GigCard } from '../components/GigCard';
import { Empty, ErrorBox, Header, Loading } from '../components/ui';
import { useApi } from '../lib/api';
import { cat, CATEGORIES, type Listing } from '../lib/data';
import { colors } from '../lib/theme';

/** Quick filters: each sets one search parameter on the server (see GET /api/listings). */
const FILTERS = [
  { key: 'max', value: '5000', label: 'Up to J$5k' },
  { key: 'max', value: '10000', label: 'Up to J$10k' },
  { key: 'rating', value: '4.5', label: '4.5 stars +' },
  { key: 'days', value: '3', label: 'Within 3 days' },
] as const;
type FilterKey = (typeof FILTERS)[number]['key'];

const SORTS = [
  { id: 'popular', label: 'Popular' },
  { id: 'rating', label: 'Top rated' },
  { id: 'price', label: 'Lowest price' },
  { id: 'new', label: 'Newest' },
];

/** A filter chip; defined once here so it isn't recreated on every render. */
const Chip = ({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    accessibilityState={{ selected: on }}
    style={{
      paddingHorizontal: 14,
      minHeight: 44,
      borderRadius: 999,
      justifyContent: 'center',
      backgroundColor: on ? colors.ink : colors.surface,
      borderWidth: 1,
      borderColor: on ? colors.ink : colors.border,
    }}
  >
    <Text style={{ color: on ? '#fff' : colors.text, fontWeight: '700', fontSize: 13 }}>{label}</Text>
  </Pressable>
);

export default function Search() {
  const p = useLocalSearchParams<{ q?: string; category?: string; sort?: string }>();
  const [text, setText] = useState(p.q ?? '');
  const [q, setQ] = useState(p.q ?? '');
  const [category, setCategory] = useState(p.category ?? '');
  const [sort, setSort] = useState(p.sort ?? 'popular');
  const [filters, setFilters] = useState<Partial<Record<FilterKey, string>>>({});
  const toggle = (key: FilterKey, value: string) =>
    setFilters((f) => ({ ...f, [key]: f[key] === value ? undefined : value }));
  const active = Object.fromEntries(Object.entries(filters).filter(([, v]) => v)) as Record<string, string>;
  const qs = new URLSearchParams({
    ...(q ? { q } : {}),
    ...(category ? { category } : {}),
    ...active,
    sort,
  }).toString();
  const { data, error, loading, reload } = useApi<{ listings: Listing[] }>(`/api/listings?${qs}`);
  const title = category ? cat(category).name : q ? `"${q}"` : 'All services';

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header back title={title} subtitle={data ? `${data.listings.length} services` : undefined} />
      <View style={{ paddingHorizontal: 18, gap: 10 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: colors.surface,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: colors.border,
            paddingHorizontal: 12,
            height: 46,
          }}
        >
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            accessibilityLabel="Search services"
            value={text}
            onChangeText={setText}
            onSubmitEditing={() => setQ(text.trim())}
            returnKeyType="search"
            placeholder="Search services"
            placeholderTextColor={colors.textMuted}
            style={{ flex: 1, paddingHorizontal: 10, fontSize: 15, color: colors.text, height: '100%' }}
          />
          {text ? (
            <Pressable
              style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
              accessibilityLabel="Clear search"
              onPress={() => {
                setText('');
                setQ('');
              }}
            >
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <Chip on={!category} label="All" onPress={() => setCategory('')} />
          {CATEGORIES.map((c) => (
            <Chip key={c.id} on={category === c.id} label={c.name} onPress={() => setCategory(c.id)} />
          ))}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {FILTERS.map((f) => (
            <Chip
              key={f.key + f.value}
              on={filters[f.key] === f.value}
              label={f.label}
              onPress={() => toggle(f.key, f.value)}
            />
          ))}
        </ScrollView>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 14, paddingVertical: 2 }}
        >
          {SORTS.map((s) => (
            <Pressable
              key={s.id}
              onPress={() => setSort(s.id)}
              style={{ minHeight: 44, justifyContent: 'center' }}
              accessibilityRole="button"
              accessibilityState={{ selected: sort === s.id }}
            >
              <Text
                style={{
                  color: sort === s.id ? colors.accent : colors.textDim,
                  fontWeight: sort === s.id ? '800' : '600',
                  fontSize: 14,
                }}
              >
                {s.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorBox message={error} onRetry={() => reload()} />
      ) : (
        <FlatList
          data={data?.listings ?? []}
          keyExtractor={(l) => String(l.id)}
          contentContainerStyle={{ padding: 18, gap: 14 }}
          renderItem={({ item, index }) => <GigCard index={index} l={item} />}
          ListEmptyComponent={
            <Empty
              icon="search"
              title="Nothing matches yet"
              body={
                Object.keys(active).length
                  ? 'Try a bigger budget or turn a filter off.'
                  : 'Try another word or a different category.'
              }
            />
          }
        />
      )}
    </View>
  );
}
