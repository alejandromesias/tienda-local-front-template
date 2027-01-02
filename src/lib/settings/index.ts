/**
 * Readers of the `settings` collection (src/content/settings/<kind>.yaml). Each call reads the entry
 * again, so a CMS preview that overlays a draft shows the draft on the next render. Components and
 * pages call these in their frontmatter; no other module reads the files. Each reader takes the language
 * of the page: a translated file is read first, and the main one when there is none.
 */
import { getEntry } from 'astro:content';
import type { SiteLanguage } from '../../store.config.ts';
import { isPreviewBuild, isProductionBuild } from '../seo/preview';
import { fill } from '../text';
import { readDocument } from '../translated-entry';
import type {
  ResolvedWhatsApp,
  Settings,
  SettingsKind,
  WhatsAppSettings,
} from './schema';
import { assertStoreValuesSet } from './store-value-texts';
import { type StoreValues, storeValues } from './values';
import {
  assertLivePhone,
  resolveWhatsAppPhone,
  whatsAppPhoneForBuild,
} from './whatsapp-phone';

export { fillStore, type StoreValues } from './values';

/** Stops the build when a text of a page or settings file names a store value that is not set. */
export async function checkStoreValueTexts(
  file: string,
  data: unknown,
  lang?: SiteLanguage,
): Promise<void> {
  await assertStoreValuesSet(file, data, async () => {
    const store = (await readDocument('settings', 'store', lang)).entry?.data;
    return store?.kind === 'store' ? store : undefined;
  });
}

/**
 * Loads the settings of one group: src/content/settings/<kind>.yaml, whose `kind` must be <kind>. A build of the live
 * site stops when the phone of the group is the fake number or the test one.
 */
export async function getSettings<K extends SettingsKind>(
  kind: K,
  lang?: SiteLanguage,
): Promise<Settings<K>> {
  const { entry, path } = await readDocument('settings', kind, lang);
  const file = `${path}.yaml`;
  if (!entry) throw new Error(`Missing settings: ${file}`);
  if (entry.data.kind !== kind) {
    throw new Error(
      `${file} has kind "${entry.data.kind}"; it must be "${kind}".`,
    );
  }
  await checkStoreValueTexts(file, entry.data, lang);
  if (isProductionBuild() && 'phone' in entry.data)
    assertLivePhone(entry.data.phone, file);
  return entry.data as Settings<K>;
}

export const getStore = (lang?: SiteLanguage) => getSettings('store', lang);

/**
 * The analytics settings. Every field is optional and the file itself may be missing (a content
 * repository from before the layer): the layer is then off, so this never throws.
 */
export async function getAnalytics(): Promise<Settings<'analytics'>> {
  const entry = await getEntry('settings', 'analytics');
  const data = entry?.data;
  return data?.kind === 'analytics'
    ? data
    : { kind: 'analytics', consentRequired: false };
}

/**
 * The WhatsApp settings with the store name filled into every text: the messages write `{store}`,
 * so a rebrand changes `name` in the site settings and nothing else. Only `{store}` is filled here;
 * the other placeholders ({ref}, {qty}, {threshold}...) stay for the module that builds each message,
 * which knows their values. Every reader of the messages gets the filled text. The number is the
 * resolved one: the WhatsApp settings' own, else the store's phone; a preview of a branch gets the test
 * number instead.
 */
export async function getWhatsApp(
  lang?: SiteLanguage,
): Promise<ResolvedWhatsApp> {
  const whatsapp = await getSettings('whatsapp', lang);
  const { name } = await getSettings('site', lang);
  const store = await getStore(lang);
  const filled = Object.fromEntries(
    Object.entries(whatsapp).map(([key, value]) => [
      key,
      typeof value === 'string' ? fill(value, { store: name }) : value,
    ]),
  ) as Settings<'whatsapp'>;
  return {
    ...filled,
    phone: whatsAppPhoneForBuild(
      resolveWhatsAppPhone(filled, store),
      isPreviewBuild(),
    ),
  };
}

/** The values copy names by placeholder ({store}, {threshold}, {surcharge}), read for this render. */
export async function getStoreValues(
  lang?: SiteLanguage,
): Promise<StoreValues> {
  return storeValues(await getSettings('site', lang), await getStore(lang));
}

/** The values of a settings entry without its `kind`: what a payload for the browser carries. */
export function valuesOf<K extends SettingsKind>(
  settings: Settings<K>,
): Omit<Settings<K>, 'kind'> {
  const { kind: _kind, ...values } = settings;
  return values;
}

/** What the cart script needs, written by the layout into a data attribute. */
export type WhatsAppBrowserSettings = WhatsAppSettings & {
  /** Null when the store has no free shipping. */
  freeShippingThreshold: number | null;
  /** Empty when the store has none. */
  orderPrefix: string;
};

/** A new object on each call, so a script that edits it cannot change the parsed settings. */
export function whatsappForBrowser(
  whatsapp: ResolvedWhatsApp,
  store: Pick<Settings<'store'>, 'freeShippingThreshold' | 'orderPrefix'>,
): WhatsAppBrowserSettings {
  const { kind: _kind, ...values } = whatsapp;
  return {
    ...values,
    freeShippingThreshold: store.freeShippingThreshold ?? null,
    orderPrefix: store.orderPrefix ?? '',
  };
}
