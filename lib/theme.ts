export const THEME_STORAGE_KEY = "chalpy-theme";

/* Runs in <head> before first paint so the saved theme is applied without a flash. Dark is the default. */
export const themeInitScript = `(function(){try{var t=localStorage.getItem('${THEME_STORAGE_KEY}');document.documentElement.classList.toggle('dark',t!=='light');}catch(e){document.documentElement.classList.add('dark');}})();`;
