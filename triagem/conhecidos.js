// Monta a lista de numeros que a Amanda ja conhecia antes do robo.
// Uniao dos contatos da agenda com as conversas existentes na Evolution.
// Roda uma vez: node /app/conhecidos.js
const fs = require('fs');

const API = process.env.EVO_URL || 'http://evolution-api:8080';
const KEY = process.env.EVO_KEY;
const INST = process.env.EVO_INSTANCE || 'teste';
const SAIDA = '/dados/conhecidos.json';

async function buscar(rota) {
  const r = await fetch(`${API}/chat/${rota}/${INST}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: KEY },
    body: '{}'
  });
  if (!r.ok) { console.error(rota, 'falhou', r.status, (await r.text()).slice(0, 200)); return []; }
  const j = await r.json();
  return Array.isArray(j) ? j : (j.records || j.data || []);
}

function numeroDe(item) {
  const jid = String(item && (item.remoteJid || item.id) || '');
  if (jid.indexOf('@s.whatsapp.net') === -1) return null;
  const n = jid.split('@')[0];
  return /^\d{10,15}$/.test(n) ? n : null;
}

(async () => {
  const conjunto = new Set();
  for (const rota of ['findContacts', 'findChats']) {
    const itens = await buscar(rota);
    let add = 0;
    for (const it of itens) { const n = numeroDe(it); if (n && !conjunto.has(n)) { conjunto.add(n); add++; } }
    console.log(`${rota}: ${itens.length} registros, ${add} numeros novos`);
  }

  // O numero da propria advogada nunca deve virar lead.
  if (process.env.NUM_ADVOGADA) conjunto.add(String(process.env.NUM_ADVOGADA));

  if (conjunto.size < 50) {
    console.error(`ABORTADO: so ${conjunto.size} numeros. Lista pequena demais para confiar - o arquivo nao foi gravado.`);
    process.exit(1);
  }

  fs.writeFileSync(SAIDA, JSON.stringify([...conjunto], null, 0));
  console.log(`gravados ${conjunto.size} numeros conhecidos em ${SAIDA}`);
})();
