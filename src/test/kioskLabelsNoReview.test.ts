import { describe, it, expect } from 'vitest';
import enLocale from '../i18n/locales/en.json';
import hiLocale from '../i18n/locales/hi.json';
import mlLocale from '../i18n/locales/ml.json';
import { CLIENT_TIMEOUT_MS } from '../services/aiBrief';
import { SERVER_TIMEOUT_MS } from '../../api/brief';
import vercelConfig from '../../vercel.json';

describe('Kiosk Department Labels & Gemini Timeout Verification', () => {
  const departments = [
    'opd',
    'orthopedics',
    'cardiology',
    'pediatrics',
    'ent',
    'lab',
    'radiology',
    'x-ray',
    'ct',
    'mri',
    'pharmacy',
  ];

  it('ensures no rendered kiosk department label contains "native review" in English', () => {
    departments.forEach((deptKey) => {
      const label = (enLocale.kiosk.departments as Record<string, string>)[deptKey];
      expect(label).toBeDefined();
      expect(label.toLowerCase()).not.toContain('native review');
      expect(label.toLowerCase()).not.toContain('todo');
      expect(label.toLowerCase()).not.toContain('unverified');
    });
  });

  it('ensures no rendered kiosk department label contains "native review" in Hindi', () => {
    departments.forEach((deptKey) => {
      const label = (hiLocale.kiosk.departments as Record<string, string>)[deptKey];
      expect(label).toBeDefined();
      expect(label.toLowerCase()).not.toContain('native review');
      expect(label.toLowerCase()).not.toContain('todo');
      expect(label.toLowerCase()).not.toContain('unverified');
    });
  });

  it('ensures no rendered kiosk department label contains "native review" in Malayalam', () => {
    departments.forEach((deptKey) => {
      const label = (mlLocale.kiosk.departments as Record<string, string>)[deptKey];
      expect(label).toBeDefined();
      expect(label.toLowerCase()).not.toContain('native review');
      expect(label.toLowerCase()).not.toContain('todo');
      expect(label.toLowerCase()).not.toContain('unverified');
    });
  });

  it('ensures the entire kiosk translation namespace contains zero "native review" markers across all 3 languages', () => {
    const checkObj = (obj: any, lang: string) => {
      const str = JSON.stringify(obj);
      expect(str.toLowerCase(), `Found "native review" marker in ${lang} kiosk`).not.toContain('native review');
      expect(str.toLowerCase(), `Found "todo translate" marker in ${lang} kiosk`).not.toContain('todo translate');
    };

    checkObj(enLocale.kiosk, 'en');
    checkObj(hiLocale.kiosk, 'hi');
    checkObj(mlLocale.kiosk, 'ml');
  });

  it('verifies Gemini timeouts and Vercel maxDuration: server 50s, client 55s, vercel 60s', () => {
    expect(SERVER_TIMEOUT_MS).toBe(50000);
    expect(CLIENT_TIMEOUT_MS).toBe(55000);
    expect(CLIENT_TIMEOUT_MS).toBeGreaterThan(SERVER_TIMEOUT_MS);
    expect(vercelConfig.functions['api/brief.ts'].maxDuration).toBe(60);
  });
});
