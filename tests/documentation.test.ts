import { describe, expect, it } from 'vitest';
import {
  filterDocSections,
  findArticleIdForModule,
  flattenDocArticles,
  getDocumentationSections
} from '../src/modules/documentation/content';
import type { DocTargetPageId } from '../src/modules/documentation/types';

describe('Built-in Interactive Documentation (v1.1.0)', () => {
  const enSections = getDocumentationSections('en');
  const ruSections = getDocumentationSections('ru');

  it('maintains 100% section ID, article ID, level, and targetPage parity between EN and RU', () => {
    expect(enSections.length).toBeGreaterThanOrEqual(11);
    expect(ruSections.length).toBe(enSections.length);

    const enIds = enSections.map((s) => s.id);
    const ruIds = ruSections.map((s) => s.id);
    expect(ruIds).toEqual(enIds);

    const enFlat = flattenDocArticles(enSections);
    const ruFlat = flattenDocArticles(ruSections);
    expect(ruFlat.length).toBe(enFlat.length);
    expect(enFlat.length).toBeGreaterThanOrEqual(18);

    // Every article ID must be unique and match 1:1 between EN and RU.
    const uniqueIds = new Set(enFlat.map((x) => x.article.id));
    expect(uniqueIds.size).toBe(enFlat.length);

    for (let i = 0; i < enFlat.length; i += 1) {
      const enArt = enFlat[i].article;
      const ruArt = ruFlat[i].article;
      expect(ruArt.id).toBe(enArt.id);
      expect(ruArt.level).toBe(enArt.level);
      expect(ruArt.targetPage).toBe(enArt.targetPage);
      expect(enArt.title.trim().length).toBeGreaterThan(3);
      expect(ruArt.title.trim().length).toBeGreaterThan(3);
      expect(enArt.blocks.length).toBeGreaterThan(0);
      expect(ruArt.blocks.length).toBeGreaterThan(0);
    }
  });

  it('maps every SiNETx module page to a dedicated documentation chapter for contextual ? help', () => {
    const modules: DocTargetPageId[] = [
      'dashboard',
      'packet-analyzer',
      'network-scanner',
      'connections',
      'wireless',
      'topology',
      'http-analyzer',
      'security-reports',
      'network-diagnostics',
      'settings'
    ];
    for (const pageId of modules) {
      const enId = findArticleIdForModule(enSections, pageId);
      const ruId = findArticleIdForModule(ruSections, pageId);
      expect(enId).not.toBe('gs-overview');
      expect(ruId).toBe(enId);
    }
  });

  it('filters articles accurately by keyword, protocol term, and localized RU query', () => {
    const enTls = filterDocSections(enSections, 'tls.handshake');
    expect(flattenDocArticles(enTls).some((x) => x.article.id === 'pkt-filters')).toBe(true);

    const ruArp = filterDocSections(ruSections, 'спуфинг');
    expect(flattenDocArticles(ruArp).some((x) => x.article.id === 'sec-anomalies')).toBe(true);

    const noMatch = filterDocSections(enSections, 'zzz-nonexistent-token-999');
    expect(noMatch).toHaveLength(0);
  });
});
