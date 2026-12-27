import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { useTheme } from '../context/ThemeContext';
import { ItemType, MainTabParamList } from '../types';

const CATEGORIES = [
  'Elektronik',
  'Cüzdan / Kart',
  'Anahtar',
  'Kıyafet',
  'Kitap / Kırtasiye',
  'Diğer',
];

type CreateNavProp = BottomTabNavigationProp<MainTabParamList, 'CreateItem'>;

export default function CreateItemScreen() {
  const navigation = useNavigation<CreateNavProp>();
  const { colors } = useTheme();

  const [type, setType] = useState<ItemType>('lost');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [locationText, setLocationText] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [description, setDescription] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const pickFromCamera = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        'Kamera İzni Gerekli',
        'Fotoğraf çekebilmek için telefon ayarlarından kamera izni vermelisin.'
      );
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
    });

    if (!result.canceled && result.assets[0]) {
      setImageUri(result.assets[0].uri);
    }
  };

  const pickFromGallery = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        'Galeri İzni Gerekli',
        'Fotoğraf seçebilmek için galeri erişimine izin vermelisin.'
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
    });

    if (!result.canceled && result.assets[0]) {
      setImageUri(result.assets[0].uri);
    }
  };

  const uploadImage = async (uri: string, userId: string): Promise<string> => {
    const rawExt = uri.split('.').pop()?.toLowerCase() ?? 'jpg';
    const fileExt = rawExt === 'png' || rawExt === 'webp' ? rawExt : 'jpg';
    const contentType = fileExt === 'jpg' ? 'image/jpeg' : `image/${fileExt}`;
    const fileName = `${Date.now()}.${fileExt}`;
    const filePath = `${userId}/${fileName}`;

    const formData = new FormData();
    formData.append('file', {
      uri,
      name: fileName,
      type: contentType,
    } as unknown as Blob);

    const { error: uploadError } = await supabase.storage
      .from('item-images')
      .upload(filePath, formData, {
        upsert: false,
      });

    if (uploadError) {
      throw new Error('Görsel yüklenemedi: ' + uploadError.message);
    }

    const { data } = supabase.storage
      .from('item-images')
      .getPublicUrl(filePath);

    return data.publicUrl;
  };

  const handleSubmit = async () => {
    if (!title.trim() || !locationText.trim() || !contactInfo.trim()) {
      Alert.alert(
        'Eksik Bilgi',
        'Başlık, konum ve iletişim bilgisi alanlarını doldurmalısın.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error('Oturum doğrulanamadı. Lütfen tekrar giriş yap.');
      }

      const userUniversity = user.user_metadata?.university as
        | string
        | undefined;
      if (!userUniversity) {
        throw new Error(
          'Üniversite bilgin bulunamadı. Lütfen çıkış yapıp tekrar giriş yap.'
        );
      }

      let publicImageUrl: string | null = null;
      if (imageUri) {
        publicImageUrl = await uploadImage(imageUri, user.id);
      }

      const { error: insertError } = await supabase.from('lost_items').insert({
        user_id: user.id,
        university: userUniversity,
        type,
        title: title.trim(),
        category,
        location_text: locationText.trim(),
        contact_info: contactInfo.trim(),
        description: description.trim(),
        image_url: publicImageUrl,
        status: 'open',
      });

      if (insertError) {
        throw new Error('İlan kaydedilemedi: ' + insertError.message);
      }

      setTitle('');
      setLocationText('');
      setContactInfo('');
      setDescription('');
      setImageUri(null);
      setType('lost');
      setCategory(CATEGORIES[0]);

      Alert.alert('Başarılı', 'İlanın yayınlandı!');
      navigation.navigate('Feed');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Beklenmeyen bir hata oluştu.';
      Alert.alert('Hata', message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={[
            styles.sectionCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.label, { color: colors.textSecondary }]}>
            İlan Türü
          </Text>
          <View style={styles.typeRow}>
            <TouchableOpacity
              style={[
                styles.typeBtn,
                {
                  backgroundColor:
                    type === 'lost' ? colors.danger : colors.inputBg,
                  borderColor:
                    type === 'lost' ? colors.danger : colors.border,
                },
              ]}
              onPress={() => setType('lost')}
              activeOpacity={0.85}
            >
              <Ionicons
                name="help-circle-outline"
                size={18}
                color={type === 'lost' ? '#FFFFFF' : colors.dangerText}
              />
              <Text
                style={[
                  styles.typeBtnText,
                  { color: type === 'lost' ? '#FFFFFF' : colors.text },
                ]}
              >
                Eşyam Kayboldu
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.typeBtn,
                {
                  backgroundColor:
                    type === 'found' ? colors.success : colors.inputBg,
                  borderColor:
                    type === 'found' ? colors.success : colors.border,
                },
              ]}
              onPress={() => setType('found')}
              activeOpacity={0.85}
            >
              <Ionicons
                name="checkmark-circle-outline"
                size={18}
                color={type === 'found' ? '#FFFFFF' : colors.successText}
              />
              <Text
                style={[
                  styles.typeBtnText,
                  { color: type === 'found' ? '#FFFFFF' : colors.text },
                ]}
              >
                Eşya Buldum
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.label, { color: colors.textSecondary }]}>
            Fotoğraf
          </Text>
          {imageUri ? (
            <View style={styles.previewWrap}>
              <Image
                source={{ uri: imageUri }}
                style={[
                  styles.previewImage,
                  { backgroundColor: colors.placeholderBg },
                ]}
              />
              <TouchableOpacity
                style={styles.removePhotoBtn}
                onPress={() => setImageUri(null)}
              >
                <Ionicons name="close" size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.photoBtnRow}>
              <TouchableOpacity
                style={[
                  styles.photoBtn,
                  {
                    backgroundColor: colors.primarySoft,
                    borderColor: colors.primaryBorder,
                  },
                ]}
                onPress={pickFromCamera}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="camera-outline"
                  size={24}
                  color={colors.primary}
                />
                <Text
                  style={[styles.photoBtnText, { color: colors.primaryText }]}
                >
                  Kamerayla Çek
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.photoBtn,
                  {
                    backgroundColor: colors.primarySoft,
                    borderColor: colors.primaryBorder,
                  },
                ]}
                onPress={pickFromGallery}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="images-outline"
                  size={24}
                  color={colors.primary}
                />
                <Text
                  style={[styles.photoBtnText, { color: colors.primaryText }]}
                >
                  Galeriden Seç
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        <View
          style={[
            styles.sectionCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.label, { color: colors.textSecondary }]}>
            Başlık *
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.inputBg,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            placeholder="Örn: Siyah Bluetooth Kulaklık"
            placeholderTextColor={colors.textMuted}
            value={title}
            onChangeText={setTitle}
          />

          <Text style={[styles.label, { color: colors.textSecondary }]}>
            Kategori
          </Text>
          <View style={styles.categoryWrap}>
            {CATEGORIES.map((cat) => {
              const selected = category === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  style={[
                    styles.catChip,
                    {
                      backgroundColor: selected
                        ? colors.primary
                        : colors.inputBg,
                      borderColor: selected ? colors.primary : colors.border,
                    },
                  ]}
                  onPress={() => setCategory(cat)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.catChipText,
                      { color: selected ? '#FFFFFF' : colors.textSecondary },
                    ]}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.label, { color: colors.textSecondary }]}>
            Konum / Fakülte *
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.inputBg,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            placeholder="Örn: Mühendislik Fakültesi B Blok Kantini"
            placeholderTextColor={colors.textMuted}
            value={locationText}
            onChangeText={setLocationText}
          />

          <Text style={[styles.label, { color: colors.textSecondary }]}>
            İletişim Bilgisi *
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.inputBg,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            placeholder="Telefon, @instagram veya e-posta"
            placeholderTextColor={colors.textMuted}
            value={contactInfo}
            onChangeText={setContactInfo}
          />

          <Text style={[styles.label, { color: colors.textSecondary }]}>
            Açıklama (İsteğe bağlı)
          </Text>
          <TextInput
            style={[
              styles.input,
              styles.textArea,
              {
                backgroundColor: colors.inputBg,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            placeholder="Eşyanın ayırt edici özelliklerini veya teslim yerini yazabilirsin..."
            placeholderTextColor={colors.textMuted}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            value={description}
            onChangeText={setDescription}
          />
        </View>

        <TouchableOpacity
          style={[
            styles.submitBtn,
            { backgroundColor: colors.primary },
            submitting && styles.submitBtnDisabled,
          ]}
          onPress={handleSubmit}
          disabled={submitting}
          activeOpacity={0.85}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="paper-plane-outline" size={18} color="#FFFFFF" />
              <Text style={styles.submitBtnText}>İlanı Yayınla</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 40, gap: 14 },
  sectionCard: {
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
    marginTop: 4,
  },
  typeRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  typeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  typeBtnText: { fontSize: 13, fontWeight: '700' },
  photoBtnRow: { flexDirection: 'row', gap: 10 },
  photoBtn: {
    flex: 1,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 14,
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  photoBtnText: { fontSize: 13, fontWeight: '600' },
  previewWrap: { position: 'relative' },
  previewImage: {
    width: '100%',
    height: 200,
    borderRadius: 14,
  },
  removePhotoBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    marginBottom: 12,
  },
  textArea: { minHeight: 96, marginBottom: 0 },
  categoryWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  catChipText: { fontSize: 13, fontWeight: '600' },
  submitBtn: {
    flexDirection: 'row',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitBtnDisabled: { opacity: 0.7 },
  submitBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});