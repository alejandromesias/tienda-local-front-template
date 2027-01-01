/**
 * The saved-data key of the light or dark choice, apart from the other names in store-names.ts so that the theme
 * button's script imports nothing shared with the cart and stays inside each page. Its value never changes.
 * It is written here and in src/store.config.ts, which a test holds to it: a script that imports the config is
 * no longer inside the page.
 */
export const THEME_KEY = 'tienda-theme';
