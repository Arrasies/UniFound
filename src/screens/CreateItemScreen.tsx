import { File } from 'expo-file-system';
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
import { ItemType, MainTabParamList } from '../types';

const CATEGORIES = [
  'Elektronik',
  'Cüzdan / Kart',
  'Anahtar',
  'Kıyafet',
  'Kitap / Kırtasiye',
  'Diğer',
];

const BASE64_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const BASE64_LOOKUP = new Uint8Array(256);
for (let i = 0; i < BASE64_CHARS.length; i++) {
  BASE64_LOOKUP[BASE64_CHARS.charCodeAt(i)] = i;
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const raw = base64.includes(',') ? base64.split(',')[1] : base64;
  const clean = raw.replace(/[^A-Za-z0-9+/]/g, '');
  const len = clean.length;
  const bytes = new Uint8Array(Math.floor((len * 3) / 4));

  let p = 0;
  for (let i = 0; i < len; i += 4) {
    const c1 = BASE64_LOOKUP[clean.charCodeAt(i)];
    const c2 = BASE64_LOOKUP[clean.charCodeAt(i + 1)];
    const c3 = i + 2 < len ? BASE64_LOOKUP[clean.charCodeAt(i + 2)] : 0;
    const c4 = i + 3 < len ? BASE64_LOOKUP[clean.charCodeAt(i + 3)] : 0;

    bytes[p++] = (c1 << 2) | (c2 >> 4);
    if (p < bytes.length) bytes[p++] = ((c2 & 15) << 4) | (c3 >> 2);
    if (p < bytes.length) bytes[p++] = ((c3 & 3) << 6) | c4;
  }
  return bytes.buffer;
}

type CreateNavProp = BottomTabNavigationProp<MainTabParamList, 'CreateItem'>;

export default function CreateItemScreen() {
  const navigation = useNavigation<CreateNavProp>();

  const [type, setType] = useState<ItemType>('lost');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [locationText, setLocationText] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [description, setDescription] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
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
      quality: 0.6,
      base64: true,
    });

    if (!result.canceled && result.assets[0]) {
      setImageUri(result.assets[0].uri);
      setImageBase64(result.assets[0].base64 ?? null);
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
      quality: 0.6,
      base64: true,
    });

    if (!result.canceled && result.assets[0]) {
      setImageUri(result.assets[0].uri);
      setImageBase64(result.assets[0].base64 ?? null);
    }
  };

const uploadImage = async (uri: string, userId: string): Promise<string> => {
    const rawExt = uri.split('.').pop()?.toLowerCase() ?? 'jpg';
    const fileExt = rawExt === 'png' || rawExt === 'webp' ? rawExt : 'jpg';
    const contentType = fileExt === 'jpg' ? 'image/jpeg' : `image/${fileExt}`;
    const fileName = `${Date.now()}.${fileExt}`;
    const filePath = `${userId}/${fileName}`;

    const formData = new FormData();
    formData.append('file', new File(uri));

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

    console.log('YUKLENEN URL:', data.publicUrl);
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
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.label}>İlan Türü</Text>
        <View style={styles.typeRow}>
          <TouchableOpacity
            style={[
              styles.typeBtn,
              type === 'lost' && styles.typeBtnLostActive,
            ]}
            onPress={() => setType('lost')}
          >
            <Ionicons
              name="help-circle-outline"
              size={18}
              color={type === 'lost' ? '#FFFFFF' : '#B91C1C'}
            />
            <Text
              style={[
                styles.typeBtnText,
                type === 'lost' && styles.typeBtnTextActive,
              ]}
            >
              Eşyam Kayboldu
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.typeBtn,
              type === 'found' && styles.typeBtnFoundActive,
            ]}
            onPress={() => setType('found')}
          >
            <Ionicons
              name="checkmark-circle-outline"
              size={18}
              color={type === 'found' ? '#FFFFFF' : '#15803D'}
            />
            <Text
              style={[
                styles.typeBtnText,
                type === 'found' && styles.typeBtnTextActive,
              ]}
            >
              Eşya Buldum
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>Fotoğraf</Text>
        {imageUri ? (
          <View style={styles.previewWrap}>
            <Image source={{ uri: imageUri }} style={styles.previewImage} />
            <TouchableOpacity
              style={styles.removePhotoBtn}
              onPress={() => {
                setImageUri(null);
                setImageBase64(null);
              }}
            >
              <Ionicons name="close" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.photoBtnRow}>
            <TouchableOpacity style={styles.photoBtn} onPress={pickFromCamera}>
              <Ionicons name="camera-outline" size={24} color="#2563EB" />
              <Text style={styles.photoBtnText}>Kamerayla Çek</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.photoBtn} onPress={pickFromGallery}>
              <Ionicons name="images-outline" size={24} color="#2563EB" />
              <Text style={styles.photoBtnText}>Galeriden Seç</Text>
            </TouchableOpacity>
          </View>
        )}

        <Text style={styles.label}>Başlık *</Text>
        <TextInput
          style={styles.input}
          placeholder="Örn: Siyah Bluetooth Kulaklık"
          placeholderTextColor="#9CA3AF"
          value={title}
          onChangeText={setTitle}
        />

        <Text style={styles.label}>Kategori</Text>
        <View style={styles.categoryWrap}>
          {CATEGORIES.map((cat) => {
            const selected = category === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[styles.catChip, selected && styles.catChipActive]}
                onPress={() => setCategory(cat)}
              >
                <Text
                  style={[
                    styles.catChipText,
                    selected && styles.catChipTextActive,
                  ]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.label}>Konum / Fakülte *</Text>
        <TextInput
          style={styles.input}
          placeholder="Örn: Mühendislik Fakültesi B Blok Kantini"
          placeholderTextColor="#9CA3AF"
          value={locationText}
          onChangeText={setLocationText}
        />

        <Text style={styles.label}>İletişim Bilgisi *</Text>
        <TextInput
          style={styles.input}
          placeholder="Telefon, Instagram veya öğrenci e-postası"
          placeholderTextColor="#9CA3AF"
          value={contactInfo}
          onChangeText={setContactInfo}
        />

        <Text style={styles.label}>Açıklama (İsteğe bağlı)</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder="Eşyanın ayırt edici özelliklerini veya teslim yerini yazabilirsin..."
          placeholderTextColor="#9CA3AF"
          multiline
          numberOfLines={4}
          textAlignVertical="top"
          value={description}
          onChangeText={setDescription}
        />

        <TouchableOpacity
          style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitBtnText}>İlanı Yayınla</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: '#F3F4F6' },
  content: { padding: 16, paddingBottom: 40 },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 8,
    marginTop: 6,
  },
  typeRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  typeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  typeBtnLostActive: { backgroundColor: '#DC2626', borderColor: '#DC2626' },
  typeBtnFoundActive: { backgroundColor: '#16A34A', borderColor: '#16A34A' },
  typeBtnText: { fontSize: 14, fontWeight: '700', color: '#374151' },
  typeBtnTextActive: { color: '#FFFFFF' },
  photoBtnRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  photoBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#93C5FD',
    borderRadius: 12,
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  photoBtnText: { fontSize: 13, fontWeight: '600', color: '#2563EB' },
  previewWrap: { position: 'relative', marginBottom: 12 },
  previewImage: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    backgroundColor: '#E5E7EB',
  },
  removePhotoBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(17, 24, 39, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#111827',
    marginBottom: 10,
  },
  textArea: { minHeight: 96 },
  categoryWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  catChipActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  catChipText: { fontSize: 13, fontWeight: '600', color: '#374151' },
  catChipTextActive: { color: '#FFFFFF' },
  submitBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 12,
  },
  submitBtnDisabled: { opacity: 0.7 },
  submitBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});