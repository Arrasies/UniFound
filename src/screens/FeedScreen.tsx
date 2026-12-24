import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  RefreshControl,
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
import { LostItem, MainTabParamList, RootStackParamList } from '../types';

type FeedNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Feed'>,
  NativeStackNavigationProp<RootStackParamList>
>;

type FilterType = 'all' | 'lost' | 'found';

export default function FeedScreen() {
  const navigation = useNavigation<FeedNavigationProp>();
  const [items, setItems] = useState<LostItem[]>([]);
  const [university, setUniversity] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');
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
      const matchesQuery =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.location_text.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchesType && matchesQuery;
    });
  }, [items, filter, searchQuery]);

  const renderItem = ({ item }: { item: LostItem }) => {
    const isLost = item.type === 'lost';
    const isResolved = item.status === 'resolved';

    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.85}
        onPress={() => navigation.navigate('ItemDetail', { item })}
      >
        {item.image_url ? (
          <Image source={{ uri: item.image_url }} style={styles.thumbnail} />
        ) : (
          <View style={styles.placeholderBox}>
            <Ionicons name="image-outline" size={32} color="#9CA3AF" />
          </View>
        )}

        <View style={styles.cardBody}>
          <View style={styles.badgeRow}>
            <View
              style={[
                styles.badge,
                isLost ? styles.lostBadge : styles.foundBadge,
              ]}
            >
              <Text
                style={[
                  styles.badgeText,
                  isLost ? styles.lostBadgeText : styles.foundBadgeText,
                ]}
              >
                {isLost ? 'Kayıp' : 'Bulundu'}
              </Text>
            </View>

            {isResolved && (
              <View style={[styles.badge, styles.resolvedBadge]}>
                <Text style={styles.resolvedBadgeText}>
                  {isLost ? 'Teslim Alındı' : 'Teslim Edildi'}
                </Text>
              </View>
            )}
          </View>

          <Text style={styles.title} numberOfLines={1}>
            {item.title}
          </Text>

          <View style={styles.metaRow}>
            <Ionicons name="location-outline" size={14} color="#6B7280" />
            <Text style={styles.metaText} numberOfLines={1}>
              {item.location_text}
            </Text>
          </View>

          <View style={styles.metaRow}>
            <Ionicons name="pricetag-outline" size={14} color="#6B7280" />
            <Text style={styles.metaText}>{item.category}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {university ? (
        <View style={styles.campusBanner}>
          <Ionicons name="school-outline" size={16} color="#1D4ED8" />
          <Text style={styles.campusText} numberOfLines={1}>
            {university}
          </Text>
        </View>
      ) : null}

      <View style={styles.searchContainer}>
        <Ionicons name="search-outline" size={18} color="#6B7280" />
        <TextInput
          style={styles.searchInput}
          placeholder="Eşya, fakülte veya kategori ara..."
          placeholderTextColor="#9CA3AF"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={18} color="#9CA3AF" />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.filterRow}>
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
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => setFilter(tab.key)}
            >
              <Text
                style={[
                  styles.filterChipText,
                  active && styles.filterChipTextActive,
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {errorMsg && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{errorMsg}</Text>
        </View>
      )}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2563EB" />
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
            />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Ionicons name="cube-outline" size={48} color="#9CA3AF" />
              <Text style={styles.emptyTitle}>Bu kampüste henüz ilan yok</Text>
              <Text style={styles.emptySub}>
                Alt menüdeki "İlan Ekle" sekmesinden ilk ilanı paylaşabilirsin.
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F4F6' },
  campusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    gap: 8,
  },
  campusText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 8,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 15, color: '#111827' },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  filterChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    alignItems: 'center',
  },
  filterChipActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  filterChipText: { fontSize: 13, fontWeight: '600', color: '#374151' },
  filterChipTextActive: { color: '#FFFFFF' },
  listContent: { paddingHorizontal: 16, paddingBottom: 24 },
  emptyList: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  card: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
    gap: 12,
  },
  thumbnail: { width: 92, height: 92, borderRadius: 10, backgroundColor: '#E5E7EB' },
  placeholderBox: {
    width: 92,
    height: 92,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardBody: { flex: 1, justifyContent: 'space-between' },
  badgeRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  lostBadge: { backgroundColor: '#FEE2E2' },
  lostBadgeText: { color: '#B91C1C' },
  foundBadge: { backgroundColor: '#DCFCE7' },
  foundBadgeText: { color: '#15803D' },
  resolvedBadge: { backgroundColor: '#E0E7FF' },
  resolvedBadgeText: { color: '#3730A3', fontSize: 11, fontWeight: '700' },
  badgeText: { fontSize: 11, fontWeight: '700' },
  title: { fontSize: 16, fontWeight: '700', color: '#111827', marginTop: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  metaText: { fontSize: 13, color: '#6B7280', flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: '#374151', marginTop: 12 },
  emptySub: { fontSize: 13, color: '#6B7280', textAlign: 'center', marginTop: 6 },
  errorBox: {
    backgroundColor: '#FEE2E2',
    marginHorizontal: 16,
    padding: 10,
    borderRadius: 8,
    marginBottom: 8,
  },
  errorText: { color: '#DC2626', fontSize: 13 },
});