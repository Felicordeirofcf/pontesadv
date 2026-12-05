# Triagem — atendimento automatico do WhatsApp

Servico minimo que escuta o webhook da Evolution API e responde o
primeiro contato de cada pessoa, coletando os dados da triagem.

Sem dependencias: roda direto na imagem node:20-alpine.

## O que faz

1. Recebe o evento `messages.upsert` da Evolution
2. Ignora mensagens proprias, grupos e eventos de outro tipo
3. Se o contato nao foi respondido nas ultimas 12 horas, envia a
   saudacao (em horario util) ou a mensagem de ausencia (fora dele)
4. Grava todas as mensagens recebidas em /dados/estado.json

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
| TZ | — | usar America/Sao_Paulo |

## Webhook

Na Evolution, apontar o webhook da instancia para
`http://triagem:3000/webhook`, evento `MESSAGES_UPSERT`.
