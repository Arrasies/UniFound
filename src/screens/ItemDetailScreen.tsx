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
import { useTheme } from '../context/ThemeContext';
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
  const { colors } = useTheme();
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
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {item.image_url ? (
        <Image
          source={{ uri: item.image_url }}
          style={[styles.heroImage, { backgroundColor: colors.placeholderBg }]}
        />
      ) : (
        <View
          style={[
            styles.heroPlaceholder,
            { backgroundColor: colors.cardElevated },
          ]}
        >
          <Ionicons name="image-outline" size={54} color={colors.textMuted} />
          <Text style={[styles.placeholderText, { color: colors.textMuted }]}>
            Fotoğraf eklenmemiş
          </Text>
        </View>
      )}

      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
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
              {isLost ? 'KAYIP EŞYA' : 'BULUNAN EŞYA'}
            </Text>
          </View>

          <View
            style={[
              styles.badge,
              {
                backgroundColor: isResolved
                  ? colors.resolvedSoft
                  : colors.warningSoft,
              },
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                {
                  color: isResolved ? colors.resolvedText : colors.warningText,
                },
              ]}
            >
              {isResolved ? resolvedBadgeLabel : 'AKTİF'}
            </Text>
          </View>
        </View>

        <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
        <Text style={[styles.dateText, { color: colors.textMuted }]}>
          {formattedDate}
        </Text>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <View style={styles.infoRow}>
          <View
            style={[styles.infoIconBox, { backgroundColor: colors.primarySoft }]}
          >
            <Ionicons
              name="location-outline"
              size={19}
              color={colors.primary}
            />
          </View>
          <View style={styles.infoTextWrap}>
            <Text style={[styles.infoLabel, { color: colors.textMuted }]}>
              Konum
            </Text>
            <Text style={[styles.infoValue, { color: colors.text }]}>
              {item.location_text}
            </Text>
          </View>
        </View>

        <View style={styles.infoRow}>
          <View
            style={[styles.infoIconBox, { backgroundColor: colors.primarySoft }]}
          >
            <Ionicons
              name="pricetag-outline"
              size={19}
              color={colors.primary}
            />
          </View>
          <View style={styles.infoTextWrap}>
            <Text style={[styles.infoLabel, { color: colors.textMuted }]}>
              Kategori
            </Text>
            <Text style={[styles.infoValue, { color: colors.text }]}>
              {item.category}
            </Text>
          </View>
        </View>

        <View style={styles.infoRow}>
          <View
            style={[styles.infoIconBox, { backgroundColor: colors.primarySoft }]}
          >
            <Ionicons name="call-outline" size={19} color={colors.primary} />
          </View>
          <View style={styles.infoTextWrap}>
            <Text style={[styles.infoLabel, { color: colors.textMuted }]}>
              İletişim Bilgisi
            </Text>
            <Text style={[styles.infoValue, { color: colors.text }]}>
              {item.contact_info}
            </Text>
          </View>
        </View>

        {hasQuickActions && (
          <View style={styles.contactBtnRow}>
            {contact.telNumber && (
              <TouchableOpacity
                style={[styles.contactBtn, { backgroundColor: colors.primary }]}
                onPress={handleCall}
                activeOpacity={0.85}
              >
                <Ionicons name="call" size={17} color="#FFFFFF" />
                <Text style={styles.contactBtnText}>Ara</Text>
              </TouchableOpacity>
            )}

            {contact.whatsappNumber && (
              <TouchableOpacity
                style={[styles.contactBtn, styles.whatsappBtn]}
                onPress={handleWhatsApp}
                activeOpacity={0.85}
              >
                <Ionicons name="logo-whatsapp" size={17} color="#FFFFFF" />
                <Text style={styles.contactBtnText}>WhatsApp</Text>
              </TouchableOpacity>
            )}

            {contact.email && (
              <TouchableOpacity
                style={[styles.contactBtn, styles.emailBtn]}
                onPress={handleEmail}
                activeOpacity={0.85}
              >
                <Ionicons name="mail-outline" size={17} color="#FFFFFF" />
                <Text style={styles.contactBtnText}>E-posta</Text>
              </TouchableOpacity>
            )}

            {contact.instagram && (
              <TouchableOpacity
                style={[styles.contactBtn, styles.instagramBtn]}
                onPress={handleInstagram}
                activeOpacity={0.85}
              >
                <Ionicons name="logo-instagram" size={17} color="#FFFFFF" />
                <Text style={styles.contactBtnText}>Instagram</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {item.description ? (
          <>
            <View
              style={[styles.divider, { backgroundColor: colors.border }]}
            />
            <Text
              style={[styles.sectionTitle, { color: colors.textSecondary }]}
            >
              Açıklama
            </Text>
            <Text style={[styles.description, { color: colors.text }]}>
              {item.description}
            </Text>
          </>
        ) : null}
      </View>

      {isOwner && (
        <View style={styles.ownerActions}>
          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: colors.primary }]}
            onPress={() => navigation.navigate('EditItem', { item })}
            disabled={actionLoading}
            activeOpacity={0.85}
          >
            <Ionicons name="create-outline" size={20} color="#FFFFFF" />
            <Text style={styles.actionBtnText}>İlanı Düzenle</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.actionBtn,
              {
                backgroundColor: isResolved ? '#4F46E5' : colors.success,
              },
            ]}
            onPress={handleToggleStatus}
            disabled={actionLoading}
            activeOpacity={0.85}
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
            style={[styles.actionBtn, { backgroundColor: colors.danger }]}
            onPress={handleDelete}
            disabled={actionLoading}
            activeOpacity={0.85}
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
  container: { flex: 1 },
  content: { paddingBottom: 36 },
  heroImage: { width: '100%', height: 280 },
  heroPlaceholder: {
    width: '100%',
    height: 210,
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: { marginTop: 8, fontSize: 14 },
  card: {
    margin: 16,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  badgeRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  badge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  badgeText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.3 },
  title: { fontSize: 22, fontWeight: '800', letterSpacing: -0.3 },
  dateText: { fontSize: 12, marginTop: 4 },
  divider: { height: 1, marginVertical: 16 },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  infoIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoTextWrap: { flex: 1 },
  infoLabel: { fontSize: 12 },
  infoValue: { fontSize: 15, fontWeight: '600', marginTop: 2 },
  contactBtnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 6,
  },
  contactBtn: {
    flex: 1,
    minWidth: 120,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    gap: 7,
  },
  whatsappBtn: { backgroundColor: '#16A34A' },
  emailBtn: { backgroundColor: '#475569' },
  instagramBtn: { backgroundColor: '#E1306C' },
  contactBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  sectionTitle: { fontSize: 13, fontWeight: '700', marginBottom: 6 },
  description: { fontSize: 15, lineHeight: 22 },
  ownerActions: { paddingHorizontal: 16, gap: 10 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    borderRadius: 14,
    gap: 8,
  },
  actionBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});