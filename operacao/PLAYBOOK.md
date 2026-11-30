# Playbook operacional — tráfego pago

Regras que não mudam por impulso. Cada uma existe porque já custou dinheiro
ou porque evita um erro conhecido.

## Estrutura

- Uma campanha só, vários grupos de anúncios. Orçamento pequeno aprende
  melhor com os dados concentrados.
- **Um tema → um grupo → um anúncio → uma página.** Sem exceção.
- Correspondência de **frase**, nunca ampla.
- Segmentação: estado do Rio de Janeiro, opção "Presença".

## Gatilhos para subir o orçamento

Os três ao mesmo tempo, nunca só um:

1. Custo por lead abaixo do teto calculado em `economia.md`
2. Pelo menos 3 das últimas 10 conversas viraram reunião ou contrato
3. A Amanda tem capacidade de absorver mais casos no mês seguinte

Subida máxima: **+30% por vez, com 7 dias entre aumentos.**

Escada: R$ 40 → R$ 55 → R$ 75 → R$ 100.

## Gatilhos para cortar

- Custo por lead acima do teto por 10 dias seguidos
- Grupo com taxa de conversão abaixo de 8% e mais de 30 cliques acumulados
  → pausar o grupo, nunca a campanha
- Termo de busca com gasto e sem intenção → negativa no mesmo dia

## O que nunca fazer

- Correspondência ampla
- Performance Max
- Display ou remarketing
- Anunciar fora do estado do Rio
- Perseguir impressão em vez de intenção
- Mexer em várias coisas no mesmo dia
- Registrar dados de leads neste repositório

## Rotina de negativas

Ler os termos de busca toda segunda. Entra como negativa o termo que:

- Só quer informação ("o que é", "significa", "quanto tempo")
- Quer fazer sozinho ("calculadora", "como calcular", "planilha")
- Já tem advogado ("andamento", "quando sai a sentença", "recorrer")
- É estudo ou concurso ("artigo", "súmula", "stf", "tst", "oab")

Sempre com as duas grafias, com e sem acento: negativa ampla não casa
variantes aproximadas.

## O que a conta compra: intenção, não dúvida (30/11/2026)

Auditoria de termos de pesquisa, 23 a 29/11: 21 cliques pagos, R$ 89,88.

| Grupo de termos | Cliques | Custo | Conversões |
|---|---|---|---|
| `advogado trabalhista rio de janeiro` | 3 | R$ 42,19 | **2** |
| variações de `rescisão indireta` | 9 | R$ 25,37 | 0 |
| cálculo / décimo / "o que recebe" | 4 | R$ 8,80 | 0 |
| `pejotização` | 1 | R$ 2,33 | 0 |

As duas únicas conversões do período vieram do único termo em que a
pessoa procurava **um advogado**. Todo o resto era pergunta jurídica:
"o que é", "como é", "483 clt", "quanto tempo para receber".

A regra que sai daqui: **o anúncio deve comprar quem procura advogado,
não quem procura resposta.** Quem procura resposta lê a página, tira a
dúvida e vai embora — ou, pior, manda mensagem no WhatsApp sem ser
cliente, consumindo tempo da Amanda.

Sintoma típico no WhatsApp: a pessoa abre com texto próprio ("Boa
tarde") em vez da mensagem pré-preenchida do site. Isso quase sempre
quer dizer que ela **não** veio do anúncio.

Negativas adicionadas em 30/11 por causa disso: `483`,
`decimo terceiro`, `décimo terceiro`, `o que recebe`, `motivos`,
`salario minimo`, `salário mínimo`.

Decisão em aberto para quarta (03/12), depois de o CPC estabilizar:
reescrever o foco das palavras-chave na direção de busca por
profissional, e não por informação.

## Antes de qualquer deploy

```
python3 operacao/scripts/validar.py
```

## Conta e acessos

- Conta Google Ads: 967-084-5329 — Amanda Pontes Advocacia
- Login: felipecordeirofcf@gmail.com
- Verificação do anunciante: concluída em 27/11/2026, no nome de Felipe Cordeiro Ferreira
- Tag de conversão: AW-18571249053 / "Advocacia - Clique WhatsApp", contagem "Uma"
- GA4: G-SGTN6T6VTN
- Recarga automática: **desativada** — ligar em R$ 200 quando o saldo cair abaixo de R$ 80
