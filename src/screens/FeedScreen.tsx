import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  CompositeNavigationProp,
  useFocusEffect,
  useNavigation,
} from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { useTheme } from '../context/ThemeContext';
import { LostItem, MainTabParamList, RootStackParamList } from '../types';

type FeedNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Feed'>,
  NativeStackNavigationProp<RootStackParamList>
>;

type FilterType = 'all' | 'lost' | 'found';

const CATEGORY_FILTERS = [
  'Tümü',
  'Elektronik',
  'Cüzdan / Kart',
  'Anahtar',
  'Kıyafet',
  'Kitap / Kırtasiye',
  'Diğer',
];

function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'Az önce';
  if (minutes < 60) return `${minutes} dk önce`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} saat önce`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} gün önce`;
  return new Date(isoDate).toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'short',
  });
}

export default function FeedScreen() {
  const navigation = useNavigation<FeedNavigationProp>();
  const { colors } = useTheme();

  const [items, setItems] = useState<LostItem[]>([]);
  const [university, setUniversity] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');
  const [selectedCategory, setSelectedCategory] = useState('Tümü');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchItems = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setErrorMsg(null);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const userUni =
      (user?.user_metadata?.university as string | undefined) ?? '';
    setUniversity(userUni);

    let query = supabase
      .from('lost_items')
      .select('*')
      .order('created_at', { ascending: false });

    if (userUni) {
      query = query.eq('university', userUni);
    }

    const { data, error } = await query;

    if (error) {
      setErrorMsg('İlanlar yüklenirken bir hata oluştu.');
    } else {
      setItems((data as LostItem[]) ?? []);
    }

    setLoading(false);
    setRefreshing(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchItems();
    }, [fetchItems])
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchesType = filter === 'all' || item.type === filter;
      const matchesCategory =
        selectedCategory === 'Tümü' || item.category === selectedCategory;
      const matchesQuery =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.location_text.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchesType && matchesCategory && matchesQuery;
    });
  }, [items, filter, selectedCategory, searchQuery]);

  const renderItem = ({ item }: { item: LostItem }) => {
    const isLost = item.type === 'lost';
    const isResolved = item.status === 'resolved';

    return (
      <TouchableOpacity
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
        activeOpacity={0.85}
        onPress={() => navigation.navigate('ItemDetail', { item })}
      >
        {item.image_url ? (
          <Image
            source={{ uri: item.image_url }}
            style={[
              styles.thumbnail,
              { backgroundColor: colors.placeholderBg },
            ]}
          />
        ) : (
          <View
            style={[
              styles.placeholderBox,
              { backgroundColor: colors.cardElevated },
            ]}
          >
            <Ionicons
              name="image-outline"
              size={30}
              color={colors.textMuted}
            />
          </View>
        )}

        <View style={styles.cardBody}>
          <View style={styles.topRow}>
            <View style={styles.badgeRow}>
              <View
                style={[
                  styles.badge,
                  {
                    backgroundColor: isLost
                      ? colors.dangerSoft
                      : colors.successSoft,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    { color: isLost ? colors.dangerText : colors.successText },
                  ]}
                >
                  {isLost ? 'Kayıp' : 'Bulundu'}
                </Text>
              </View>

              {isResolved && (
                <View
                  style={[
                    styles.badge,
                    { backgroundColor: colors.resolvedSoft },
                  ]}
                >
                  <Text
                    style={[styles.badgeText, { color: colors.resolvedText }]}
                  >
                    {isLost ? 'Teslim Alındı' : 'Teslim Edildi'}
                  </Text>
                </View>
              )}
            </View>

            <Text style={[styles.timeText, { color: colors.textMuted }]}>
              {formatRelativeTime(item.created_at)}
            </Text>
          </View>

          <Text
            style={[styles.title, { color: colors.text }]}
            numberOfLines={1}
          >
            {item.title}
          </Text>

          <View style={styles.metaRow}>
            <Ionicons
              name="location-outline"
              size={14}
              color={colors.primary}
            />
            <Text
              style={[styles.metaText, { color: colors.textSecondary }]}
              numberOfLines={1}
            >
              {item.location_text}
            </Text>
          </View>

          <View style={styles.metaRow}>
            <Ionicons
              name="pricetag-outline"
              size={13}
              color={colors.textMuted}
            />
            <Text style={[styles.metaText, { color: colors.textMuted }]}>
              {item.category}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {university ? (
        <View
          style={[
            styles.campusBanner,
            {
              backgroundColor: colors.primarySoft,
              borderColor: colors.primaryBorder,
            },
          ]}
        >
          <Ionicons name="school-outline" size={16} color={colors.primary} />
          <Text
            style={[styles.campusText, { color: colors.primaryText }]}
            numberOfLines={1}
          >
            {university}
          </Text>
          <View
            style={[styles.countPill, { backgroundColor: colors.primary }]}
          >
            <Text style={styles.countPillText}>{filteredItems.length}</Text>
          </View>
        </View>
      ) : null}

      <View
        style={[
          styles.searchContainer,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <Ionicons name="search-outline" size={18} color={colors.textMuted} />
        <TextInput
          style={[styles.searchInput, { color: colors.text }]}
          placeholder="Eşya, fakülte veya kategori ara..."
          placeholderTextColor={colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      <View
        style={[
          styles.segmentRow,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        {(
          [
            { key: 'all', label: 'Tümü' },
            { key: 'lost', label: 'Kayıp' },
            { key: 'found', label: 'Bulundu' },
          ] as const
        ).map((tab) => {
          const active = filter === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[
                styles.segmentBtn,
                active && { backgroundColor: colors.primary },
              ]}
              onPress={() => setFilter(tab.key)}
              activeOpacity={0.85}
            >
              <Text
                style={[
                  styles.segmentText,
                  { color: active ? '#FFFFFF' : colors.textSecondary },
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.categoryBarWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroll}
        >
          {CATEGORY_FILTERS.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.catChip,
                  {
                    backgroundColor: active ? colors.primarySoft : colors.card,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => setSelectedCategory(cat)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.catChipText,
                    { color: active ? colors.primaryText : colors.textSecondary },
                  ]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {errorMsg && (
        <View
          style={[styles.errorBox, { backgroundColor: colors.dangerSoft }]}
        >
          <Text style={[styles.errorText, { color: colors.dangerText }]}>
            {errorMsg}
          </Text>
        </View>
      )}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={filteredItems}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={
            filteredItems.length === 0 ? styles.emptyList : styles.listContent
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchItems(true)}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <View
                style={[
                  styles.emptyIconWrap,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Ionicons
                  name="cube-outline"
                  size={40}
                  color={colors.textMuted}
                />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                Eşleşen ilan bulunamadı
              </Text>
              <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                Filtreleri değiştirebilir veya "İlan Ekle" sekmesinden yeni ilan
                paylaşabilirsin.
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  campusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  campusText: { flex: 1, fontSize: 13, fontWeight: '700' },
  countPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  countPillText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 8,
  },
  searchInput: { flex: 1, paddingVertical: 11, fontSize: 15 },
  segmentRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 10,
    padding: 4,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
  },
  segmentText: { fontSize: 13, fontWeight: '700' },
  categoryBarWrap: { marginTop: 10, marginBottom: 8 },
  categoryScroll: { paddingHorizontal: 16, gap: 8 },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  catChipText: { fontSize: 12, fontWeight: '600' },
  listContent: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24 },
  emptyList: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  card: {
    flexDirection: 'row',
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    gap: 12,
  },
  thumbnail: { width: 96, height: 96, borderRadius: 12 },
  placeholderBox: {
    width: 96,
    height: 96,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardBody: { flex: 1, justifyContent: 'space-between' },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  badgeRow: { flexDirection: 'row', gap: 5, flexWrap: 'wrap', flex: 1 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  timeText: { fontSize: 11, fontWeight: '500' },
  title: { fontSize: 16, fontWeight: '700', marginTop: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  metaText: { fontSize: 13, flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyTitle: { fontSize: 17, fontWeight: '700', marginTop: 14 },
  emptySub: { fontSize: 13, textAlign: 'center', marginTop: 6, lineHeight: 19 },
  errorBox: {
    marginHorizontal: 16,
    padding: 10,
    borderRadius: 10,
    marginBottom: 8,
  },
  errorText: { fontSize: 13, fontWeight: '600' },
});