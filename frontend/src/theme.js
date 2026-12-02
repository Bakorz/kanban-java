import { useEffect, useLayoutEffect, useState } from 'react';

// Keep the key and initial colors in sync with the pre-paint script in index.html.
const STORAGE_KEY = 'kanban-theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';
const validOverride = (value) => value === 'light' || value === 'dark' ? value : null;

function readOverride() {
  try { return validOverride(window.localStorage.getItem(STORAGE_KEY)); }
  catch { return null; }
}

export function useAppTheme(isLanding) {
  const [override, setOverride] = useState(readOverride);
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.(DARK_QUERY)?.matches ?? false);
  const system = systemDark ? 'dark' : 'light';
  const scheme = override ?? system;

  useEffect(() => {
    const query = window.matchMedia?.(DARK_QUERY);
    const onSchemeChange = (event) => setSystemDark(event.matches);
    const onStorageChange = (event) => {
      if (event.key === STORAGE_KEY || event.key === null) setOverride(readOverride());
    };
    query?.addEventListener?.('change', onSchemeChange);
    if (query) setSystemDark(query.matches);
    window.addEventListener('storage', onStorageChange);
    return () => {
      query?.removeEventListener?.('change', onSchemeChange);
      window.removeEventListener('storage', onStorageChange);
    };
  }, []);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (isLanding) delete root.dataset.appTheme;
    else root.dataset.appTheme = scheme;
    const colorScheme = document.querySelector('meta[name="color-scheme"]');
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (colorScheme) colorScheme.content = isLanding ? 'light' : scheme;
    if (themeColor) themeColor.content = !isLanding && scheme === 'dark' ? '#101a2b' : '#ffffff';
    return () => {
      delete root.dataset.appTheme;
      if (colorScheme) colorScheme.content = 'light';
      if (themeColor) themeColor.content = '#ffffff';
    };
  }, [isLanding, scheme]);

  function toggle() {
    const next = scheme === 'dark' ? 'light' : 'dark';
    // Clear the override only when the user toggles back to the system theme,
    // not when a scheduled device appearance change happens to match it.
    const preference = next === system ? null : next;
    setOverride(preference);
    try {
      if (preference === null) window.localStorage.removeItem(STORAGE_KEY);
      else window.localStorage.setItem(STORAGE_KEY, preference);
    } catch { /* The in-memory preference still works. */ }
  }

  return { scheme, toggle };
}
