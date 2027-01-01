import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  assertLivePhone,
  FAKE_WHATSAPP_PHONE,
  resolveWhatsAppPhone,
  testWhatsAppPhone,
  whatsAppPhoneField,
  whatsAppPhoneForBuild,
} from './whatsapp-phone';

// None of these is a mobile number, so none can belong to anyone.
const STORE = { phone: '593200000000' };
const OWN = '593200000001';
const TEST = '593200000002';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('resolveWhatsAppPhone', () => {
  it('uses the store phone when the WhatsApp settings name none', () => {
    expect(resolveWhatsAppPhone({}, STORE)).toBe(STORE.phone);
  });

  it('uses the number the WhatsApp settings name over the store phone', () => {
    expect(resolveWhatsAppPhone({ phone: OWN }, STORE)).toBe(OWN);
  });

  it('treats an empty number as unset, so the store phone is used', () => {
    expect(resolveWhatsAppPhone({ phone: '' }, STORE)).toBe(STORE.phone);
  });

  it('treats an explicitly undefined number as unset', () => {
    expect(resolveWhatsAppPhone({ phone: undefined }, STORE)).toBe(STORE.phone);
  });

  it('gives an empty text when neither names a number, so the order link reports it', () => {
    expect(resolveWhatsAppPhone({}, { phone: '' })).toBe('');
  });
});

describe('testWhatsAppPhone', () => {
  it('is the number of the build variable, without the spaces around it', () => {
    expect(testWhatsAppPhone({ TEST_WHATSAPP_PHONE: ` ${TEST} ` })).toBe(TEST);
  });

  it.each([{}, { TEST_WHATSAPP_PHONE: '' }, { TEST_WHATSAPP_PHONE: '  ' }])(
    'is the fake number with %o',
    (env) => {
      expect(testWhatsAppPhone(env)).toBe('593990000000');
    },
  );

  it.each(['+593200000002', '593 200 000 002', '5932000', '5932000000000000'])(
    'refuses %s',
    (phone) => {
      expect(() => testWhatsAppPhone({ TEST_WHATSAPP_PHONE: phone })).toThrow(
        'TEST_WHATSAPP_PHONE must be digits only',
      );
    },
  );

  it('reads the environment of the build by default', () => {
    vi.stubEnv('TEST_WHATSAPP_PHONE', TEST);
    expect(testWhatsAppPhone()).toBe(TEST);
  });
});

describe('whatsAppPhoneForBuild', () => {
  const testPhone = () => TEST;

  it('sends the orders of a preview to the test number', () => {
    expect(whatsAppPhoneForBuild(STORE.phone, true, testPhone)).toBe(TEST);
  });

  it('takes the test number from the build environment', () => {
    vi.stubEnv('TEST_WHATSAPP_PHONE', TEST);
    expect(whatsAppPhoneForBuild(STORE.phone, true)).toBe(TEST);
  });

  it('sends the orders of a preview to the fake number without a test number', () => {
    vi.stubEnv('TEST_WHATSAPP_PHONE', '');
    expect(whatsAppPhoneForBuild(STORE.phone, true)).toBe(FAKE_WHATSAPP_PHONE);
  });

  it('keeps the store number in a build that is not a preview', () => {
    expect(whatsAppPhoneForBuild(STORE.phone, false, testPhone)).toBe(
      STORE.phone,
    );
  });

  it('keeps a missing number missing on a preview', () => {
    expect(whatsAppPhoneForBuild('', true, testPhone)).toBe('');
  });
});

describe('assertLivePhone', () => {
  const testPhone = () => TEST;

  it.each([
    ['test', TEST],
    ['fake', FAKE_WHATSAPP_PHONE],
  ])(
    'throws on the %s number and names the file to correct',
    (_name, phone) => {
      expect(() => assertLivePhone(phone, 'store.yaml', testPhone)).toThrow(
        `test or the example phone number ${phone}. Set the store's own number in store.yaml`,
      );
    },
  );

  it('takes the test number from the build environment', () => {
    vi.stubEnv('TEST_WHATSAPP_PHONE', TEST);
    expect(() => assertLivePhone(TEST, 'store.yaml')).toThrow();
  });

  it.each([STORE.phone, '', undefined])('accepts %j', (phone) => {
    expect(() => assertLivePhone(phone, 'store.yaml', testPhone)).not.toThrow();
  });
});

describe('whatsAppPhoneField', () => {
  it('names the store phone when the WhatsApp settings have no number of their own', () => {
    expect(whatsAppPhoneField({ phone: '' })).toBe('settings/store#phone');
    expect(whatsAppPhoneField({})).toBe('settings/store#phone');
  });

  it('names the WhatsApp number when the settings have one', () => {
    expect(whatsAppPhoneField({ phone: OWN })).toBe('settings/whatsapp#phone');
  });
});
