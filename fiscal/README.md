# Fiscal

Verificacoes que antes dependiam de alguem lembrar de olhar. Cada uma existe
porque a falta dela ja custou dinheiro ou incomodou cliente.

## Como rodar

**Site** — abrir https://apontesadvocacia.adv.br/ e executar `fiscal/site.js`
no console do navegador. Precisa rodar na origem do site; de fora nao alcanca.

**Servidor** — no droplet:

    curl -fsSL https://raw.githubusercontent.com/Felicordeirofcf/pontesadv/main/fiscal/servidor.sh -o /root/evolution/fiscal-servidor.sh
    bash /root/evolution/fiscal-servidor.sh

Sai `APROVADO` ou `REPROVADO` com a lista do que falhou. Codigo de saida
igual ao numero de falhas, entao da para usar em cron.

**Conta de anuncios** — ainda manual. Ver limitacoes abaixo.

## O que cada falha ja custou

| Verificacao | Episodio |
|---|---|
| URL de anuncio responde 200 | `/trabalhista/rio-de-janeiro` era 404 desde a criacao do grupo. R$ 117 e dias de indice de qualidade. |
| Texto pronto bate com marcador | Pagina nova com texto desconhecido faria o porteiro ignorar justamente os leads dela. |
| Pagina alcancavel por link | Duas paginas de anuncio eram orfas: so existiam para quem clicava. |
| Tag de conversao presente | A home ficou semanas sem tag e sem WhatsApp. |
| Interceptador antigo ausente | Script de deep link mandava quem estava no desktop para um aviso de app inexistente. |
| Webhook so em MESSAGES_UPSERT | Evento extra faria o robo reagir a coisa que nao e mensagem. |
| Painel exige senha | Sem senha, o painel fica aberto na internet. |
| API da IA respondendo | Duas semanas de aviso chegando sem resumo por um bloco de `thinking` vazio. |
| Backup do estado | O historico de leads vive num volume so. |

## O que o fiscal NAO pega

Ser honesto sobre isso importa mais do que a lista de cima.

- **Conta de anuncios.** Nenhuma verificacao automatica: destino de anuncio
  e de sitelink, permissoes de aplicacao automatica, estrategia de lance,
  CPA desejado, orcamento, palavras negativas. Hoje tudo isso e olhado na mao,
  no navegador. So a API do Google Ads resolve, e ela exige token de
  desenvolvedor aprovado.
- **Qualidade do que e escrito.** Se um texto for vago, mal escrito ou
  arriscado perante o Provimento 205/2021, o fiscal aprova. Ele confere
  estrutura, nao conteudo.
- **Se o lead virou cliente.** Nada aqui sabe o que aconteceu depois que a
  conversa chegou na advogada.
- **O que o WhatsApp esconde.** Mensagem que chega sob `@lid` nunca aparece
  para a triagem. O fiscal nao ve o que o sistema nao recebe.
- **Decisao errada com dado certo.** Se a leitura dos numeros estiver errada,
  o fiscal passa: ele verifica fatos, nao julgamento.
