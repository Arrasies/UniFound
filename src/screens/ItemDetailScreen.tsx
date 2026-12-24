import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { LostItem, RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'ItemDetail'>;

interface ParsedContact {
  telNumber: string | null;
  whatsappNumber: string | null;
  email: string | null;
  instagram: string | null;
}

function parseContactInfo(raw: string): ParsedContact {
  const emailMatch = raw.match(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/
  );
  const email = emailMatch ? emailMatch[0] : null;

  const igMatch = raw.match(
    /(?:instagram\.com\/|(?:^|\s)@)([a-zA-Z0-9._]{2,30})/i
  );
  const instagram = igMatch ? igMatch[1] : null;

  const trMobileMatch = raw.match(
    /(?:^|[^\w@])((?:\+?90|0)?[\s().-]*5\d{2}[\s().-]*\d{3}[\s().-]*\d{2}[\s().-]*\d{2})(?:$|[^\w])/
  );
  const generalPhoneMatch = raw.match(
    /(?:^|[^\w@])((?:\+?\d[\s().-]*){10,13})(?:$|[^\w])/
  );
  const phoneCandidate = trMobileMatch?.[1] ?? generalPhoneMatch?.[1] ?? null;

  let telNumber: string | null = null;
  let whatsappNumber: string | null = null;

  if (phoneCandidate) {
    const digits = phoneCandidate.replace(/\D/g, '');
    if (digits.length === 10 && digits.startsWith('5')) {
      whatsappNumber = `90${digits}`;
      telNumber = `+90${digits}`;
    } else if (digits.length === 11 && digits.startsWith('0')) {
      whatsappNumber = `90${digits.slice(1)}`;
      telNumber = `+90${digits.slice(1)}`;
    } else if (digits.length === 12 && digits.startsWith('90')) {
      whatsappNumber = digits;
      telNumber = `+${digits}`;
    } else if (digits.length >= 10 && digits.length <= 15) {
      whatsappNumber = digits;
      telNumber = `+${digits}`;
    }
  }

  return { telNumber, whatsappNumber, email, instagram };
}

export default function ItemDetailScreen({ route, navigation }: Props) {
  const [item, setItem] = useState<LostItem>(route.params.item);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setCurrentUserId(data.user?.id ?? null);
    });
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      supabase
        .from('lost_items')
        .select('*')
        .eq('id', route.params.item.id)
        .single()
        .then(({ data }) => {
          if (active && data) {
            setItem(data as LostItem);
          }
        });
      return () => {
        active = false;
      };
    }, [route.params.item.id])
  );

  const isOwner = currentUserId === item.user_id;
  const isLost = item.type === 'lost';
  const isResolved = item.status === 'resolved';
  const resolvedLabel = isLost ? 'Teslim Alındı' : 'Teslim Edildi';
  const resolvedBadgeLabel = isLost ? 'TESLİM ALINDI' : 'TESLİM EDİLDİ';

  const contact = useMemo(
    () => parseContactInfo(item.contact_info),
    [item.contact_info]
  );

  const hasQuickActions = Boolean(
    contact.telNumber ||
      contact.whatsappNumber ||
      contact.email ||
      contact.instagram
  );

  const formattedDate = new Date(item.created_at).toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const openExternalUrl = async (url: string, errorMessage: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Açılamadı', errorMessage);
    }
  };

  const handleCall = () => {
    if (!contact.telNumber) return;
    openExternalUrl(
      `tel:${contact.telNumber}`,
      'Telefon arama ekranı bu cihazda açılamadı.'
    );
  };

  const handleWhatsApp = () => {
    if (!contact.whatsappNumber) return;
    const itemTypeText = isLost ? 'kayıp' : 'bulunan';
    const message = `Merhaba, UniFound uygulamasındaki "${item.title}" başlıklı ${itemTypeText} eşya ilanınız için ulaşıyorum.`;
    const url = `https://wa.me/${contact.whatsappNumber}?text=${encodeURIComponent(
      message
    )}`;
    openExternalUrl(url, 'WhatsApp bağlantısı açılamadı.');
  };

  const handleEmail = () => {
    if (!contact.email) return;
    const subject = `UniFound İlanı: ${item.title}`;
    const url = `mailto:${contact.email}?subject=${encodeURIComponent(subject)}`;
    openExternalUrl(url, 'E-posta uygulaması açılamadı.');
  };

  const handleInstagram = () => {
    if (!contact.instagram) return;
    openExternalUrl(
      `https://instagram.com/${contact.instagram}`,
      'Instagram profili açılamadı.'
    );
  };

  const handleToggleStatus = async () => {
    const nextStatus = isResolved ? 'open' : 'resolved';
    setActionLoading(true);

    const { data, error } = await supabase
      .from('lost_items')
      .update({ status: nextStatus })
      .eq('id', item.id)
      .select()
      .single();

    setActionLoading(false);

    if (error) {
      Alert.alert('Hata', 'Durum güncellenemedi: ' + error.message);
      return;
    }

    if (data) {
      setItem(data as LostItem);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'İlanı Sil',
      'Bu ilanı kalıcı olarak silmek istediğine emin misin?',
      [
        { text: 'İptal', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: async () => {
            setActionLoading(true);
            const { error } = await supabase
              .from('lost_items')
              .delete()
              .eq('id', item.id);

            setActionLoading(false);

            if (error) {
              Alert.alert('Hata', 'İlan silinemedi: ' + error.message);
              return;
            }

            navigation.goBack();
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {item.image_url ? (
        <Image source={{ uri: item.image_url }} style={styles.heroImage} />
      ) : (
        <View style={styles.heroPlaceholder}>
          <Ionicons name="image-outline" size={56} color="#9CA3AF" />
          <Text style={styles.placeholderText}>Fotoğraf eklenmemiş</Text>
        </View>
      )}

      <View style={styles.card}>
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
              {isLost ? 'KAYIP EŞYA' : 'BULUNAN EŞYA'}
            </Text>
          </View>

          <View
            style={[
              styles.badge,
              isResolved ? styles.resolvedBadge : styles.openBadge,
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                isResolved ? styles.resolvedBadgeText : styles.openBadgeText,
              ]}
            >
              {isResolved ? resolvedBadgeLabel : 'AKTİF'}
            </Text>
          </View>
        </View>

        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.dateText}>{formattedDate}</Text>

        <View style={styles.divider} />

        <View style={styles.infoRow}>
          <Ionicons name="location-outline" size={20} color="#2563EB" />
          <View style={styles.infoTextWrap}>
            <Text style={styles.infoLabel}>Konum</Text>
            <Text style={styles.infoValue}>{item.location_text}</Text>
          </View>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="pricetag-outline" size={20} color="#2563EB" />
          <View style={styles.infoTextWrap}>
            <Text style={styles.infoLabel}>Kategori</Text>
            <Text style={styles.infoValue}>{item.category}</Text>
          </View>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="call-outline" size={20} color="#2563EB" />
          <View style={styles.infoTextWrap}>
            <Text style={styles.infoLabel}>İletişim Bilgisi</Text>
            <Text style={styles.infoValue}>{item.contact_info}</Text>
          </View>
        </View>

        {hasQuickActions && (
          <View style={styles.contactBtnRow}>
            {contact.telNumber && (
              <TouchableOpacity
                style={[styles.contactBtn, styles.callBtn]}
                onPress={handleCall}
                activeOpacity={0.85}
              >
                <Ionicons name="call" size={18} color="#FFFFFF" />
                <Text style={styles.contactBtnText}>Ara</Text>
              </TouchableOpacity>
            )}

            {contact.whatsappNumber && (
              <TouchableOpacity
                style={[styles.contactBtn, styles.whatsappBtn]}
                onPress={handleWhatsApp}
                activeOpacity={0.85}
              >
                <Ionicons name="logo-whatsapp" size={18} color="#FFFFFF" />
                <Text style={styles.contactBtnText}>WhatsApp</Text>
              </TouchableOpacity>
            )}

            {contact.email && (
              <TouchableOpacity
                style={[styles.contactBtn, styles.emailBtn]}
                onPress={handleEmail}
                activeOpacity={0.85}
              >
                <Ionicons name="mail-outline" size={18} color="#FFFFFF" />
                <Text style={styles.contactBtnText}>E-posta</Text>
              </TouchableOpacity>
            )}

            {contact.instagram && (
              <TouchableOpacity
                style={[styles.contactBtn, styles.instagramBtn]}
                onPress={handleInstagram}
                activeOpacity={0.85}
              >
                <Ionicons name="logo-instagram" size={18} color="#FFFFFF" />
                <Text style={styles.contactBtnText}>Instagram</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {item.description ? (
          <>
            <View style={styles.divider} />
            <Text style={styles.sectionTitle}>Açıklama</Text>
            <Text style={styles.description}>{item.description}</Text>
          </>
        ) : null}
      </View>

      {isOwner && (
        <View style={styles.ownerActions}>
          <TouchableOpacity
            style={[styles.actionBtn, styles.editBtn]}
            onPress={() => navigation.navigate('EditItem', { item })}
            disabled={actionLoading}
          >
            <Ionicons name="create-outline" size={20} color="#FFFFFF" />
            <Text style={styles.actionBtnText}>İlanı Düzenle</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.actionBtn,
              isResolved ? styles.reopenBtn : styles.resolveBtn,
            ]}
            onPress={handleToggleStatus}
            disabled={actionLoading}
          >
            {actionLoading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons
                  name={
                    isResolved
                      ? 'refresh-outline'
                      : 'checkmark-circle-outline'
                  }
                  size={20}
                  color="#FFFFFF"
                />
                <Text style={styles.actionBtnText}>
                  {isResolved
                    ? 'İlanı Tekrar Aktif Yap'
                    : `${resolvedLabel} Olarak İşaretle`}
                </Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionBtn, styles.deleteBtn]}
            onPress={handleDelete}
            disabled={actionLoading}
          >
            <Ionicons name="trash-outline" size={20} color="#FFFFFF" />
            <Text style={styles.actionBtnText}>İlanı Sil</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F4F6' },
  content: { paddingBottom: 32 },
  heroImage: { width: '100%', height: 280, backgroundColor: '#E5E7EB' },
  heroPlaceholder: {
    width: '100%',
    height: 220,
    backgroundColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: { color: '#6B7280', marginTop: 8, fontSize: 14 },
  card: {
    backgroundColor: '#FFFFFF',
    margin: 16,
    borderRadius: 16,
    padding: 18,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  badgeRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  badgeText: { fontSize: 11, fontWeight: '800' },
  lostBadge: { backgroundColor: '#FEE2E2' },
  lostBadgeText: { color: '#B91C1C' },
  foundBadge: { backgroundColor: '#DCFCE7' },
  foundBadgeText: { color: '#15803D' },
  openBadge: { backgroundColor: '#FEF3C7' },
  openBadgeText: { color: '#B45309' },
  resolvedBadge: { backgroundColor: '#E0E7FF' },
  resolvedBadgeText: { color: '#3730A3' },
  title: { fontSize: 22, fontWeight: '800', color: '#111827' },
  dateText: { fontSize: 12, color: '#6B7280', marginTop: 4 },
  divider: { height: 1, backgroundColor: '#E5E7EB', marginVertical: 14 },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 12,
  },
  infoTextWrap: { flex: 1 },
  infoLabel: { fontSize: 12, color: '#6B7280' },
  infoValue: { fontSize: 15, fontWeight: '600', color: '#111827', marginTop: 2 },
  contactBtnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
    marginBottom: 4,
  },
  contactBtn: {
    flex: 1,
    minWidth: 120,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 10,
    gap: 7,
  },
  callBtn: { backgroundColor: '#2563EB' },
  whatsappBtn: { backgroundColor: '#16A34A' },
  emailBtn: { backgroundColor: '#4B5563' },
  instagramBtn: { backgroundColor: '#E1306C' },
  contactBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 6,
  },
  description: { fontSize: 15, color: '#374151', lineHeight: 22 },
  ownerActions: { paddingHorizontal: 16, gap: 10 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  editBtn: { backgroundColor: '#2563EB' },
  resolveBtn: { backgroundColor: '#16A34A' },
  reopenBtn: { backgroundColor: '#4F46E5' },
  deleteBtn: { backgroundColor: '#DC2626' },
  actionBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});