#!/usr/bin/env python3
"""Resumo da campanha a partir de operacao/metricas.csv.

Uso:  python3 operacao/scripts/relatorio.py [--teto 60]

Le o CSV, imprime o acumulado, os ultimos 7 dias e os alertas de gatilho
definidos no PLAYBOOK.md. Nao acessa a internet nem o Google Ads.
"""
import argparse
import csv
import os
import sys
from datetime import date, datetime, timedelta

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSV = os.path.join(BASE, "metricas.csv")


def carregar():
    if not os.path.exists(CSV):
        sys.exit(f"nao encontrei {CSV}")
    linhas = []
    with open(CSV, newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if not r.get("data"):
                continue
            try:
                r["_d"] = datetime.strptime(r["data"].strip(), "%Y-%m-%d").date()
            except ValueError:
                sys.exit(f"data invalida: {r['data']!r} (use AAAA-MM-DD)")
            for k in ("impressoes", "cliques", "conversoes", "mensagens_reais"):
                r[k] = int(float(r.get(k) or 0))
            for k in ("custo_brl", "orcamento_dia_brl"):
                r[k] = float(r.get(k) or 0)
            linhas.append(r)
    return sorted(linhas, key=lambda r: r["_d"])


def soma(ls):
    t = {k: 0 for k in ("impressoes", "cliques", "conversoes", "mensagens_reais")}
    t["custo_brl"] = 0.0
    for r in ls:
        for k in t:
            t[k] += r[k]
    return t


def brl(v):
    return f"R$ {v:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


def bloco(titulo, ls):
    t = soma(ls)
    print(f"\n{titulo} ({len(ls)} dia(s))")
    print("-" * 52)
    if not ls:
        print("  sem dados")
        return t
    ctr = t["cliques"] / t["impressoes"] * 100 if t["impressoes"] else 0
    txc = t["conversoes"] / t["cliques"] * 100 if t["cliques"] else 0
    cpc = t["custo_brl"] / t["cliques"] if t["cliques"] else 0
    cpa = t["custo_brl"] / t["conversoes"] if t["conversoes"] else 0
    print(f"  Impressoes        {t['impressoes']:>10}")
    print(f"  Cliques           {t['cliques']:>10}   CTR {ctr:.2f}%")
    print(f"  Custo             {brl(t['custo_brl']):>10}   CPC {brl(cpc)}")
    print(f"  Conversoes        {t['conversoes']:>10}   taxa {txc:.2f}%")
    print(f"  Custo/conversao   {brl(cpa):>10}")
    if t["mensagens_reais"]:
        conv_msg = t["mensagens_reais"] / t["conversoes"] * 100 if t["conversoes"] else 0
        cpl = t["custo_brl"] / t["mensagens_reais"]
        print(f"  Mensagens reais   {t['mensagens_reais']:>10}   {conv_msg:.0f}% dos toques")
        print(f"  Custo/mensagem    {brl(cpl):>10}")
    else:
        print("  Mensagens reais            0   <-- preencher a coluna no CSV")
    return t


def alertas(ls, teto):
    print("\nAlertas")
    print("-" * 52)
    achou = False
    if not ls:
        print("  sem dados")
        return

    ult = [r for r in ls if r["_d"] >= date.today() - timedelta(days=10)]
    t10 = soma(ult)
    if t10["conversoes"]:
        cpa10 = t10["custo_brl"] / t10["conversoes"]
        if teto and cpa10 > teto:
            print(f"  CORTAR: custo/conversao {brl(cpa10)} acima do teto {brl(teto)} nos ultimos 10 dias")
            achou = True

    t7 = soma([r for r in ls if r["_d"] >= date.today() - timedelta(days=7)])
    if t7["conversoes"] and t7["mensagens_reais"] == 0:
        print(f"  FUNIL: {t7['conversoes']} toque(s) no WhatsApp e nenhuma mensagem registrada em 7 dias")
        achou = True
    elif t7["conversoes"]:
        taxa = t7["mensagens_reais"] / t7["conversoes"] * 100
        if taxa < 40:
            print(f"  FUNIL: so {taxa:.0f}% dos toques viraram mensagem (esperado 50% a 80%)")
            achou = True

    ultimo = ls[-1]
    if ultimo["orcamento_dia_brl"] and ultimo["custo_brl"] >= ultimo["orcamento_dia_brl"] * 0.95:
        print("  ORCAMENTO: o ultimo dia consumiu o orcamento inteiro — ha demanda nao comprada")
        achou = True

    atraso = (date.today() - ls[-1]["_d"]).days
    if atraso > 1:
        print(f"  REGISTRO: o CSV esta {atraso} dias atrasado")
        achou = True

    if not achou:
        print("  nenhum")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--teto", type=float, default=0,
                   help="teto de custo por lead em reais (ver operacao/economia.md)")
    a = p.parse_args()

    ls = carregar()
    print("=" * 52)
    print("  Campanha Advocacia - Trabalhista RJ")
    print("=" * 52)
    bloco("Acumulado", ls)
    bloco("Ultimos 7 dias", [r for r in ls if r["_d"] >= date.today() - timedelta(days=7)])
    alertas(ls, a.teto)
    if not a.teto:
        print("\n  (rode com --teto <valor> depois de preencher operacao/economia.md)")
    print()


if __name__ == "__main__":
    main()
