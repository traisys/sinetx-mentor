import { describe, expect, it } from 'vitest';
import { EN_TRANSLATIONS, RU_TRANSLATIONS, translate } from '../src/renderer/i18n';

function extractPlaceholders(text: string): string[] {
  return [...text.matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((m) => m[1]).sort();
}

describe('bilingual i18n dictionaries (EN / RU)', () => {
  const enKeys = Object.keys(EN_TRANSLATIONS).sort();
  const ruKeys = Object.keys(RU_TRANSLATIONS).sort();

  it('maintains 100% key parity between English and Russian', () => {
    expect(ruKeys).toEqual(enKeys);
  });

  it('has non-empty translations and matching interpolation placeholders in both languages', () => {
    for (const key of enKeys as Array<keyof typeof EN_TRANSLATIONS>) {
      const enVal = EN_TRANSLATIONS[key];
      const ruVal = RU_TRANSLATIONS[key];
      expect(enVal.trim().length).toBeGreaterThan(0);
      expect(ruVal.trim().length).toBeGreaterThan(0);
      expect(extractPlaceholders(ruVal)).toEqual(extractPlaceholders(enVal));
    }
  });

  it('interpolates parameters cleanly in both languages', () => {
    expect(translate('en', 'status.packets', { count: 42 })).toBe('Packets: 42');
    expect(translate('ru', 'status.packets', { count: 42 })).toBe('Пакеты: 42');
  });
});
