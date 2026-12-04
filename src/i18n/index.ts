/**
 * Traduções do jogo. `t('chave', { nome: 'valor' })` devolve o texto no idioma atual,
 * trocando `{nome}` pelos parâmetros. Se faltar no idioma atual, usa o inglês e, por
 * último, o português (os textos de dados em português ficam nos próprios dados).
 */
import { usingTouch } from '../input/touchState';
import { en } from './en';
import { es } from './es';
import { ja } from './ja';
import { pt } from './pt';
import { ru } from './ru';
import { zh } from './zh';

export type Lang = 'pt' | 'en' | 'es' | 'zh' | 'ja' | 'ru';
export type Dictionary = Record<string, string>;

const DICTS: Record<Lang, Dictionary> = { pt, en, es, zh, ja, ru };
/** Idiomas na ordem em que aparecem nas opções. */
export const LANGS: readonly Lang[] = ['pt', 'en', 'es', 'zh', 'ja', 'ru'];

/** Nome de cada idioma escrito nele mesmo (aparece no seletor). */
export const LANG_NAMES: Readonly<Record<Lang, string>> = {
  pt: 'Português',
  en: 'English',
  es: 'Español',
  zh: '简体中文',
  ja: '日本語',
  ru: 'Русский',
};

/** Próximo (ou anterior) idioma da lista, dando a volta. */
export function nextLang(lang: Lang, dir: 1 | -1 = 1): Lang {
  const i = LANGS.indexOf(lang);
  return LANGS[(i + dir + LANGS.length) % LANGS.length];
}

/** Idioma do navegador, se o jogo tiver; senão inglês. */
export function browserLang(tag: string | undefined): Lang {
  const code = (tag ?? '').toLowerCase();
  if (code.startsWith('zh')) return 'zh';
  const base = code.slice(0, 2);
  return isLang(base) ? base : 'en';
}

let current: Lang = 'pt';

export function setLang(lang: Lang): void {
  current = lang;
}

export function getLang(): Lang {
  return current;
}

export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && (LANGS as readonly string[]).includes(value);
}

export function hasKey(key: string, lang: Lang = current): boolean {
  return key in DICTS[lang];
}

export function t(key: string, params?: Record<string, string | number>): string {
  const text = DICTS[current][key] ?? DICTS.en[key] ?? DICTS.pt[key] ?? key;
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}

/**
 * Texto que fala de controles: no modo de toque usa a variante `<chave>.touch`, se existir
 * (ex.: "Esc: voltar" vira "Toque para voltar" no celular).
 */
export function tk(key: string, params?: Record<string, string | number>): string {
  return usingTouch() && `${key}.touch` in DICTS[current] ? t(`${key}.touch`, params) : t(key, params);
}

/** Traduz se a chave existir; senão devolve o texto original (útil para dados antigos). */
export function tOr(key: string, fallback: string): string {
  // Português usa o texto dos dados; os outros idiomas caem no inglês se faltar.
  if (hasKey(key)) return t(key);
  if (current !== 'pt' && hasKey(key, 'en')) return DICTS.en[key];
  return hasKey(key, 'pt') ? t(key) : fallback;
}

export function dictionaries(): Readonly<Record<Lang, Dictionary>> {
  return DICTS;
}
