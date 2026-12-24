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
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { ItemType, RootStackParamList } from '../types';

const CATEGORIES = [
  'Elektronik',
  'Cüzdan / Kart',
  'Anahtar',
  'Kıyafet',
  'Kitap / Kırtasiye',
  'Diğer',
];

type Props = NativeStackScreenProps<RootStackParamList, 'EditItem'>;

export default function EditItemScreen({ route, navigation }: Props) {
  const { item } = route.params;

  const [type, setType] = useState<ItemType>(item.type);
  const [title, setTitle] = useState(item.title);
  const [category, setCategory] = useState(
    CATEGORIES.includes(item.category) ? item.category : 'Diğer'
  );
  const [locationText, setLocationText] = useState(item.location_text);
  const [contactInfo, setContactInfo] = useState(item.contact_info);
  const [description, setDescription] = useState(item.description ?? '');
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(
    item.image_url
  );
  const [newImageUri, setNewImageUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const previewUri = newImageUri ?? existingImageUrl;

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
      setNewImageUri(result.assets[0].uri);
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
      setNewImageUri(result.assets[0].uri);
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

  const handleSave = async () => {
    if (!title.trim() || !locationText.trim() || !contactInfo.trim()) {
      Alert.alert(
        'Eksik Bilgi',
        'Başlık, konum ve iletişim bilgisi alanlarını doldurmalısın.'
      );
      return;
    }

    setSaving(true);
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error('Oturum doğrulanamadı. Lütfen tekrar giriş yap.');
      }

      let finalImageUrl: string | null = existingImageUrl;
      if (newImageUri) {
        finalImageUrl = await uploadImage(newImageUri, user.id);
      }

      const { error: updateError } = await supabase
        .from('lost_items')
        .update({
          type,
          title: title.trim(),
          category,
          location_text: locationText.trim(),
          contact_info: contactInfo.trim(),
          description: description.trim(),
          image_url: finalImageUrl,
        })
        .eq('id', item.id);

      if (updateError) {
        throw new Error('İlan güncellenemedi: ' + updateError.message);
      }

      Alert.alert('Başarılı', 'İlanın güncellendi!');
      navigation.goBack();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Beklenmeyen bir hata oluştu.';
      Alert.alert('Hata', message);
    } finally {
      setSaving(false);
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
        {previewUri ? (
          <View style={styles.previewWrap}>
            <Image source={{ uri: previewUri }} style={styles.previewImage} />
            <TouchableOpacity
              style={styles.removePhotoBtn}
              onPress={() => {
                setNewImageUri(null);
                setExistingImageUrl(null);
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
          style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.saveBtnText}>Değişiklikleri Kaydet</Text>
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
  saveBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 12,
  },
  saveBtnDisabled: { opacity: 0.7 },
  saveBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});