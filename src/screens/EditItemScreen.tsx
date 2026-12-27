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
import { useTheme } from '../context/ThemeContext';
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
  const { colors } = useTheme();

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
          {previewUri ? (
            <View style={styles.previewWrap}>
              <Image
                source={{ uri: previewUri }}
                style={[
                  styles.previewImage,
                  { backgroundColor: colors.placeholderBg },
                ]}
              />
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
            styles.saveBtn,
            { backgroundColor: colors.primary },
            saving && styles.saveBtnDisabled,
          ]}
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.85}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="save-outline" size={18} color="#FFFFFF" />
              <Text style={styles.saveBtnText}>Değişiklikleri Kaydet</Text>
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
  saveBtn: {
    flexDirection: 'row',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveBtnDisabled: { opacity: 0.7 },
  saveBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});