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
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { useTheme } from '../context/ThemeContext';
import UniversityPickerModal from '../components/UniversityPickerModal';

export default function AuthScreen() {
  const { colors, isDark, toggleTheme } = useTheme();

  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [university, setUniversity] = useState('');
  const [pickerVisible, setPickerVisible] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleAuth = async () => {
    const trimmedEmail = email.trim();

    if (!trimmedEmail || !password.trim()) {
      Alert.alert('Eksik Bilgi', 'Lütfen e-posta ve şifre alanlarını doldur.');
      return;
    }

    if (!isLogin && password.length < 6) {
      Alert.alert('Geçersiz Şifre', 'Şifre en az 6 karakter olmalıdır.');
      return;
    }

    if (!isLogin && !university) {
      Alert.alert(
        'Üniversite Gerekli',
        'Lütfen kayıt olmak istediğin üniversiteyi seç.'
      );
      return;
    }

    setLoading(true);
    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: { university },
          },
        });
        if (error) throw error;

        if (!data.session) {
          Alert.alert(
            'Kayıt Başarılı',
            'Hesabın oluşturuldu. E-postanı onayladıktan sonra giriş yapabilirsin.'
          );
          setIsLogin(true);
        }
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'İşlem sırasında bir hata oluştu.';
      Alert.alert('Hata', message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.topBar}>
          <TouchableOpacity
            onPress={toggleTheme}
            style={[
              styles.themeBtn,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            activeOpacity={0.8}
          >
            <Ionicons
              name={isDark ? 'sunny-outline' : 'moon-outline'}
              size={18}
              color={colors.primary}
            />
            <Text style={[styles.themeBtnText, { color: colors.textSecondary }]}>
              {isDark ? 'Açık Tema' : 'Koyu Tema'}
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.logoWrap}>
            <Image
              source={require('../../assets/icon.png')}
              style={styles.logoImage}
            />
            <Text style={[styles.appName, { color: colors.text }]}>
              UniFound
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Kampüs Kayıp & Bulundu Eşya Platformu
            </Text>
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View
              style={[
                styles.segmentWrap,
                { backgroundColor: colors.background },
              ]}
            >
              <TouchableOpacity
                style={[
                  styles.segmentBtn,
                  isLogin && { backgroundColor: colors.primary },
                ]}
                onPress={() => setIsLogin(true)}
                activeOpacity={0.85}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: isLogin ? '#FFFFFF' : colors.textSecondary },
                  ]}
                >
                  Giriş Yap
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.segmentBtn,
                  !isLogin && { backgroundColor: colors.primary },
                ]}
                onPress={() => setIsLogin(false)}
                activeOpacity={0.85}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: !isLogin ? '#FFFFFF' : colors.textSecondary },
                  ]}
                >
                  Kayıt Ol
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={[styles.label, { color: colors.textSecondary }]}>
              E-posta
            </Text>
            <View
              style={[
                styles.inputWrap,
                {
                  backgroundColor: colors.inputBg,
                  borderColor: colors.border,
                },
              ]}
            >
              <Ionicons
                name="mail-outline"
                size={18}
                color={colors.textMuted}
              />
              <TextInput
                style={[styles.input, { color: colors.text }]}
                placeholder="ornek@ogrenci.edu.tr"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
              />
            </View>

            <Text style={[styles.label, { color: colors.textSecondary }]}>
              Şifre
            </Text>
            <View
              style={[
                styles.inputWrap,
                {
                  backgroundColor: colors.inputBg,
                  borderColor: colors.border,
                },
              ]}
            >
              <Ionicons
                name="lock-closed-outline"
                size={18}
                color={colors.textMuted}
              />
              <TextInput
                style={[styles.input, { color: colors.text }]}
                placeholder="En az 6 karakter"
                placeholderTextColor={colors.textMuted}
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
              />
              <TouchableOpacity
                onPress={() => setShowPassword((prev) => !prev)}
                hitSlop={8}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={19}
                  color={colors.textMuted}
                />
              </TouchableOpacity>
            </View>

            {!isLogin && (
              <>
                <Text style={[styles.label, { color: colors.textSecondary }]}>
                  Üniversite
                </Text>
                <TouchableOpacity
                  style={[
                    styles.pickerBtn,
                    {
                      backgroundColor: colors.inputBg,
                      borderColor: colors.border,
                    },
                  ]}
                  onPress={() => setPickerVisible(true)}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name="school-outline"
                    size={19}
                    color={colors.primary}
                  />
                  <Text
                    style={[
                      styles.pickerBtnText,
                      { color: university ? colors.text : colors.textMuted },
                    ]}
                    numberOfLines={1}
                  >
                    {university || 'Üniversiteni seç...'}
                  </Text>
                  <Ionicons
                    name="chevron-down"
                    size={18}
                    color={colors.textMuted}
                  />
                </TouchableOpacity>
              </>
            )}

            <TouchableOpacity
              style={[
                styles.primaryBtn,
                { backgroundColor: colors.primary },
                loading && styles.disabledBtn,
              ]}
              onPress={handleAuth}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryBtnText}>
                  {isLogin ? 'Giriş Yap' : 'Hesap Oluştur'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>

        <UniversityPickerModal
          visible={pickerVisible}
          selectedUniversity={university}
          onSelect={setUniversity}
          onClose={() => setPickerVisible(false)}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  themeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
  },
  themeBtnText: { fontSize: 12, fontWeight: '600' },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
    paddingBottom: 32,
  },
  logoWrap: { alignItems: 'center', marginBottom: 24 },
  logoImage: {
    width: 82,
    height: 82,
    borderRadius: 22,
    marginBottom: 14,
  },
  appName: { fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
  subtitle: { fontSize: 14, marginTop: 4 },
  card: {
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  segmentWrap: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
    marginBottom: 20,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: 'center',
  },
  segmentText: { fontSize: 14, fontWeight: '700' },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    marginBottom: 14,
    gap: 10,
  },
  input: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
  },
  pickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 13,
    marginBottom: 16,
    gap: 10,
  },
  pickerBtnText: { flex: 1, fontSize: 15, fontWeight: '500' },
  primaryBtn: {
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 6,
  },
  disabledBtn: { opacity: 0.7 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});