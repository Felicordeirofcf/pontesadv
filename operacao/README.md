# Operação de tráfego pago — Amanda Pontes Advocacia

Ferramenta interna. **Esta pasta nunca vai para o ar**: está listada no
`.vercelignore`, então o Vercel não publica nada daqui.

## Por que os leads não ficam aqui

O repositório é público e o site é estático. Nome, telefone e o problema
jurídico de uma pessoa não podem viver num repositório público — são dados
de terceiros que procuraram uma advogada. O `leads.exemplo.csv` é só o
modelo da planilha; **a planilha real fica fora daqui** (Google Sheets
privado, ou o painel de leads).

O que fica aqui são números agregados da campanha, que não identificam
ninguém.

## Rotina

| Quando | O que fazer |
| --- | --- |
| Todo dia, 2 min | Anotar a linha do dia em `metricas.csv` |
| Toda segunda | `python3 scripts/relatorio.py` e ler os alertas |
| Antes de cada deploy | `python3 scripts/validar.py` |
| Ao abrir um tema novo | Copiar `temas/_modelo.md`, preencher, criar grupo e página |

## Arquivos

- `PLAYBOOK.md` — as regras operacionais: gatilhos de escala, o que não fazer
- `metricas.csv` — um registro por dia da campanha
- `economia.md` — a conta do teto por lead, para preencher
- `leads.exemplo.csv` — modelo da planilha de leads (sem dados reais)
- `temas/` — um arquivo por tema, com palavras-chave prontas e o briefing da página
- `scripts/relatorio.py` — resumo semanal, custo por lead e alertas de gatilho
- `scripts/validar.py` — valida HTML e JavaScript de todas as páginas antes do deploy
