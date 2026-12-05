# Triagem — atendimento automatico do WhatsApp

Servico minimo que escuta o webhook da Evolution API e responde o
primeiro contato de cada pessoa, coletando os dados da triagem.

Sem dependencias: roda direto na imagem node:20-alpine.

## O que faz

Conversa de duas etapas, em qualquer horario:

1. Primeiro contato -> envia a saudacao com as tres perguntas da
   triagem. Isso acontece de dia ou de madrugada, igual.
2. A pessoa responde -> o servico espera 60 segundos de silencio
   (para ela terminar de escrever) e so entao fecha.
3. No fechamento, avisa que encaminhou para a advogada. Em horario
   util diz que ela retorna em seguida; fora dele, diz que retorna
   no proximo horario util.
4. Depois de triado, so grava. Nao responde mais.
5. Se a mesma pessoa voltar depois de 12 horas, a conversa reabre.

6. No fechamento, avisa a advogada no WhatsApp dela com o caso ja
   organizado: nome, empresa, o que houve, desde quando, carteira
   assinada, se ainda trabalha la, documentos e o que falta perguntar.

Tudo fica em /dados/estado.json, por numero, com etapa e historico.

## O resumo para a advogada

Se ANTHROPIC_API_KEY estiver definida, o resumo e montado por IA no
formato acima. Sem a chave, o servico manda a transcricao crua - o
aviso chega do mesmo jeito, so menos organizado.

O prompt proibe deduzir, completar lacuna, opinar se cabe acao e
estimar valor. Campo nao informado fica "nao informado". O campo
"ainda trabalha la" existe porque muda a tese: quem esta na empresa
costuma ser caso de rescisao indireta, quem ja saiu e cobranca.

## O que NAO faz, de proposito

Nao avalia caso, nao diz se cabe acao, nao estima valores. Isso e
consulta juridica e responde pela OAB da advogada. O servico coleta
e organiza; a analise e sempre humana.

## Variaveis

| Variavel | Padrao | Para que serve |
| EVO_URL | http://evolution-api:8080 | endereco da Evolution na rede docker |
| EVO_KEY | — | AUTHENTICATION_API_KEY da Evolution |
| EVO_INSTANCE | teste | nome da instancia |
| HORA_ABRE | 9 | inicio do horario util |
| HORA_FECHA | 18 | fim do horario util |
| ESPERA_SEG | 60 | silencio antes de fechar a triagem |
| NUM_ADVOGADA | — | numero que recebe o resumo de cada contato |
| ANTHROPIC_API_KEY | — | opcional; sem ela vai transcricao crua |
| IA_MODELO | claude-haiku-5-5 | modelo usado no resumo |
| PAINEL_USUARIO | amanda | usuario do painel |
| PAINEL_SENHA | — | sem ela o painel fica bloqueado |
| WEBHOOK_TOKEN | webhook | parte secreta da URL do webhook |
| TZ | — | usar America/Sao_Paulo |

## Painel

Na porta 3000, protegido por Basic Auth. Lista os contatos do mais
recente para o mais antigo, com o resumo, a conversa completa e, por
contato, tres campos que a advogada preenche: data da reuniao, etapa
e observacao.

Etapas: novo, aguardando, triado, agendado, cliente, descartado.

A agenda e local, gravada no proprio estado.json. Nao sincroniza com
Google Agenda nem Cal.com - por decisao, nao por limitacao.

`GET /api/dados` devolve tudo em JSON, atras da mesma senha.

## Webhook

Na Evolution, apontar o webhook da instancia para
`http://triagem:3000/webhook/SEU_TOKEN`, evento `MESSAGES_UPSERT`.

O token existe porque a porta 3000 fica publicada. Sem ele, qualquer
um poderia forjar evento e fazer o servico disparar mensagem.
