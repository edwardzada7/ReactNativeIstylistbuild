import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors } from '../constants/theme';
import { useAuth } from './AuthContext';
import { useSeasonTheme } from './SeasonThemeContext';

type ThemeMode = 'light' | 'dark';

interface ThemeContextType {
  mode: ThemeMode;
  colors: typeof Colors;
  isDark: boolean;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
  /** When on, the app switches to dark at night (7pm to 6am, phone time) and back to light in the morning. */
  auto: boolean;
  setAuto: (on: boolean) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const DEFAULT_THEME_STORAGE_KEY = '@istylist_theme_mode';
const NIGHT_START = 19;
const NIGHT_END = 6;
const modeForNow = (): ThemeMode => {
  const h = new Date().getHours();
  return h >= NIGHT_START || h < NIGHT_END ? 'dark' : 'light';
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

interface ThemeProviderProps {
  children: ReactNode;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
  const { user } = useAuth();
  const { theme: season } = useSeasonTheme();
  const [mode, setMode] = useState<ThemeMode>('light');
  const [isLoading, setIsLoading] = useState(true);
  const [auto, setAutoState] = useState(false);

  const storageKey = user?.auth_id ? `@istylist_theme_mode:${user.auth_id}` : DEFAULT_THEME_STORAGE_KEY;

  useEffect(() => {
    const loadTheme = async () => {
      try {
        const [savedMode, savedAuto] = await Promise.all([
          AsyncStorage.getItem(storageKey),
          AsyncStorage.getItem(`${storageKey}:auto`),
        ]);
        // New users start on Auto; people who already picked a mode keep it until they turn Auto on.
        const useAuto = savedAuto === '1' || (savedAuto === null && savedMode !== 'dark' && savedMode !== 'light');
        setAutoState(useAuto);
        if (useAuto) setMode(modeForNow());
        else setMode(savedMode === 'dark' ? 'dark' : 'light');
      } catch (error) {
        console.error('[ThemeContext] Failed to load theme:', error);
      } finally {
        setIsLoading(false);
      }
    };

    setIsLoading(true);
    loadTheme();
  }, [storageKey]);

  // Auto: follow the clock (checked every minute and when the app comes back to the front).
  useEffect(() => {
    if (!auto) return undefined;
    const apply = () => setMode(modeForNow());
    apply();
    const timer = setInterval(apply, 60 * 1000);
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') apply(); });
    return () => { clearInterval(timer); sub.remove(); };
  }, [auto]);

  const saveTheme = async (newMode: ThemeMode) => {
    try {
      await AsyncStorage.setItem(storageKey, newMode);
    } catch (error) {
      console.error('[ThemeContext] Failed to save theme:', error);
    }
  };

  const setAuto = (on: boolean) => {
    setAutoState(on);
    AsyncStorage.setItem(`${storageKey}:auto`, on ? '1' : '0').catch(() => undefined);
    if (on) setMode(modeForNow());
  };

  // Choosing a mode by hand turns Auto off, so it stays the way the person set it.
  const toggleTheme = () => {
    const newMode: ThemeMode = mode === 'light' ? 'dark' : 'light';
    if (auto) setAuto(false);
    setMode(newMode);
    saveTheme(newMode);
  };

  const setTheme = (newMode: ThemeMode) => {
    if (auto) setAuto(false);
    setMode(newMode);
    saveTheme(newMode);
  };

  // The chosen/active theme (Sky Blue, Christmas...) recolours the app's main colours, like on the web.
  const palette = season?.primary?.['600']
    ? { primary: season.primary['600'], accent: season.primary['400'] || Colors.accent, ...(season.secondary?.['500'] ? { secondary: season.secondary['500'] } : {}) }
    : {};

  // Get colors based on current mode
  const baseColors = mode === 'dark' ? {
    ...Colors,
    background: Colors.dark.background,
    surface: Colors.dark.surface,
    surfaceLight: Colors.dark.surfaceLight,
    text: Colors.dark.text,
    textSecondary: Colors.dark.textSecondary,
    border: Colors.dark.border,
  } : {
    ...Colors,
    background: Colors.light.background,
    surface: Colors.light.surface,
    surfaceLight: Colors.light.surfaceLight,
    text: Colors.light.text,
    textSecondary: Colors.light.textSecondary,
    border: Colors.light.border,
  };
  const colors = { ...baseColors, ...palette };

  return (
    <ThemeContext.Provider
      value={{
        mode,
        colors,
        isDark: mode === 'dark',
        toggleTheme,
        setTheme,
        auto,
        setAuto,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};
