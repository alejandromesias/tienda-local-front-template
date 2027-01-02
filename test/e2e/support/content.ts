// What the specs expect, read from the same content and settings files the build reads, so a CMS edit of a
// price, a label or the phone number does not break a spec. Node only: the specs run in Playwright's Node
// process, never in the page.
//
// The specs hold for any store's content: they take their products, categories, search word and questions from
// here. A helper that finds nothing to give skips the running test and says what the content lacks. A skip is
// decided on the content files only, never on what a page shows, so a section that should be there and is not
// still fails.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
// js-yaml (a dev dependency) ships no type declarations; load() returns the parsed value.
// @ts-expect-error -- untyped module
import { load } from 'js-yaml';
import { LISTING_PAGE_SIZE } from '../../../src/lib/catalog/listing';
import { distinctBrands } from '../../../src/lib/commerce/brands';
import { TEXT_DEFAULTS } from '../../../src/lib/content-defaults';
import { CONTACT_MAP_ANCHOR } from '../../../src/lib/routes';
import { resolveWhatsAppPhone } from '../../../src/lib/settings/whatsapp-phone';
import {
  linkWidthOf,
  WIDEST_LINK_WIDTH,
} from '../../../src/lib/site/menu-width';
import { test } from './fixtures';

export { LISTING_PAGE_SIZE };

/** The value, or a skip of the running test that says what the content lacks. */
function need<T>(value: T | undefined, missing: string): T {
  test.skip(value === undefined, missing);
  return value as T;
}

const CONTENT = join(import.meta.dirname, '..', '..', '..', 'src', 'content');

const readText = (path: string): string =>
  readFileSync(path, 'utf8').replace(/\r\n/g, '\n');

function readYaml<T>(path: string): T {
  return load(readText(path)) as T;
}

/** A file's copy over the defaults of the fields it leaves out (src/lib/content-defaults.ts). */
const withDefaults = <T>(defaults: Partial<T>, path: string): T =>
  ({ ...defaults, ...readYaml<Partial<T>>(path) }) as T;

/** The front matter of a Markdown content file. */
function readFrontMatter<T>(path: string): T {
  const match = /^---\n([\s\S]*?)\n---/.exec(readText(path));
  if (!match?.[1]) throw new Error(`${path} has no front matter`);
  return load(match[1]) as T;
}

export interface WhatsAppSettings {
  phone: string;
  header: string;
  orderRefTemplate: string;
  orderStatusTemplate: string;
  orderStatusDetailHeading: string;
  lineTemplate: string;
  lineTemplateNoVariant: string;
  totalTemplate: string;
  shippingFreeNote: string;
  shippingPendingNote: string;
  footer: string;
}

export interface ContactsCopy {
  sections: ((
    | { type: 'heading' }
    | {
        type: 'contact';
        cards: { whatsapp: { label: string; prefill: string } };
      }
    | { type: 'map'; title: string; directions: string }
  ) & { hidden?: boolean })[];
}

export interface CartCopy {
  title: string;
  ariaDrawer: string;
  clearLabel: string;
  ariaClear: string;
  ariaClose: string;
  ariaRemove: string;
  ariaDecrease: string;
  ariaIncrease: string;
  undoRemoved: string;
  undoCleared: string;
  undoLabel: string;
  emptyLine1: string;
  emptyLine2: string;
  emptyButtonLabel: string;
  checkoutLabel: string;
  continueLabel: string;
  sentTitle: string;
  sentRestoreLabel: string;
  priceChanged: string;
  itemRemoved: string;
  ordersHeading: string;
  orderStatusLabel: string;
  ariaOrderStatus: string;
}

/** A link of the menu or the help column: its text and its address. */
interface MenuLink {
  label: string;
  href: string;
}

export interface HeaderCopy {
  nav: MenuLink[];
  aria: { cart: string; menu: string };
  theme: { toLight: string; toDark: string };
}

export interface SearchCopy {
  openLabel: string;
  inputLabel: string;
  viewAllTopLabel: string;
}

export interface NavDrawerCopy {
  ariaDrawer: string;
  ariaClose: string;
  ariaRemove: string;
}

export interface ProductPageCopy {
  quantityIncrease: string;
  mobileBar: string;
  addToCart: string;
  orderWhatsapp: string;
  orderNow: string;
  askAdd: string;
  askViewCart: string;
  askCancel: string;
}

export interface CollectionCopy {
  categoriesLabel: string;
  resultCount: { one: string; many: string };
  loadMoreLabel: string;
}

export interface SearchPageCopy {
  resultCount: { one: string; many: string };
}

export interface Variant {
  id: string;
  sku: string;
  title: string;
  price: { amount: number; currency: string };
  available: boolean;
}

export interface Product {
  handle: string;
  title: string;
  brand: string;
  tags: string[];
  /** The handles of the product's categories. */
  categories: string[];
  isCombo: boolean;
  /** How many photos the product has. */
  photos: number;
  variants: Variant[];
}

export interface Category {
  handle: string;
  title: string;
  order?: number;
  draft?: boolean;
}

/** The WhatsApp settings with the number resolved as the site does: its own, else the store's phone. */
export const whatsapp = (): WhatsAppSettings => {
  const settings = withDefaults<WhatsAppSettings & { phone?: string }>(
    TEXT_DEFAULTS.settings.whatsapp,
    join(CONTENT, 'settings', 'whatsapp.yaml'),
  );
  const store = readYaml<{ phone: string }>(
    join(CONTENT, 'settings', 'store.yaml'),
  );
  return { ...settings, phone: resolveWhatsAppPhone(settings, store) };
};
/**
 * The two phone values as the YAML holds them, read without the resolver: the store's business phone and the
 * WhatsApp settings' own number (empty when they name none). A spec compares the order link with these, so
 * it does not agree with a broken resolver.
 */
export const storeHours = (): string =>
  need(
    readYaml<{ hours?: string }>(join(CONTENT, 'settings', 'store.yaml'))
      .hours || undefined,
    'the store settings give no opening hours',
  );
export const storePhone = (): string =>
  readYaml<{ phone: string }>(join(CONTENT, 'settings', 'store.yaml')).phone;
/** The letters the order references start with, then a hyphen; empty when the store sets none. */
export const orderRefStart = (): string => {
  const { orderPrefix } = readYaml<{ orderPrefix?: string }>(
    join(CONTENT, 'settings', 'store.yaml'),
  );
  return orderPrefix ? `${orderPrefix}-` : '';
};
export const ownWhatsAppPhone = (): string =>
  readYaml<{ phone?: string }>(join(CONTENT, 'settings', 'whatsapp.yaml'))
    .phone ?? '';
export const cartCopy = (): CartCopy =>
  withDefaults<CartCopy>(
    TEXT_DEFAULTS.settings.cart,
    join(CONTENT, 'settings', 'cart.yaml'),
  );
const contactsCopy = (): ContactsCopy =>
  readYaml(join(CONTENT, 'pages', 'contacts.yaml'));
/** The section of one type of the contact page, as its YAML holds it (the page's sections are a list). */
export const contactsSection = <
  T extends ContactsCopy['sections'][number]['type'],
>(
  type: T,
): Extract<ContactsCopy['sections'][number], { type: T }> => {
  const found = contactsCopy().sections.find(
    (
      section,
    ): section is Extract<ContactsCopy['sections'][number], { type: T }> =>
      section.type === type && !section.hidden,
  );
  return need(found, `contacts.yaml shows no ${type} section`);
};
/** The store's map location (the pin of the contact map and the start of the directions), when the settings give one. */
export const storeLocation = (): { lat: number; lng: number } | undefined =>
  readYaml<{ location?: { lat: number; lng: number } }>(
    join(CONTENT, 'settings', 'store.yaml'),
  ).location;
/** The map embed link the settings hold, which the page uses when there is no location. */
export const storeMapEmbedFallback = (): string =>
  readYaml<{ mapEmbedUrl?: string }>(join(CONTENT, 'settings', 'store.yaml'))
    .mapEmbedUrl ?? '';
/** Skips the test when the store gives no map: no coordinates and no embed link. */
export const needsMap = (): void => {
  test.skip(
    !storeLocation() && !storeMapEmbedFallback(),
    'the store settings give no map location',
  );
};
/** The text a card shows in its brand line when the product has no brand ("{store}" unless the settings say otherwise). */
export const brandFallback = (): string =>
  readYaml<{ brandFallback?: string }>(
    join(CONTENT, 'settings', 'product-card.yaml'),
  ).brandFallback ?? '';
export const headerCopy = (): HeaderCopy =>
  withDefaults<HeaderCopy>(
    TEXT_DEFAULTS.settings.header,
    join(CONTENT, 'settings', 'header.yaml'),
  );

/** The menu's links to pages of the site that the header shows: the combos page only while there is a combo. */
const menuLinks = (): MenuLink[] =>
  headerCopy().nav.filter(
    (item) => item.href !== '/tienda/combos/' || combos().length > 0,
  );

/** The first width in pixels at which the header draws the menu's links, by the rule the header itself follows. */
export const menuLinksWidth = (): number =>
  linkWidthOf(menuLinks().map((link) => link.label)) ?? WIDEST_LINK_WIDTH;

/**
 * A link of the main menu to a page: the one to `preferred` when the menu has it, else the first to another
 * page than `except` and the home page.
 */
export function menuPageLink(preferred: string, except?: string): MenuLink {
  const pages = menuLinks().filter(
    ({ href }) =>
      href.startsWith('/') &&
      !href.startsWith('/#') &&
      href !== '/' &&
      href !== except,
  );
  return need(
    pages.find((link) => link.href === preferred) ?? pages[0],
    'the menu links no page to follow',
  );
}
export const searchCopy = (): SearchCopy =>
  withDefaults<SearchCopy>(
    TEXT_DEFAULTS.settings.search,
    join(CONTENT, 'settings', 'search.yaml'),
  );
export const navDrawerCopy = (): NavDrawerCopy =>
  withDefaults<NavDrawerCopy>(
    TEXT_DEFAULTS.settings['nav-drawer'],
    join(CONTENT, 'settings', 'nav-drawer.yaml'),
  );
export const productPageCopy = (): ProductPageCopy =>
  withDefaults<ProductPageCopy>(
    TEXT_DEFAULTS.pages.product,
    join(CONTENT, 'pages', 'product.yaml'),
  );
/** How many brands Nosotros shows on a phone before its button (AboutBrands.astro). */
const BRANDS_ON_A_PHONE = 10;

/** The brands section of Nosotros, shown only when a product names a brand. */
function brandsSection(): { moreLabel?: string; count: number } {
  const section = shownSections('about').find((s) => s.type === 'brands');
  return need(
    section && {
      moreLabel: section.moreLabel,
      count: distinctBrands(products().map((p) => p.brand)).length,
    },
    'Nosotros shows no brands section: none in about.yaml, or no product names a brand',
  );
}
/** Skips the test when Nosotros shows no brands. */
export const needsBrands = (): void => {
  brandsSection();
};
/** The label of the button that shows the rest of the brands; the test is skipped when all of them fit. */
export const brandsMoreLabel = (): string => {
  const { count, moreLabel } = brandsSection();
  test.skip(
    count <= BRANDS_ON_A_PHONE,
    `${count} brands: a button for the rest needs more than ${BRANDS_ON_A_PHONE}`,
  );
  return moreLabel ?? '';
};
export const collectionCopy = (): CollectionCopy =>
  withDefaults<CollectionCopy>(
    TEXT_DEFAULTS.pages.collection,
    join(CONTENT, 'pages', 'collection.yaml'),
  );
export const searchPageCopy = (): SearchPageCopy =>
  readYaml(join(CONTENT, 'pages', 'search.yaml'));

/** The store's name and its free-shipping threshold in dollars, undefined when it has none. */
export function storeValues(): { name: string; threshold?: number } {
  const site = readYaml<{ name: string }>(
    join(CONTENT, 'settings', 'site.yaml'),
  );
  const store = readYaml<{ freeShippingThreshold?: number }>(
    join(CONTENT, 'settings', 'store.yaml'),
  );
  return { name: site.name, threshold: store.freeShippingThreshold };
}

interface ProductFile {
  title: string;
  brand?: string;
  tags?: string[];
  categories: string[];
  isCombo?: boolean;
  draft?: boolean;
  order?: number;
  images?: unknown[];
  variants: (Omit<Variant, 'available'> & { available?: boolean })[];
}

/** Every product on the site (hidden ones left out), in the shop's order. The handle is the file name. */
export function products(): Product[] {
  const folder = join(CONTENT, 'products');
  return (
    readdirSync(folder)
      .filter((name) => name.endsWith('.md'))
      .map((name) => ({
        handle: name.slice(0, -'.md'.length),
        data: readFrontMatter<ProductFile>(join(folder, name)),
      }))
      .filter(({ data }) => !data.draft)
      // The lowest order first; one with no number goes before the numbered ones; ties by file name.
      .sort(
        (a, b) =>
          (a.data.order ?? Number.MIN_SAFE_INTEGER) -
            (b.data.order ?? Number.MIN_SAFE_INTEGER) ||
          (a.handle < b.handle ? -1 : 1),
      )
      .map(({ handle, data }) => ({
        handle,
        title: data.title,
        brand: data.brand ?? '',
        tags: data.tags ?? [],
        categories: data.categories,
        isCombo: data.isCombo ?? false,
        photos: data.images?.length ?? 0,
        variants: data.variants.map((v) => ({
          ...v,
          available: v.available ?? true,
        })),
      }))
  );
}

const combos = (): Product[] => products().filter((p) => p.isCombo);
/** Skips the test when the store has no combo, and so no combos page. */
export const needsCombos = (): void => {
  test.skip(combos().length === 0, 'the catalog has no combo');
};

/** Every category that is not hidden, in the shop's order. The handle is the file name. */
function visibleCategories(): Category[] {
  const folder = join(CONTENT, 'categories');
  return readdirSync(folder)
    .filter((name) => name.endsWith('.yaml'))
    .map((name) => ({
      handle: name.slice(0, -'.yaml'.length),
      ...readYaml<{ title: string; order?: number; draft?: boolean }>(
        join(folder, name),
      ),
    }))
    .filter((category) => !category.draft)
    .sort(
      (a, b) =>
        (a.order ?? Number.MAX_SAFE_INTEGER) -
          (b.order ?? Number.MAX_SAFE_INTEGER) ||
        a.handle.localeCompare(b.handle),
    );
}

/** The categories the site lists: not hidden, and with a product in them. */
export function categories(): Category[] {
  const used = new Set(products().flatMap((p) => p.categories));
  return visibleCategories().filter((category) => used.has(category.handle));
}

const flavoured = (): Product | undefined =>
  products().find(
    (p) =>
      !p.isCombo &&
      p.variants.length > 1 &&
      p.variants.every((v) => v.available),
  );

/** A product with two or more flavours or presentations, all of them in stock: one to pick on. */
export const productWithFlavours = (): Product =>
  need(flavoured(), 'no product has two variants in stock');

/** A product that can be bought, one with a choice when the store has one. Undefined when nothing is in stock. */
export const findBuyableProduct = (): Product | undefined =>
  flavoured() ?? products().find((p) => p.variants.some((v) => v.available));
export const buyableProduct = (): Product =>
  need(findBuyableProduct(), 'no product is in stock');

/** The product's in-stock variant at `index`, else its first in stock. */
export function variantInStock(product: Product, index = 0): Variant {
  const inStock = product.variants.filter((v) => v.available);
  return need(
    inStock[index] ?? inStock[0],
    `${product.handle} has no variant in stock`,
  );
}

/** Skips the test when no card of the shop's first page adds to the cart by itself. */
export const needsQuickAddCard = (): void => {
  test.skip(
    !products()
      .slice(0, LISTING_PAGE_SIZE)
      .some((p) => p.variants.length === 1 && p.variants[0]?.available),
    'no product on the first shop page has a single variant in stock, so no card has its own add button',
  );
};
/** Fills `{name}` placeholders, as the site's own copy does. */
export function fill(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.hasOwn(values, key) ? String(values[key]) : match,
  );
}

/** A price as the cart and the message write it: "$90.00". */
export function money(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

/** Letters without accents, in lower case: how the search compares text. */
function plain(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Joins message lines with line breaks and leaves out the blank ones, as the site's message builder does. */
export function joinMessage(parts: string[]): string {
  return parts
    .filter((line) => line.trim() !== '')
    .join('\n')
    .trim();
}

/** Every product's title and the words the site's search looks in for it, read once for each question. */
function searchable(): { title: string; words: string[] }[] {
  const names = new Map(visibleCategories().map((c) => [c.handle, c.title]));
  return products().map((p) => ({
    title: p.title,
    words: plain(
      [
        p.title,
        p.brand,
        ...p.tags,
        ...p.categories.map((c) => names.get(c) ?? ''),
      ].join(' '),
    ).split(/[^\p{L}\p{N}]+/u),
  }));
}

/** The titles a one-word query finds among these: a word of theirs starts with it. */
const found = (all: ReturnType<typeof searchable>, query: string): string[] =>
  all
    .filter(({ words }) => words.some((word) => word.startsWith(query)))
    .map(({ title }) => title);

export const searchMatches = (query: string): string[] =>
  found(searchable(), query);

/**
 * The word of the catalog that finds the most products, among those that find more than `over` and no more
 * than one page of results. Undefined when no word does.
 */
export function findSearchWord(over = 0): string | undefined {
  const all = searchable();
  return [...new Set(all.flatMap(({ words }) => words))]
    .filter((word) => /^[a-z]{3,}$/.test(word))
    .map((word) => ({ word, count: found(all, word).length }))
    .filter(({ count }) => count > over && count <= LISTING_PAGE_SIZE)
    .sort((a, b) => b.count - a.count || (a.word < b.word ? -1 : 1))[0]?.word;
}
export const searchWord = (over = 0): string =>
  need(
    findSearchWord(over),
    `no word of the catalog finds more than ${over} and at most ${LISTING_PAGE_SIZE} products`,
  );

interface Section {
  type: string;
  hidden?: boolean;
  anchor?: string;
  moreLabel?: string;
  handles?: string[];
  products?: string[];
  primaryButton?: { label: string; href: string };
  link?: { label: string; href: string };
  items?: { anchor?: string }[];
}

/** Whether a section has something to show, by the rules of src/lib/pages/sections.ts. */
function hasContent(section: Section): boolean {
  switch (section.type) {
    case 'featured':
      return products().some((p) => section.products?.includes(p.handle));
    case 'combos':
      return combos().length > 0;
    case 'categories':
      return categories().some((c) => section.handles?.includes(c.handle));
    case 'brands':
      return products().some((p) => p.brand.trim() !== '');
    case 'social':
      return hasSocialAccount();
    case 'map':
      return Boolean(storeLocation() || storeMapEmbedFallback());
    default:
      return true;
  }
}

/** Whether the store settings give an account the social section can show: a handle and its link. */
function hasSocialAccount(): boolean {
  const { instagram, tiktok } = readYaml<
    Partial<Record<'instagram' | 'tiktok', { handle?: string; url?: string }>>
  >(join(CONTENT, 'settings', 'store.yaml'));
  return [instagram, tiktok].some((account) =>
    Boolean(account?.handle && account.url),
  );
}

/** The sections a page shows: not hidden, and with something to show. */
export function shownSections(page: 'home' | 'about' | 'contacts'): Section[] {
  return readYaml<{ sections: Section[] }>(
    join(CONTENT, 'pages', `${page}.yaml`),
  ).sections.filter((section) => !section.hidden && hasContent(section));
}

/**
 * The ids a page's sections must draw, since links point at them: each shown section's anchor, its
 * questions' and the map's fixed one.
 */
export function sectionAnchors(page: 'home' | 'about' | 'contacts'): string[] {
  return shownSections(page).flatMap((section) =>
    [
      section.type === 'map' ? CONTACT_MAP_ANCHOR : section.anchor,
      ...(section.items ?? []).map((item) => item.anchor),
    ].flatMap((anchor) => anchor || []),
  );
}

/** The section of one type that Inicio shows; the test is skipped without it. */
export function homeSection(type: string): Section {
  return need(
    shownSections('home').find((section) => section.type === type),
    `Inicio shows no ${type} section`,
  );
}

/** The primary button of Inicio's hero: its label and its link, as the home page's file holds them. */
export const homeHeroButton = (): { label: string; href: string } =>
  need(homeSection('hero').primaryButton, 'the hero has no primary button');

/** The link under a section of Inicio of this type, such as the combos' "Ver todos los combos": its label and its link. */
export const homeSectionLink = (
  type: string,
): { label: string; href: string } =>
  need(homeSection(type).link, `the ${type} section has no link`);

/** The title of the first category tile on Inicio: the first listed category of its section. */
export function firstHomeCategoryTitle(): string {
  const handles = homeSection('categories').handles ?? [];
  const listed = categories();
  return need(
    handles
      .map((handle) => listed.find((c) => c.handle === handle))
      .find((category) => category !== undefined)?.title,
    'Inicio shows no category tile',
  );
}

/**
 * A footer help link to a question that Inicio shows: its label and the question's anchor. A question other
 * than the first is preferred, since the first one starts open.
 */
export function footerQuestionLink(): { label: string; anchor: string } {
  const anchors = (
    shownSections('home').find((s) => s.type === 'faq')?.items ?? []
  ).map((item) => item.anchor);
  const links = readYaml<{ help?: MenuLink[] }>(
    join(CONTENT, 'settings', 'footer.yaml'),
  ).help?.flatMap(({ label, href }) =>
    href.startsWith('/#') && anchors.includes(href.slice(2))
      ? [{ label, anchor: href.slice(2) }]
      : [],
  );
  return need(
    links?.find((link) => link.anchor !== anchors[0]) ?? links?.[0],
    'the footer links no question that Inicio shows',
  );
}
