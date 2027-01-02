// The sitemap: every address the build lists, in every language, from the same catalog as the pages. It also runs
// the publish checks of the links (docs/content-model.md, "Links in the menus"), once per build.
import type { APIRoute } from 'astro';
import { listedCategories } from '../lib/catalog/listed-categories';
import { hasCombos } from '../lib/catalog/listing';
import { commerce } from '../lib/commerce';
import { PAGE_DOCUMENTS } from '../lib/fixed-set-loader';
import { listInfoPages } from '../lib/info';
import { getPage } from '../lib/pages';
import {
  type CopyDocument,
  copyLinkProblems,
  copyLinksError,
  textLinkProblems,
  type CopyLinkProblem,
} from '../lib/pages/catalog-links';
import { homeAnchorsOf } from '../lib/pages/home-anchors';
import { routesFor } from '../lib/routes';
import { pagePaths, sitemapXml } from '../lib/seo/sitemap';
import { getSettings } from '../lib/settings';
import {
  footerHelpLinks,
  hiddenCategoryTitle,
  hiddenInfoTitle,
  navLinks,
  type UnknownLink,
  unknownLinksError,
  unknownPageLinks,
} from '../lib/site/links';
import { linkWidthOf, menuTooLongError } from '../lib/site/menu-width';
import { plainHeading } from '../lib/text';
import { readDocument } from '../lib/translated-entry';
import { SITE_LANGUAGES, type SiteLanguage } from '../store.config.ts';

/** The documents whose links are checked, as one language reads them. */
async function documentsOf(lang: SiteLanguage) {
  // A file is named in a message by the one that was read: the translation, or the main file.
  const fileOf = async (
    collection: 'pages' | 'settings' | 'info',
    id: string,
  ): Promise<string> =>
    (await readDocument(collection, id, lang)).path.slice(
      'src/content/'.length,
    );
  const translationOf = async (
    id: string,
  ): Promise<SiteLanguage | undefined> =>
    (await fileOf('settings', id)) === `settings/${id}` ? undefined : lang;
  const [header, footer, home, copies, info, headerIn, footerIn] =
    await Promise.all([
      getSettings('header', lang),
      getSettings('footer', lang),
      getPage('home', lang),
      Promise.all(
        PAGE_DOCUMENTS.map(
          async (name): Promise<CopyDocument> => ({
            copy: await getPage(name, lang),
            file: await fileOf('pages', name),
          }),
        ),
      ),
      listInfoPages(lang),
      translationOf('header'),
      translationOf('footer'),
    ]);
  const texts = await Promise.all(
    info
      // The text of a hidden page is not on the site, so its links are checked once it is shown.
      .filter((page) => !page.draft)
      .map(async (page) => ({
        file: await fileOf('info', page.id),
        address: routesFor(lang).info(page.id),
        html: page.html,
      })),
  );
  return {
    lang,
    header,
    footer,
    home,
    copies,
    info,
    texts,
    headerIn,
    footerIn,
  };
}

/** `all` with those of `found` it does not hold yet: a file two languages share is reported once. */
function addNew<T>(all: readonly T[], found: readonly T[]): T[] {
  const known = new Set(all.map((item) => JSON.stringify(item)));
  return [...all, ...found.filter((item) => !known.has(JSON.stringify(item)))];
}

export const GET: APIRoute = async ({ site }) => {
  if (!site)
    throw new Error('The sitemap needs the site address: set SITE_URL.');
  const [collections, allProducts, languages] = await Promise.all([
    commerce.listCollections({ drafts: true }),
    commerce.listProducts({ drafts: true }),
    Promise.all(SITE_LANGUAGES.map(documentsOf)),
  ]);
  // Every language has the same pages: an information page is hidden or not by its main file.
  const info = languages[0]?.info ?? [];
  const visible = collections.filter((collection) => !collection.draft);
  const hidden = collections.filter((collection) => collection.draft);
  const products = allProducts.filter((product) => !product.draft);
  const infoPages = info.filter((page) => !page.draft);
  const hiddenInfo = info
    .filter((page) => page.draft)
    .map((page) => ({ handle: page.id, title: plainHeading(page.title) }));
  // The sitemap lists only the categories the lists show. The links are checked against every page the
  // build writes, so a category with no product on sale (its page stays) is no broken link.
  const listed = listedCategories(visible, products);
  const paths = SITE_LANGUAGES.flatMap((lang) =>
    pagePaths(listed, products, infoPages, lang),
  );
  // The links of the menu, the help column, the page copy and the text of the information pages must name a page the build writes. This runs
  // once per build, here, and not in the header, the footer or the pages: a half-typed address would blank
  // the CMS preview. The search page is written too, though the sitemap leaves it out. The menu must also
  // fit one of the widths the header draws its links from; a menu that fits none stops the publish here too.
  const pages = SITE_LANGUAGES.flatMap((lang) => [
    ...pagePaths(visible, products, infoPages, lang),
    routesFor(lang).search(),
  ]);
  const hiddenPages = {
    categories: hidden,
    products: allProducts.filter((product) => product.draft),
    info: hiddenInfo,
  };
  let unknown: UnknownLink[] = [];
  let copyProblems: CopyLinkProblem[] = [];
  const tooLong: string[] = [];
  for (const documents of languages) {
    const { header, footer, home, copies, texts } = documents;
    const context = {
      withCombos: hasCombos(products),
      anchors: homeAnchorsOf(home),
    };
    const menu = navLinks(header, context);
    const unknownIn = (
      list: UnknownLink['list'],
      links: ReturnType<typeof navLinks>,
      translation: SiteLanguage | undefined,
    ) =>
      unknownPageLinks(links, pages).map(
        (link): UnknownLink => ({
          list,
          link,
          hiddenTitle: hiddenCategoryTitle(link, hidden),
          hiddenPageTitle: hiddenInfoTitle(link, hiddenInfo),
          translation,
        }),
      );
    unknown = addNew(unknown, [
      ...unknownIn('menu', menu, documents.headerIn),
      ...unknownIn(
        'help',
        footerHelpLinks(footer, context),
        documents.footerIn,
      ),
    ]);
    copyProblems = addNew(copyProblems, [
      ...copyLinkProblems(copies, new Set(pages), hiddenPages),
      ...textLinkProblems(texts, new Set(pages), hiddenPages),
    ]);
    if (linkWidthOf(menu.map((link) => link.label)) === undefined) {
      const { headerIn } = documents;
      tooLong.push(
        headerIn ? `[${headerIn}] ${menuTooLongError()}` : menuTooLongError(),
      );
    }
  }
  const problems: string[] = [];
  if (unknown.length > 0) problems.push(unknownLinksError(unknown));
  // A menu that falls back to the main one gives the same line again.
  problems.push(...new Set(tooLong));
  if (copyProblems.length > 0) problems.push(copyLinksError(copyProblems));
  // Every build refuses, the preview ones too: the CMS checks a publish with a preview build, so skipping
  // there would let a broken link be published. The page on screen is rendered on its own and stays.
  if (problems.length > 0) throw new Error(problems.join('\n'));
  return new Response(sitemapXml(site, paths), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
