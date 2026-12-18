import { useCallback, useEffect, useState } from 'react';
import ThemeContext from './ThemeContext';

const STORAGE_KEY = 'deployx-theme';

const getSystemTheme = () => (
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: light)').matches
    ? 'light'
    : 'dark'
);

export const ThemeProvider = ({ children }) => {
  const [mode, setMode] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return ['light', 'dark', 'system'].includes(saved) ? saved : 'system';
    } catch {
      return 'system';
    }
  });
  const [systemTheme, setSystemTheme] = useState(getSystemTheme);
  const theme = mode === 'system' ? systemTheme : mode;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch (error) {
      console.warn('Unable to persist the DeployX theme preference:', error);
    }
  }, [theme, mode]);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const preference = window.matchMedia('(prefers-color-scheme: light)');
    const handleChange = event => setSystemTheme(event.matches ? 'light' : 'dark');
    if (preference.addEventListener) {
      preference.addEventListener('change', handleChange);
      return () => preference.removeEventListener('change', handleChange);
    }
    preference.addListener(handleChange);
    return () => preference.removeListener(handleChange);
  }, []);

  const setTheme = useCallback(nextMode => {
    if (['light', 'dark', 'system'].includes(nextMode)) setMode(nextMode);
  }, []);
  const toggleTheme = useCallback(() => setMode(current => (
    (current === 'system' ? systemTheme : current) === 'dark' ? 'light' : 'dark'
  )), [systemTheme]);

  return <ThemeContext.Provider value={{ theme, mode, setTheme, toggleTheme }}>{children}</ThemeContext.Provider>;
};
