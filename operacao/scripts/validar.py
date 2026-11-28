#!/usr/bin/env python3
"""Valida as paginas do site antes do deploy.

Uso:  python3 operacao/scripts/validar.py

Confere, em cada index.html publicado:
  - a pilha de tags HTML fecha corretamente
  - o JavaScript inline tem sintaxe valida (se o node estiver instalado)
  - existe pelo menos um link wa.me e todos apontam para o mesmo numero
  - a tag de conversao do Google Ads esta presente
  - a inscricao na OAB aparece (exigencia do Provimento 205/2021)
Sai com codigo 1 se algo falhar.
"""
import os
import re
import shutil
import subprocess
import sys
import tempfile
from html.parser import HTMLParser

BASE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input",
        "link", "meta", "source", "track", "wbr"}
CONVERSAO = "AW-18571249053"
OAB = "241.725"
# Paginas que nao recebem anuncio: nao precisam de WhatsApp nem tag de conversao.
HUBS = {"index.html"}


class Pilha(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.pilha = []
        self.erros = []

    def handle_starttag(self, tag, attrs):
        if tag not in VOID:
            self.pilha.append((tag, self.getpos()))

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        if not self.pilha:
            self.erros.append(f"</{tag}> sem abertura, linha {self.getpos()[0]}")
            return
        aberta, pos = self.pilha[-1]
        if aberta != tag:
            self.erros.append(f"esperava </{aberta}> (linha {pos[0]}) e veio </{tag}> na linha {self.getpos()[0]}")
            return
        self.pilha.pop()


def paginas():
    achadas = []
    for raiz, dirs, arqs in os.walk(BASE):
        dirs[:] = [d for d in dirs if d not in {".git", "node_modules", "operacao", ".vercel"}]
        if "index.html" in arqs:
            achadas.append(os.path.join(raiz, "index.html"))
    return sorted(achadas)


def checar_js(html, rotulo):
    if not shutil.which("node"):
        return []
    trechos = re.findall(r"<script(?![^>]*\ssrc=)[^>]*>(.*?)</script>", html, re.S)
    if not trechos:
        return []
    with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as f:
        f.write("\n;\n".join(trechos))
        caminho = f.name
    try:
        r = subprocess.run(["node", "-e", f"new Function(require('fs').readFileSync({caminho!r},'utf8'))"],
                           capture_output=True, text=True)
        if r.returncode != 0:
            primeira = (r.stderr.strip().splitlines() or ["erro"])[0]
            return [f"JavaScript invalido: {primeira}"]
    finally:
        os.unlink(caminho)
    return []


def main():
    arquivos = paginas()
    if not arquivos:
        sys.exit("nenhum index.html encontrado")

    falhou = False
    for caminho in arquivos:
        rel = os.path.relpath(caminho, BASE)
        html = open(caminho, encoding="utf-8").read()
        problemas = []

        p = Pilha()
        p.feed(html)
        problemas += p.erros
        if p.pilha:
            problemas.append("tags abertas e nao fechadas: " + ", ".join(t for t, _ in p.pilha[:5]))

        problemas += checar_js(html, rel)

        numeros = set(re.findall(r"wa\.me/(\d+)", html))
        if len(numeros) > 1:
            problemas.append("numeros de WhatsApp diferentes na mesma pagina: " + ", ".join(sorted(numeros)))

        if rel not in HUBS:
            if not numeros:
                problemas.append("nenhum link wa.me")
            if CONVERSAO not in html:
                problemas.append(f"tag de conversao {CONVERSAO} ausente")
        if OAB not in html:
            problemas.append(f"inscricao na OAB ({OAB}) ausente")

        if problemas:
            falhou = True
            print(f"FALHA  {rel}")
            for x in problemas:
                print(f"       - {x}")
        else:
            print(f"ok     {rel}")

    print()
    if falhou:
        print("Nao publique: corrija os itens acima.")
        sys.exit(1)
    print(f"{len(arquivos)} pagina(s) validadas. Pode publicar.")


if __name__ == "__main__":
    main()
