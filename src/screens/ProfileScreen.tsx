import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  Text,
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

type ProfileNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Profile'>,
  NativeStackNavigationProp<RootStackParamList>
>;

export default function ProfileScreen() {
  const navigation = useNavigation<ProfileNavigationProp>();
  const [userEmail, setUserEmail] = useState('');
  const [userUniversity, setUserUniversity] = useState('');
  const [myItems, setMyItems] = useState<LostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadProfileData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    setUserEmail(user.email ?? '');
    setUserUniversity(
      (user.user_metadata?.university as string | undefined) ?? ''
    );

    const { data, error } = await supabase
      .from('lost_items')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (!error) {
      setMyItems((data as LostItem[]) ?? []);
    }

    setLoading(false);
    setRefreshing(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadProfileData();
    }, [loadProfileData])
  );

  const handleSignOut = () => {
    Alert.alert('Çıkış Yap', 'Hesabından çıkış yapmak istiyor musun?', [
      { text: 'İptal', style: 'cancel' },
      {
        text: 'Çıkış Yap',
        style: 'destructive',
        onPress: async () => {
          await supabase.auth.signOut();
        },
      },
    ]);
  };

  const resolvedCount = myItems.filter((i) => i.status === 'resolved').length;

  const renderItem = ({ item }: { item: LostItem }) => {
    const isLost = item.type === 'lost';
    const isResolved = item.status === 'resolved';

    return (
      <TouchableOpacity
        style={styles.itemCard}
        activeOpacity={0.85}
        onPress={() => navigation.navigate('ItemDetail', { item })}
      >
        {item.image_url ? (
          <Image source={{ uri: item.image_url }} style={styles.thumb} />
        ) : (
          <View style={styles.thumbPlaceholder}>
            <Ionicons name="image-outline" size={24} color="#9CA3AF" />
          </View>
        )}

        <View style={styles.itemBody}>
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
          <Text style={styles.itemTitle} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={styles.itemSub} numberOfLines={1}>
            {item.location_text}
          </Text>
        </View>

        <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.profileCard}>
        <View style={styles.profileTop}>
          <View style={styles.avatar}>
            <Ionicons name="person" size={26} color="#FFFFFF" />
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.profileLabel}>Giriş Yapılan Hesap</Text>
            <Text style={styles.profileEmail} numberOfLines={1}>
              {userEmail}
            </Text>
            {userUniversity ? (
              <View style={styles.uniRow}>
                <Ionicons name="school-outline" size={14} color="#2563EB" />
                <Text style={styles.uniText} numberOfLines={1}>
                  {userUniversity}
                </Text>
              </View>
            ) : null}
          </View>
          <TouchableOpacity style={styles.logoutBtn} onPress={handleSignOut}>
            <Ionicons name="log-out-outline" size={20} color="#DC2626" />
          </TouchableOpacity>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{myItems.length}</Text>
            <Text style={styles.statLabel}>Toplam İlan</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{resolvedCount}</Text>
            <Text style={styles.statLabel}>Tamamlanan</Text>
          </View>
        </View>
      </View>

      <Text style={styles.sectionHeader}>Paylaştığım İlanlar</Text>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2563EB" />
        </View>
      ) : (
        <FlatList
          data={myItems}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={
            myItems.length === 0 ? styles.emptyList : styles.listContent
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadProfileData(true)}
            />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Ionicons name="document-text-outline" size={44} color="#9CA3AF" />
              <Text style={styles.emptyTitle}>Henüz ilanın yok</Text>
              <Text style={styles.emptySub}>
                Paylaştığın tüm kayıp ve bulundu ilanları burada listelenir.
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
  profileCard: {
    backgroundColor: '#FFFFFF',
    margin: 16,
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#2563EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileInfo: { flex: 1 },
  profileLabel: { fontSize: 12, color: '#6B7280' },
  profileEmail: { fontSize: 15, fontWeight: '700', color: '#111827', marginTop: 2 },
  uniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  uniText: { fontSize: 12, fontWeight: '600', color: '#2563EB', flex: 1 },
  logoutBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#FEE2E2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  statBox: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '800', color: '#111827' },
  statLabel: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  statDivider: { width: 1, backgroundColor: '#E5E7EB' },
  sectionHeader: {
    fontSize: 15,
    fontWeight: '700',
    color: '#374151',
    marginHorizontal: 16,
    marginBottom: 10,
  },
  listContent: { paddingHorizontal: 16, paddingBottom: 24 },
  emptyList: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
    gap: 12,
    elevation: 1,
  },
  thumb: { width: 64, height: 64, borderRadius: 8, backgroundColor: '#E5E7EB' },
  thumbPlaceholder: {
    width: 64,
    height: 64,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  itemBody: { flex: 1 },
  badgeRow: { flexDirection: 'row', gap: 6, marginBottom: 4 },
  badge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5 },
  badgeText: { fontSize: 10, fontWeight: '700' },
  lostBadge: { backgroundColor: '#FEE2E2' },
  lostBadgeText: { color: '#B91C1C' },
  foundBadge: { backgroundColor: '#DCFCE7' },
  foundBadgeText: { color: '#15803D' },
  resolvedBadge: { backgroundColor: '#E0E7FF' },
  resolvedBadgeText: { color: '#3730A3', fontSize: 10, fontWeight: '700' },
  itemTitle: { fontSize: 15, fontWeight: '700', color: '#111827' },
  itemSub: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#374151', marginTop: 10 },
  emptySub: { fontSize: 13, color: '#6B7280', textAlign: 'center', marginTop: 4 },
});