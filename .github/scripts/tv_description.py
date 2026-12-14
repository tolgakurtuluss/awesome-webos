"""GitHub'ın hazır README HTML'ini Homebrew Channel (TV ekranı) için sadeleştirir.

HBC açıklamayı HTML olarak gösterir (markdown veya düz metin değil). GitHub'ın HTML'i
TV için fazla zengin: tablolar, rozet resimleri, renkli kod blokları, çok uzun metin.
Burada yalnızca başlık, paragraf, liste, kod ve vurgu kalır; resimler ve linkler atılır.
"""
import html
import re
from html.parser import HTMLParser

SKIP = {"script", "style", "svg", "picture", "iframe", "video", "audio", "button", "form", "noscript"}
VOID = {"img", "source", "input", "br", "hr", "meta", "link", "wbr"}
KEEP = {"p", "ul", "ol", "li", "strong", "em", "code", "pre", "blockquote", "h3", "h4"}
MAP = {"b": "strong", "i": "em", "h1": "h3", "h2": "h3", "h5": "h4", "h6": "h4"}
BLOCK = {"p", "li", "h3", "h4", "pre", "blockquote"}


class _Simplify(HTMLParser):
    def __init__(self, limit):
        super().__init__(convert_charrefs=True)
        self.out, self.stack, self.skip, self.n, self.limit, self.done, self.cell = [], [], 0, 0, limit, False, 0

    def _open(self, tag):
        self.out.append(f"<{tag}>")
        self.stack.append(tag)

    def handle_starttag(self, tag, attrs):
        if self.done:
            return
        if tag in SKIP:
            self.skip += 1
        if self.skip or tag in SKIP:
            return
        tag = MAP.get(tag, tag)
        if tag == "br":
            self.out.append("<br>")
        elif tag == "tr":
            self.cell = 0
            self._open("p")
        elif tag in ("td", "th"):
            if self.cell:
                self.out.append(" · ")
            self.cell += 1
        elif tag in KEEP:
            self._open(tag)

    def handle_endtag(self, tag):
        if tag in SKIP:
            self.skip = max(0, self.skip - 1)
            return
        if self.done or self.skip or tag in VOID:
            return
        tag = "p" if tag == "tr" else MAP.get(tag, tag)
        if tag not in self.stack:
            return
        while self.stack:
            top = self.stack.pop()
            self.out.append(f"</{top}>")
            if top == tag:
                break
        if tag in BLOCK and self.n > self.limit:
            self.done = True  # sınırı aşınca ilk blok sonunda dur

    def handle_data(self, data):
        if self.done or self.skip or not self.stack:
            return
        if "pre" not in self.stack:
            data = re.sub(r"\s+", " ", data)
        if not data.strip() and "pre" not in self.stack:
            self.out.append(" " if data else "")
            return
        self.out.append(html.escape(data, quote=False))
        self.n += len(data)


def simplify(raw, limit=4500):
    """(sade_html, kısaltıldı_mı) döndürür."""
    p = _Simplify(limit)
    p.feed(raw)
    p.close()
    while p.stack:
        p.out.append(f"</{p.stack.pop()}>")
    s = "".join(p.out)
    for _ in range(4):  # boş kalan bloklar (rozet satırları vb.)
        s = re.sub(r"<(p|li|ul|ol|h3|h4|strong|em|code|blockquote)>(\s|<br>)*</\1>", "", s)
    s = re.sub(r"(<br>\s*){2,}", "<br>", s)
    return s.strip(), p.done
