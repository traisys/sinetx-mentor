import type { AppLanguage } from '../../../shared/types';
import type { DocArticle, DocSection, DocTargetPageId } from '../types';
import { EN_DOC_SECTIONS } from './en';
import { RU_DOC_SECTIONS } from './ru';

export function getDocumentationSections(language: AppLanguage): DocSection[] {
  return language === 'ru' ? RU_DOC_SECTIONS : EN_DOC_SECTIONS;
}

export function flattenDocArticles(
  sections: DocSection[]
): Array<{ section: DocSection; article: DocArticle }> {
  const flat: Array<{ section: DocSection; article: DocArticle }> = [];
  for (const section of sections) {
    for (const article of section.articles) {
      flat.push({ section, article });
    }
  }
  return flat;
}

export function findArticleIdForModule(
  sections: DocSection[],
  pageId: DocTargetPageId
): string {
  const matchedSection = sections.find((s) => s.modulePageId === pageId);
  if (matchedSection && matchedSection.articles.length > 0) {
    return matchedSection.articles[0].id;
  }
  return sections[0]?.articles[0]?.id ?? 'gs-overview';
}

export function filterDocSections(sections: DocSection[], query: string): DocSection[] {
  const q = query.trim().toLowerCase();
  if (!q) return sections;

  const filtered: DocSection[] = [];
  for (const section of sections) {
    const sectionMatches = section.title.toLowerCase().includes(q);
    const matchingArticles = section.articles.filter((article) => {
      if (sectionMatches) return true;
      if (article.title.toLowerCase().includes(q)) return true;
      if (article.summary.toLowerCase().includes(q)) return true;
      if (article.keywords.some((kw) => kw.toLowerCase().includes(q))) return true;
      return article.blocks.some((b) => {
        if (b.kind === 'paragraph' || b.kind === 'heading') return b.text.toLowerCase().includes(q);
        if (b.kind === 'code') return b.code.toLowerCase().includes(q) || (b.label ?? '').toLowerCase().includes(q);
        if (b.kind === 'callout') return b.title.toLowerCase().includes(q) || b.text.toLowerCase().includes(q);
        if (b.kind === 'steps') return b.items.some((s) => s.toLowerCase().includes(q));
        if (b.kind === 'bullets') {
          return b.items.some(
            (i) => (i.term ?? '').toLowerCase().includes(q) || i.text.toLowerCase().includes(q)
          );
        }
        if (b.kind === 'table') {
          return b.rows.some((r) => r.some((cell) => cell.toLowerCase().includes(q)));
        }
        return false;
      });
    });

    if (matchingArticles.length > 0) {
      filtered.push({ ...section, articles: matchingArticles });
    }
  }
  return filtered;
}
