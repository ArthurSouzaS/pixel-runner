#!/usr/bin/env python3
"""
Gera as fontes pixel de chinês simplificado e japonês do jogo, só com os caracteres usados.

A Press Start 2P não tem ideogramas nem kana. Usamos a Fusion Pixel Font de 8 px
(TakWolf, SIL OFL 1.1), que vem no pacote de desenvolvimento
`@vp-tw/cjk-web-fonts-fusion-pixel-font` dividida em vários pedaços. Este script junta os
pedaços que têm os caracteres das traduções e recorta só esses caracteres, gerando dois
arquivos pequenos (o jogo funciona offline e o service worker guarda tudo).

Uso (depois de mudar textos em chinês/japonês):
    pip install fonttools brotli
    python3 scripts/cjk-font.py
"""
import glob
import os
import re
import sys
import tempfile

from fontTools import subset
from fontTools.merge import Merger
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PKG = os.path.join(ROOT, 'node_modules/@vp-tw/cjk-web-fonts-fusion-pixel-font/dist/8px/monospaced')
OUT = os.path.join(ROOT, 'src/assets/fonts')
CHARS_FILE = os.path.join(OUT, 'cjk-chars.txt')
SOURCES = ['src/i18n/zh.ts', 'src/i18n/ja.ts', 'src/i18n/index.ts']


def is_cjk(ch: str) -> bool:
    o = ord(ch)
    return 0x2E80 <= o <= 0x9FFF or 0xF900 <= o <= 0xFAFF or 0xFF00 <= o <= 0xFFEF


def wanted_chars() -> str:
    text = ''.join(open(os.path.join(ROOT, f), encoding='utf-8').read() for f in SOURCES)
    return ''.join(sorted({c for c in text if is_cjk(c)}))


def build(lang_dir: str, out_name: str, family: str, chars: str) -> list:
    codes = {ord(c) for c in chars}
    pieces = []
    found = set()
    tmp = tempfile.mkdtemp()
    for path in sorted(glob.glob(os.path.join(PKG, lang_dir, '*.woff2'))):
        font = TTFont(path)
        have = codes & set(font.getBestCmap().keys())
        if not have:
            continue
        found |= have
        opts = subset.Options()
        opts.flavor = None
        opts.notdef_outline = True
        opts.name_IDs = ['*']
        opts.layout_features = []
        sub = subset.Subsetter(opts)
        sub.populate(unicodes=have)
        sub.subset(font)
        out = os.path.join(tmp, f'{len(pieces)}.ttf')
        font.save(out)
        pieces.append(out)
    merged = Merger().merge(pieces)
    for rec in merged['name'].names:
        if rec.nameID in (1, 4, 16):
            rec.string = family
        elif rec.nameID == 6:
            rec.string = family.replace(' ', '-')
    merged.flavor = 'woff2'
    merged.save(os.path.join(OUT, out_name))
    return sorted(chr(c) for c in codes - found)


def main() -> int:
    if not os.path.isdir(PKG):
        print('Falta o pacote @vp-tw/cjk-web-fonts-fusion-pixel-font (rode npm install).')
        return 1
    chars = wanted_chars()
    os.makedirs(OUT, exist_ok=True)
    miss_sc = build('zh_hans', 'pixel-runner-sc.woff2', 'Pixel Runner SC', chars)
    miss_ja = build('ja', 'pixel-runner-ja.woff2', 'Pixel Runner JA', chars)
    with open(CHARS_FILE, 'w', encoding='utf-8') as f:
        f.write(chars + '\n')
    print(f'{len(chars)} caracteres.')
    # Um caractere sem desenho numa fonte usa a outra (a ordem muda com o idioma).
    both = set(miss_sc) & set(miss_ja)
    if both:
        print('Sem desenho nas duas fontes:', ''.join(sorted(both)))
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
