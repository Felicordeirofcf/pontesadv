#!/usr/bin/env bash
# Fiscal do servidor de atendimento. Roda no droplet:
#   bash /root/evolution/fiscal-servidor.sh
#
# Verifica, nesta ordem, e termina com veredito:
#   1. os quatro conteineres de pe
#   2. sessao do WhatsApp conectada
#   3. webhook ligado, apontando para a triagem, so em MESSAGES_UPSERT
#   4. painel exigindo senha e aceitando a senha certa
#   5. chave da IA presente no processo e a API respondendo
#   6. todo texto pronto do site reconhecido pela triagem
#   7. memoria e disco com folga
#   8. estado.json legivel e com backup do dia
set -uo pipefail
cd /root/evolution || { echo "[X] /root/evolution nao existe"; exit 1; }

FALHAS=0
ok()  { echo "[ok] $1"; }
bad() { echo "[X]  $1"; FALHAS=$((FALHAS+1)); }

KEY=$(grep -E '^AUTHENTICATION_API_KEY=' .env | cut -d= -f2-)
SENHA=$(grep -E '^PAINEL_SENHA=' .env | cut -d= -f2-)
USUARIO=$(grep -E '^PAINEL_USUARIO=' .env | cut -d= -f2-); USUARIO=${USUARIO:-amanda}

echo "== 1. conteineres =="
for s in evolution-api postgres redis triagem; do
  st=$(docker compose ps --format '{{.Service}} {{.Status}}' | awk -v s="$s" '$1==s {$1=""; print}')
  case "$st" in *Up*) ok "$s:$st";; *) bad "$s nao esta de pe ($st)";; esac
done

echo "== 2. sessao do WhatsApp =="
estado=$(curl -s -m 10 -H "apikey: $KEY" http://localhost:8080/instance/connectionState/teste)
case "$estado" in *'"open"'*) ok "instancia teste conectada";; *) bad "instancia teste: $estado";; esac

echo "== 3. webhook =="
wh=$(curl -s -m 10 -H "apikey: $KEY" http://localhost:8080/webhook/find/teste)
case "$wh" in *'"enabled":true'*) ok "webhook ligado";; *) bad "webhook desligado ou ausente";; esac
case "$wh" in *'triagem:3000/webhook/'*) ok "webhook aponta para a triagem";; *) bad "webhook com URL inesperada";; esac
case "$wh" in *'MESSAGES_UPSERT'*) ok "evento MESSAGES_UPSERT ativo";; *) bad "MESSAGES_UPSERT nao esta ativo";; esac
extras=$(printf '%s' "$wh" | tr ',' '\n' | grep -cE '"(CHATS_|CONTACTS_|GROUPS_|MESSAGES_(DELETE|SET|UPDATE)|PRESENCE|SEND_MESSAGE)' || true)
[ "$extras" -eq 0 ] && ok "nenhum evento extra ligado" || bad "$extras evento(s) extra(s) ligado(s) no webhook"

echo "== 4. painel =="
semsenha=$(curl -s -m 10 -o /dev/null -w '%{http_code}' http://localhost:3000/)
comsenha=$(curl -s -m 10 -o /dev/null -w '%{http_code}' -u "$USUARIO:$SENHA" http://localhost:3000/)
[ "$semsenha" = "401" ] && ok "sem senha responde 401" || bad "sem senha responde $semsenha (deveria ser 401)"
[ "$comsenha" = "200" ] && ok "com senha responde 200" || bad "com senha responde $comsenha (deveria ser 200)"

echo "== 5. IA =="
tem=$(docker exec evolution_triagem sh -c 'tr "\0" "\n" < /proc/1/environ | grep -c "^ANTHROPIC_API_KEY=."' 2>/dev/null || echo 0)
[ "$tem" = "1" ] && ok "chave da IA presente no processo" || bad "chave da IA ausente no processo"
st=$(docker exec evolution_triagem node -e "fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':process.env.ANTHROPIC_API_KEY,'anthropic-version':'2023-06-01'},body:JSON.stringify({model:process.env.IA_MODELO,max_tokens:16,messages:[{role:'user',content:'ok'}]})}).then(r=>console.log(r.status)).catch(e=>console.log('falha'))" 2>/dev/null)
[ "$st" = "200" ] && ok "API da IA respondeu 200" || bad "API da IA respondeu: $st"

echo "== 6. textos do site x marcadores da triagem =="
if docker compose exec -T triagem node /app/fiscal-marcadores.js; then
  ok "nenhuma divergencia entre site e triagem"
else
  bad "divergencia entre os textos do site e os marcadores da triagem"
fi

echo "== 7. maquina =="
livre=$(free -m | awk '/^Mem:/ {print $7}')
[ "$livre" -gt 150 ] && ok "memoria disponivel: ${livre}MB" || bad "memoria disponivel baixa: ${livre}MB"
uso=$(df / --output=pcent | tail -1 | tr -dc '0-9')
[ "$uso" -lt 85 ] && ok "disco em ${uso}%" || bad "disco em ${uso}%"

echo "== 8. estado e backup =="
if docker exec evolution_triagem node -e "const d=JSON.parse(require('fs').readFileSync('/dados/estado.json','utf8'));console.log('contatos no estado: '+Object.keys(d).length)" 2>/dev/null; then
  ok "estado.json legivel"
else
  bad "estado.json ilegivel ou ausente"
fi
hoje=$(date +%F)
if [ -f "/root/backup-triagem/estado-$hoje.json" ]; then
  ok "backup de hoje existe"
else
  bad "sem backup de hoje em /root/backup-triagem/estado-$hoje.json"
fi

echo
if [ "$FALHAS" -eq 0 ]; then
  echo "VEREDITO: APROVADO, nada a corrigir"
else
  echo "VEREDITO: REPROVADO, $FALHAS verificacao(oes) falhou(aram)"
fi
exit "$FALHAS"
