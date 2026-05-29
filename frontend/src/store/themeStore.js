import { create } from 'zustand';

const getInitialTheme = () => {
  const stored = localStorage.getItem('civiq_theme');
  if (stored) return stored;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

export const useThemeStore = create((set) => ({
  theme: getInitialTheme(),
  isDark: getInitialTheme() === 'dark',

  toggleTheme: () =>
    set((state) => {
      const next = state.theme === 'light' ? 'dark' : 'light';
      localStorage.setItem('civiq_theme', next);
      if (next === 'dark') {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      return { theme: next, isDark: next === 'dark' };
    }),

  setTheme: (mode) => {
    localStorage.setItem('civiq_theme', mode);
    if (mode === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    set({ theme: mode, isDark: mode === 'dark' });
  },
}));