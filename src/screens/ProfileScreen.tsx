import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  Switch,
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
import { useTheme } from '../context/ThemeContext';
import { LostItem, MainTabParamList, RootStackParamList } from '../types';

type ProfileNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Profile'>,
  NativeStackNavigationProp<RootStackParamList>
>;

export default function ProfileScreen() {
  const navigation = useNavigation<ProfileNavigationProp>();
  const { colors, isDark, toggleTheme } = useTheme();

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
        style={[
          styles.itemCard,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
        activeOpacity={0.85}
        onPress={() => navigation.navigate('ItemDetail', { item })}
      >
        {item.image_url ? (
          <Image
            source={{ uri: item.image_url }}
            style={[styles.thumb, { backgroundColor: colors.placeholderBg }]}
          />
        ) : (
          <View
            style={[
              styles.thumbPlaceholder,
              { backgroundColor: colors.cardElevated },
            ]}
          >
            <Ionicons
              name="image-outline"
              size={24}
              color={colors.textMuted}
            />
          </View>
        )}

        <View style={styles.itemBody}>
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
          <Text
            style={[styles.itemTitle, { color: colors.text }]}
            numberOfLines={1}
          >
            {item.title}
          </Text>
          <Text
            style={[styles.itemSub, { color: colors.textSecondary }]}
            numberOfLines={1}
          >
            {item.location_text}
          </Text>
        </View>

        <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.profileCard,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={styles.profileTop}>
          <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
            <Ionicons name="person" size={24} color="#FFFFFF" />
          </View>
          <View style={styles.profileInfo}>
            <Text style={[styles.profileLabel, { color: colors.textMuted }]}>
              Giriş Yapılan Hesap
            </Text>
            <Text
              style={[styles.profileEmail, { color: colors.text }]}
              numberOfLines={1}
            >
              {userEmail}
            </Text>
            {userUniversity ? (
              <View style={styles.uniRow}>
                <Ionicons
                  name="school-outline"
                  size={14}
                  color={colors.primary}
                />
                <Text
                  style={[styles.uniText, { color: colors.primaryText }]}
                  numberOfLines={1}
                >
                  {userUniversity}
                </Text>
              </View>
            ) : null}
          </View>
          <TouchableOpacity
            style={[styles.logoutBtn, { backgroundColor: colors.dangerSoft }]}
            onPress={handleSignOut}
          >
            <Ionicons
              name="log-out-outline"
              size={20}
              color={colors.dangerText}
            />
          </TouchableOpacity>
        </View>

        <View
          style={[styles.statsRow, { borderTopColor: colors.border }]}
        >
          <View style={styles.statBox}>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {myItems.length}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>
              Toplam İlan
            </Text>
          </View>
          <View
            style={[styles.statDivider, { backgroundColor: colors.border }]}
          />
          <View style={styles.statBox}>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {resolvedCount}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>
              Tamamlanan
            </Text>
          </View>
        </View>

        <View style={[styles.themeRow, { borderTopColor: colors.border }]}>
          <View style={styles.themeLeft}>
            <View
              style={[
                styles.themeIconBox,
                { backgroundColor: colors.primarySoft },
              ]}
            >
              <Ionicons
                name={isDark ? 'moon' : 'sunny'}
                size={17}
                color={colors.primary}
              />
            </View>
            <Text style={[styles.themeLabel, { color: colors.text }]}>
              Karanlık Mod
            </Text>
          </View>
          <Switch
            value={isDark}
            onValueChange={toggleTheme}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor="#FFFFFF"
          />
        </View>
      </View>

      <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>
        Paylaştığım İlanlar
      </Text>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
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
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Ionicons
                name="document-text-outline"
                size={44}
                color={colors.textMuted}
              />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                Henüz ilanın yok
              </Text>
              <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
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
  container: { flex: 1 },
  profileCard: {
    margin: 16,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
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
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileInfo: { flex: 1 },
  profileLabel: { fontSize: 12 },
  profileEmail: { fontSize: 15, fontWeight: '700', marginTop: 2 },
  uniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  uniText: { fontSize: 12, fontWeight: '600', flex: 1 },
  logoutBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
  },
  statBox: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '800' },
  statLabel: { fontSize: 12, marginTop: 2 },
  statDivider: { width: 1 },
  themeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  themeLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  themeIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  themeLabel: { fontSize: 14, fontWeight: '600' },
  sectionHeader: {
    fontSize: 14,
    fontWeight: '700',
    marginHorizontal: 16,
    marginBottom: 10,
  },
  listContent: { paddingHorizontal: 16, paddingBottom: 24 },
  emptyList: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    padding: 10,
    marginBottom: 10,
    borderWidth: 1,
    gap: 12,
  },
  thumb: { width: 64, height: 64, borderRadius: 10 },
  thumbPlaceholder: {
    width: 64,
    height: 64,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  itemBody: { flex: 1 },
  badgeRow: { flexDirection: 'row', gap: 6, marginBottom: 4 },
  badge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  badgeText: { fontSize: 10, fontWeight: '700' },
  itemTitle: { fontSize: 15, fontWeight: '700' },
  itemSub: { fontSize: 12, marginTop: 2 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '700', marginTop: 10 },
  emptySub: { fontSize: 13, textAlign: 'center', marginTop: 4 },
});