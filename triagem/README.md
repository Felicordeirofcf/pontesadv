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

Tudo fica em /dados/estado.json, por numero, com etapa e historico.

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
| TZ | — | usar America/Sao_Paulo |

## Webhook

Na Evolution, apontar o webhook da instancia para
`http://triagem:3000/webhook`, evento `MESSAGES_UPSERT`.
