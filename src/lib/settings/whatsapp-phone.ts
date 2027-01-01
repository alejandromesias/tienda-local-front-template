/**
 * Which number receives the WhatsApp orders. Pure, so the settings reader and the end-to-end support
 * code share one rule: the WhatsApp settings may name their own number; empty or missing means the
 * business phone of the store settings.
 */

/** The WhatsApp number: the one the WhatsApp settings name, or the store's phone when they name none. */
export function resolveWhatsAppPhone(
  whatsapp: { readonly phone?: string },
  store: { readonly phone: string },
): string {
  return whatsapp.phone || store.phone;
}

/** The field that holds that number, as the site's CMS names it. */
export function whatsAppPhoneField(whatsapp: {
  readonly phone?: string | undefined;
}): string {
  return whatsapp.phone ? 'settings/whatsapp#phone' : 'settings/store#phone';
}

/**
 * The fake number: it belongs to nobody. The example content carries it, and a preview without a test number sends
 * its orders there.
 */
export const FAKE_WHATSAPP_PHONE = '593990000000';

type BuildEnv = { TEST_WHATSAPP_PHONE?: string };

/**
 * The number that receives the orders sent from a preview, so that an order can be tried whole without writing to
 * the store: TEST_WHATSAPP_PHONE of the build environment, else the fake number. It is not in the code or in the
 * settings, so a release cannot carry it to the live site.
 */
export function testWhatsAppPhone(
  env: BuildEnv = (globalThis as { process?: { env: BuildEnv } }).process
    ?.env ?? {},
): string {
  const phone = env.TEST_WHATSAPP_PHONE?.trim() ?? '';
  if (phone === '') return FAKE_WHATSAPP_PHONE;
  if (!/^\d{8,15}$/.test(phone)) {
    throw new Error(
      'TEST_WHATSAPP_PHONE must be digits only, country code first, 8 to 15 digits.',
    );
  }
  return phone;
}

/**
 * Throws when the live site would carry the fake number or the test one: the build fails and the version already
 * published stays up. It is asked for each number on its own, because the site shows the store's phone (contact card,
 * data for search engines) even when the WhatsApp settings name another number for the orders.
 */
export function assertLivePhone(
  phone: string | undefined,
  file: string,
  testPhone: () => string = testWhatsAppPhone,
): void {
  if (phone && (phone === FAKE_WHATSAPP_PHONE || phone === testPhone())) {
    throw new Error(
      `The live site cannot carry the test or the example phone number ${phone}. Set the store's own number in ${file} (phone).`,
    );
  }
}

/**
 * The number this build puts behind every WhatsApp button: the test number on a preview, else the resolved
 * one. No number stays no number, so a preview still shows that it is missing.
 */
export function whatsAppPhoneForBuild(
  phone: string,
  preview: boolean,
  testPhone: () => string = testWhatsAppPhone,
): string {
  return preview && phone ? testPhone() : phone;
}
