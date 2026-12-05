const http = require('http');
const fs = require('fs');

const API = process.env.EVO_URL || 'http://evolution-api:8080';
const KEY = process.env.EVO_KEY;
const INST = process.env.EVO_INSTANCE || 'teste';
const ABRE = parseInt(process.env.HORA_ABRE || '9', 10);
const FECHA = parseInt(process.env.HORA_FECHA || '18', 10);
const DB = '/dados/estado.json';
const JANELA = 12 * 60 * 60 * 1000;

const SAUDACAO = `Olá! Aqui é o escritório da Dra. Amanda Pontes, advogada trabalhista no Rio de Janeiro — OAB/RJ 241.725.

Para agilizar, me conta:

• O que aconteceu no seu trabalho
• Desde quando
• Se a carteira estava assinada

Se tiver carteira de trabalho, contrato ou holerites, pode enviar as fotos por aqui.`;

const AUSENCIA = `Olá! Recebemos sua mensagem no escritório da Dra. Amanda Pontes, advogada trabalhista — OAB/RJ 241.725.

O atendimento é de segunda a sexta, das ${ABRE}h às ${FECHA}h. Retornamos no próximo horário útil.

Para adiantar, já pode escrever o que aconteceu no seu trabalho, desde quando, e se a carteira estava assinada. Se tiver carteira de trabalho, contrato ou holerites, envie as fotos — assim a Dra. Amanda já analisa antes de responder.`;

function ler() {
  try { return JSON.parse(fs.readFileSync(DB, 'utf8')); } catch (e) { return {}; }
}
function gravar(d) {
  try { fs.writeFileSync(DB, JSON.stringify(d, null, 1)); } catch (e) { console.error('gravar', e.message); }
}
function horarioUtil(agora) {
  const dia = agora.getDay();
  const hora = agora.getHours();
  return dia >= 1 && dia <= 5 && hora >= ABRE && hora < FECHA;
}
async function enviar(numero, texto) {
  const r = await fetch(`${API}/message/sendText/${INST}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: KEY },
    body: JSON.stringify({ number: numero, text: texto })
  });
  if (!r.ok) console.error('envio falhou', r.status, await r.text());
  return r.ok;
}

const servidor = http.createServer((req, res) => {
  if (req.method !== 'POST') { res.writeHead(200); return res.end('triagem ok'); }
  let corpo = '';
  req.on('data', (c) => { corpo += c; if (corpo.length > 2e6) req.destroy(); });
  req.on('end', async () => {
    res.writeHead(200); res.end('ok');
    let evt;
    try { evt = JSON.parse(corpo); } catch (e) { return; }
    const d = evt.data || {};
    const chave = d.key || {};
    const jid = chave.remoteJid || '';
    if (evt.event !== 'messages.upsert') return;
    if (chave.fromMe) return;
    if (!jid.endsWith('@s.whatsapp.net')) return;

    const numero = jid.split('@')[0];
    const msg = d.message || {};
    const texto = msg.conversation || (msg.extendedTextMessage && msg.extendedTextMessage.text) || '[midia]';
    const agora = new Date();

    const estado = ler();
    const atual = estado[numero] || { mensagens: [], respondidoEm: 0 };
    atual.mensagens.push({ em: agora.toISOString(), texto });
    atual.ultimoContato = agora.toISOString();

    const precisaResponder = (agora.getTime() - (atual.respondidoEm || 0)) > JANELA;
    if (precisaResponder) {
      const corpoMsg = horarioUtil(agora) ? SAUDACAO : AUSENCIA;
      const ok = await enviar(numero, corpoMsg);
      if (ok) atual.respondidoEm = agora.getTime();
      console.log(`[${agora.toISOString()}] ${numero} respondido=${ok} util=${horarioUtil(agora)}`);
    } else {
      console.log(`[${agora.toISOString()}] ${numero} ja respondido na janela, so gravando`);
    }

    estado[numero] = atual;
    gravar(estado);
  });
});

servidor.listen(3000, () => console.log('triagem escutando na 3000'));
