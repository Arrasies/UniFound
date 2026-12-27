import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ThemeMode = 'light' | 'dark';

export interface ThemeColors {
  background: string;
  card: string;
  cardElevated: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  inputBg: string;
  primary: string;
  primarySoft: string;
  primaryBorder: string;
  primaryText: string;
  danger: string;
  dangerSoft: string;
  dangerText: string;
  success: string;
  successSoft: string;
  successText: string;
  warningSoft: string;
  warningText: string;
  resolvedSoft: string;
  resolvedText: string;
  placeholderBg: string;
  chipBg: string;
}

const LIGHT_COLORS: ThemeColors = {
  background: '#F1F5F9',
  card: '#FFFFFF',
  cardElevated: '#F8FAFC',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  border: '#E2E8F0',
  inputBg: '#F8FAFC',
  primary: '#2563EB',
  primarySoft: '#EFF6FF',
  primaryBorder: '#BFDBFE',
  primaryText: '#1D4ED8',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  dangerText: '#B91C1C',
  success: '#16A34A',
  successSoft: '#DCFCE7',
  successText: '#15803D',
  warningSoft: '#FEF3C7',
  warningText: '#B45309',
  resolvedSoft: '#E0E7FF',
  resolvedText: '#3730A3',
  placeholderBg: '#E2E8F0',
  chipBg: '#FFFFFF',
};

const DARK_COLORS: ThemeColors = {
  background: '#0F172A',
  card: '#1E293B',
  cardElevated: '#263348',
  text: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#64748B',
  border: '#334155',
  inputBg: '#0F172A',
  primary: '#3B82F6',
  primarySoft: 'rgba(59, 130, 246, 0.16)',
  primaryBorder: 'rgba(59, 130, 246, 0.35)',
  primaryText: '#93C5FD',
  danger: '#EF4444',
  dangerSoft: 'rgba(239, 68, 68, 0.18)',
  dangerText: '#FCA5A5',
  success: '#22C55E',
  successSoft: 'rgba(34, 197, 94, 0.18)',
  successText: '#86EFAC',
  warningSoft: 'rgba(245, 158, 11, 0.18)',
  warningText: '#FCD34D',
  resolvedSoft: 'rgba(129, 140, 248, 0.2)',
  resolvedText: '#C7D2FE',
  placeholderBg: '#334155',
  chipBg: '#1E293B',
};

interface ThemeContextValue {
  mode: ThemeMode;
  isDark: boolean;
  colors: ThemeColors;
  toggleTheme: () => void;
  setThemeMode: (mode: ThemeMode) => void;
}

const STORAGE_KEY = '@unifound_theme_mode';

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setMode] = useState<ThemeMode>(
    systemScheme === 'dark' ? 'dark' : 'light'
  );

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (saved === 'light' || saved === 'dark') {
          setMode(saved);
        }
      })
      .catch(() => {});
  }, []);

  const setThemeMode = useCallback((nextMode: ThemeMode) => {
    setMode(nextMode);
    AsyncStorage.setItem(STORAGE_KEY, nextMode).catch(() => {});
  }, []);

  const toggleTheme = useCallback(() => {
    setMode((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
      return next;
    });
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      isDark: mode === 'dark',
      colors: mode === 'dark' ? DARK_COLORS : LIGHT_COLORS,
      toggleTheme,
      setThemeMode,
    }),
    [mode, toggleTheme, setThemeMode]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}