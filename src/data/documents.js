// 游戏内可收集文件（可阅读文本）。
// 正文与排版块在 documents.json（《残响》文档表，可直接整表替换）。
// 这里只负责整理成图鉴条目、提供查询与「默认解锁」策略。

import data from './documents.json' with { type: 'json' };

/** 文件类别：key 与文档表里的 type 对应。 */
export const DOCUMENT_TYPES = {
  newspaper: { name: '报纸', en: 'NEWSPAPER' },
  notice: { name: '公文', en: 'NOTICE' },
  article: { name: '社刊', en: 'ARTICLE' },
  note: { name: '笔记残页', en: 'NOTE' },
  letter: { name: '信件', en: 'LETTER' },
};

/**
 * 接入验证期：文件默认全部解锁，方便在图鉴里直接看到全部条目与阅读效果。
 * 正式改为「拾取才解锁」时，把这里改成 false，并在拾取处调用 game.collectDocument(id)，
 * 即可让未拾取的文件在图鉴里显示为 ？？？。
 */
export const DOCUMENTS_UNLOCKED_BY_DEFAULT = true;

// 顶层下划线键是给作者看的注释，不进入游戏数据。
export const DOCUMENTS = Object.fromEntries(
  Object.entries(data).filter(([id]) => !id.startsWith('_')),
);

const NON_BODY_STYLES = new Set(['kicker', 'h1', 'h2', 'to', 'byline', 'sig', 'hand', 'poem', 'quote']);

/** 从正文里取一句摘要，给图鉴卡片用。 */
function excerptOf(doc) {
  for (const block of doc.content || []) {
    if (typeof block === 'string') {
      if (block.trim()) return clip(block);
      continue;
    }
    if (!block || !block.text || NON_BODY_STYLES.has(block.style)) continue;
    if (block.style === 'blank') continue;
    return clip(block.text);
  }
  return '';
}

function clip(text) {
  const clean = String(text).replace(/[■▬▓█]{2,}/g, '……').replace(/\s+/g, ' ').trim();
  const chars = Array.from(clean);
  return chars.length > 44 ? `${chars.slice(0, 44).join('')}…` : clean;
}

/** 图鉴「文件」页用的条目列表：保留原文全部字段，再补上卡片需要的 name / en / typeName / excerpt。 */
export const DOCUMENT_LIST = Object.values(DOCUMENTS).map((doc) => {
  const type = DOCUMENT_TYPES[doc.type] || {};
  return {
    ...doc,
    id: doc.id,
    name: doc.title || doc.id,
    en: type.en || '',
    typeName: type.name || '文件',
    excerpt: excerptOf(doc),
  };
});

export function isDocument(id) {
  return Boolean(id && Object.prototype.hasOwnProperty.call(DOCUMENTS, id));
}

export function getDocument(id) {
  return isDocument(id) ? DOCUMENT_LIST.find((doc) => doc.id === id) || null : null;
}

/** 新记录 / 旧记录缺「文件」栏时默认写入的 id 列表。 */
export function defaultDocumentIds() {
  return DOCUMENTS_UNLOCKED_BY_DEFAULT ? DOCUMENT_LIST.map((doc) => doc.id) : [];
}
