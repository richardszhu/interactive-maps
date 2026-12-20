/*
 * Light / dark theme for every page. Load it as a plain (blocking) script in <head> so the theme is
 * set before the first paint.
 *
 * Follows the system setting until the visitor presses a [data-theme-toggle] button; that choice is
 * remembered in localStorage (and forgotten again when it matches the system setting). The theme
 * lives in <html data-theme="light|dark">, and every change fires a `themechange` event on window
 * with `detail.theme`.
 */
(() => {
  const KEY = 'theme';
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const stored = () => {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null;
    }
  };
  const current = () => document.documentElement.dataset.theme;

  function apply(theme) {
    if (theme === current()) return;
    document.documentElement.dataset.theme = theme;
    document.querySelectorAll('[data-theme-toggle]').forEach(label);
    window.dispatchEvent(new CustomEvent('themechange', { detail: { theme } }));
  }

  function label(btn) {
    const dark = current() === 'dark';
    btn.textContent = dark ? '☀️' : '🌙';
    btn.title = btn.ariaLabel = dark ? 'Switch to light mode' : 'Switch to dark mode';
  }

  function toggle() {
    const next = current() === 'dark' ? 'light' : 'dark';
    try {
      if (next === (media.matches ? 'dark' : 'light')) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, next);
    } catch {}
    apply(next);
  }

  const s = stored();
  document.documentElement.dataset.theme = s === 'dark' || s === 'light' ? s : media.matches ? 'dark' : 'light';
  media.addEventListener('change', (e) => {
    if (!stored()) apply(e.matches ? 'dark' : 'light');
  });
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      label(btn);
      btn.addEventListener('click', toggle);
    });
  });
})();
