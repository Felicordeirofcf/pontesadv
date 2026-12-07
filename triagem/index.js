const http = require('http');
const fs = require('fs');
const { pagina } = require('./painel');

const API = process.env.EVO_URL || 'http://evolution-api:8080';
const KEY = process.env.EVO_KEY;
const INST = process.env.EVO_INSTANCE || 'teste';
const ABRE = parseInt(process.env.HORA_ABRE || '9', 10);
const FECHA = parseInt(process.env.HORA_FECHA || '18', 10);
const ESPERA = parseInt(process.env.ESPERA_SEG || '60', 10) * 1000;
const DB = '/dados/estado.json';
const REABRE = 12 * 60 * 60 * 1000;
const IA_KEY = process.env.ANTHROPIC_API_KEY || '';
const IA_MODELO = process.env.IA_MODELO || 'claude-haiku-5-5';
const ADVOGADA = process.env.NUM_ADVOGADA || '';
const PAINEL_USUARIO = process.env.PAINEL_USUARIO || 'amanda';
const PAINEL_SENHA = process.env.PAINEL_SENHA || '';
const WEBHOOK_TOKEN = process.env.WEBHOOK_TOKEN || 'webhook';

const SAUDACAO = `Olá! Aqui é o escritório da Dra. Amanda Pontes, advogada trabalhista no Rio de Janeiro — OAB/RJ 241.725.

Para agilizar seu atendimento, me conta:

• O que aconteceu no seu trabalho
• Desde quando
• Se a carteira estava assinada

Se tiver carteira de trabalho, contrato ou holerites, pode enviar as fotos por aqui.`;

const FECHA_UTIL = `Recebido, obrigado. Já encaminhei suas informações para a Dra. Amanda — ela analisa e retorna em seguida por aqui.`;

const FECHA_FORA = `Recebido, obrigado. Já encaminhei suas informações para a Dra. Amanda.

Como estamos fora do horário de atendimento, ela analisa e retorna no próximo horário útil — de segunda a sexta, das ${ABRE}h às ${FECHA}h.

Se lembrar de algum detalhe ou documento, pode enviar por aqui enquanto isso.`;

// --- Porteiro: so atende quem chegou pelo anuncio -------------------------
// Todo link de WhatsApp do site leva um texto pronto no ?text=. Esse texto e
// a assinatura do lead. Quem escreve sem ela e conversa particular e nao
// recebe resposta automatica nenhuma - fica so registrado como "ignorado".
function normalizar(t) {
  return (t || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const MARCADORES = [
  'preciso de ajuda com um problema no meu trabalho',
  'trabalhei sem carteira assinada e preciso de ajuda',
  'acho que meu caso pode ser de rescisao indireta',
  'quero entrar com uma acao trabalhista',
  'tive um problema com uma empresa e preciso de ajuda',
  'minha situacao e:',
].concat(
  (process.env.MARCADORES_EXTRA || '')
    .split('|')
    .map(normalizar)
    .filter(Boolean)
);

const CONHECIDOS_ARQ = '/dados/conhecidos.json';
let CONHECIDOS = new Set();
function carregarConhecidos() {
  try {
    CONHECIDOS = new Set(JSON.parse(fs.readFileSync(CONHECIDOS_ARQ, 'utf8')).map(String));
  } catch (e) {
    CONHECIDOS = new Set();
  }
  return CONHECIDOS.size;
}
carregarConhecidos();

function veioDoAnuncio(texto) {
  const t = normalizar(texto);
  return MARCADORES.some((m) => t.includes(m));
}

const temporizadores = {};

function ler() {
  try { return JSON.parse(fs.readFileSync(DB, 'utf8')); } catch (e) { return {}; }
}
function gravar(d) {
  try { fs.writeFileSync(DB, JSON.stringify(d, null, 1)); } catch (e) { console.error('gravar', e.message); }
}
function horarioUtil(agora) {
  const dia = agora.getDay();
  return dia >= 1 && dia <= 5 && agora.getHours() >= ABRE && agora.getHours() < FECHA;
}
async function enviar(numero, texto) {
  try {
    const r = await fetch(`${API}/message/sendText/${INST}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: KEY },
      body: JSON.stringify({ number: numero, text: texto })
    });
    if (!r.ok) console.error('envio falhou', r.status, await r.text());
    return r.ok;
  } catch (e) { console.error('envio erro', e.message); return false; }
}

const INSTRUCAO = `Voce organiza o primeiro contato de um escritorio de advocacia trabalhista para a advogada ler em 20 segundos no celular.

Extraia APENAS o que a pessoa disse. Nunca deduza, nunca complete lacuna, nunca opine se cabe acao, nunca estime valor. Se um campo nao foi informado, escreva "nao informado".

Responda exatamente neste formato, sem nada antes ou depois:

*Nome:* 
*Empresa:* 
*O que houve:* (uma ou duas linhas)
*Desde quando:* 
*Carteira assinada:* sim / nao / nao informado
*Ainda trabalha la:* sim / nao / nao informado
*Documentos enviados:* 
*Falta perguntar:* (ate tres itens)`;

async function resumir(mensagens) {
  const conversa = mensagens.map((m) => `- ${m.texto}`).join('\n');
  if (!IA_KEY) return null;
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': IA_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: IA_MODELO,
        max_tokens: 600,
        system: INSTRUCAO,
        messages: [{ role: 'user', content: `Mensagens recebidas:\n${conversa}` }]
      })
    });
    if (!r.ok) { console.error('ia falhou', r.status, await r.text()); return null; }
    const j = await r.json();
    // A resposta pode vir com um bloco de "thinking" antes do texto.
    // Pegar content[0] cego devolvia vazio e o aviso saia sem resumo.
    const bloco = (j.content || []).find((c) => c && c.type === 'text');
    const texto = bloco && bloco.text && bloco.text.trim();
    if (!texto) { console.error('ia sem texto', JSON.stringify((j.content || []).map((c) => c && c.type))); return null; }
    return texto;
  } catch (e) { console.error('ia erro', e.message); return null; }
}

const PORTA_INSTRUCAO = `Voce decide se uma mensagem recebida no WhatsApp de um escritorio de advocacia trabalhista e de alguem procurando advogado.

Responda com UMA palavra, nada mais:

LEAD - a pessoa descreve um problema de trabalho ou de consumo, fala de demissao, salario, verbas, carteira, horas extras, empresa, processo, direitos ou valores a receber, ou pede ajuda juridica
PESSOAL - conversa particular, recado entre conhecidos, assunto que nao e juridico, mensagem automatica de empresa
INDEFINIDO - so cumprimento, so emoji, so midia, ou curto demais para decidir

Na duvida entre LEAD e PESSOAL, responda INDEFINIDO.`;

// Decide a porta quando o numero nao e conhecido e a mensagem nao traz o
// texto do anuncio. A lista de conhecidos cobre so um terco da agenda
// (o resto do WhatsApp esconde atras de @lid), entao quem decide e o
// conteudo, nao o cadastro.
async function classificarPorta(mensagens) {
  if (!IA_KEY) return 'INDEFINIDO';
  const conversa = mensagens.map((m) => `- ${m.texto}`).join('\n');
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': IA_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: IA_MODELO,
        max_tokens: 300,
        system: PORTA_INSTRUCAO,
        messages: [{ role: 'user', content: `Mensagens recebidas:\n${conversa}` }]
      })
    });
    if (!r.ok) { console.error('porta ia falhou', r.status); return 'INDEFINIDO'; }
    const j = await r.json();
    const bloco = (j.content || []).find((c) => c && c.type === 'text');
    const t = String((bloco && bloco.text) || '').toUpperCase();
    if (t.includes('LEAD')) return 'LEAD';
    if (t.includes('PESSOAL')) return 'PESSOAL';
    return 'INDEFINIDO';
  } catch (e) { console.error('porta ia erro', e.message); return 'INDEFINIDO'; }
}

async function notificarAdvogada(numero, a) {
  if (!ADVOGADA) return;
  const resumo = await resumir(a.mensagens);
  const corpo = resumo
    ? `*Novo contato triado*\nWhatsApp: ${numero}\n\n${resumo}`
    : `*Novo contato triado*\nWhatsApp: ${numero}\n\nTranscricao:\n${a.mensagens.map((m) => `- ${m.texto}`).join('\n')}`;
  a.resumo = resumo || null;
  const ok = await enviar(ADVOGADA, corpo);
  console.log(`[${new Date().toISOString()}] aviso para advogada sobre ${numero} enviado=${ok} ia=${!!resumo}`);
}

async function fechar(numero) {
  delete temporizadores[numero];
  const estado = ler();
  const a = estado[numero];
  if (!a || a.etapa !== 'aguardando') return;
  const agora = new Date();
  const ok = await enviar(numero, horarioUtil(agora) ? FECHA_UTIL : FECHA_FORA);
  if (ok) { a.etapa = 'triado'; a.triadoEm = agora.toISOString(); }
  console.log(`[${agora.toISOString()}] ${numero} TRIADO (${a.mensagens.length} msgs) enviado=${ok}`);
  await notificarAdvogada(numero, a);
  const atualizado = ler();
  atualizado[numero] = a;
  gravar(atualizado);
}

function autorizado(req) {
  if (!PAINEL_SENHA) return false;
  const h = req.headers.authorization || '';
  if (!h.startsWith('Basic ')) return false;
  const [u, p] = Buffer.from(h.slice(6), 'base64').toString('utf8').split(':');
  return u === PAINEL_USUARIO && p === PAINEL_SENHA;
}

function pedirSenha(res) {
  res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="Triagem"', 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Acesso restrito');
}

function corpoDe(req) {
  return new Promise((resolve) => {
    let c = '';
    req.on('data', (p) => { c += p; if (c.length > 2e6) req.destroy(); });
    req.on('end', () => resolve(c));
  });
}

async function tratarEvento(corpo) {
  let evt;
  try { evt = JSON.parse(corpo); } catch (e) { return; }
  if (evt.event !== 'messages.upsert') return;
  const d = evt.data || {};
  const chave = d.key || {};
  const jid = chave.remoteJid || '';
  if (chave.fromMe) return;
  if (!jid.endsWith('@s.whatsapp.net')) return;

  const numero = jid.split('@')[0];
  const m = d.message || {};
  const texto = m.conversation || (m.extendedTextMessage && m.extendedTextMessage.text) || '[midia ou anexo]';
  const agora = new Date();

  const estado = ler();
  let a = estado[numero];
  if (a && a.etapa === 'triado' && (agora.getTime() - new Date(a.triadoEm || 0).getTime()) > REABRE) a = null;
  if (!a) a = { etapa: 'novo', mensagens: [] };

  a.mensagens.push({ em: agora.toISOString(), texto });
  a.ultimoContato = agora.toISOString();

  // Porteiro. So vale na entrada: quem ja e lead segue conversando normal.
  //
  // Tres caminhos, nesta ordem:
  //   1. texto pronto do anuncio  -> entra sempre, e passe livre
  //   2. numero que a advogada ja conhecia -> nao recebe nada
  //   3. numero desconhecido -> a IA le o que a pessoa escreveu e decide
  //
  // O passo 3 existe porque a lista de conhecidos cobre so 971 dos 3.067
  // contatos: o WhatsApp esconde o telefone dos outros atras de @lid. Sem
  // ele, ou a gente perde lead que escreve com as proprias palavras, ou
  // manda robo para a familia inteira. Lendo o conteudo, nenhum dos dois.
  //
  // INDEFINIDO ("oi bom dia", um emoji, uma foto) nao responde e nao fecha
  // a porta: fica guardado como ignorado e a proxima mensagem reavalia com
  // a conversa inteira. Foi assim que um lead real se perdeu - cumprimentou
  // num dia e so explicou o caso no outro.
  const daPorta = a.etapa === 'novo' || a.etapa === 'ignorado';
  if (daPorta) {
    if (veioDoAnuncio(texto)) {
      a.etapa = 'novo';
    } else if (CONHECIDOS.has(numero)) {
      a.etapa = 'ignorado';
      estado[numero] = a;
      gravar(estado);
      console.log(`[${agora.toISOString()}] ${numero} IGNORADO (numero ja conhecido)`);
      return;
    } else if ((a.pessoal || 0) >= 2) {
      a.etapa = 'ignorado';
      estado[numero] = a;
      gravar(estado);
      console.log(`[${agora.toISOString()}] ${numero} IGNORADO (ja classificado como pessoal)`);
      return;
    } else {
      const veredito = await classificarPorta(a.mensagens);
      if (veredito !== 'LEAD') {
        if (veredito === 'PESSOAL') a.pessoal = (a.pessoal || 0) + 1;
        a.etapa = 'ignorado';
        estado[numero] = a;
        gravar(estado);
        console.log(`[${agora.toISOString()}] ${numero} SEM RESPOSTA (${veredito}, ${a.mensagens.length} msgs)`);
        return;
      }
      console.log(`[${agora.toISOString()}] ${numero} ENTROU PELA IA (desconhecido, conteudo de caso)`);
      a.etapa = 'novo';
    }
  }

  if (a.etapa === 'novo') {
    const ok = await enviar(numero, SAUDACAO);
    if (ok) a.etapa = 'aguardando';
    console.log(`[${agora.toISOString()}] ${numero} SAUDADO enviado=${ok} util=${horarioUtil(agora)}`);
  } else if (a.etapa === 'aguardando') {
    if (temporizadores[numero]) clearTimeout(temporizadores[numero]);
    temporizadores[numero] = setTimeout(() => fechar(numero), ESPERA);
    console.log(`[${agora.toISOString()}] ${numero} resposta recebida, fechando em ${ESPERA / 1000}s`);
  } else {
    console.log(`[${agora.toISOString()}] ${numero} ja triado (${a.etapa}), so gravando`);
  }

  estado[numero] = a;
  gravar(estado);
}

const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const rota = url.pathname;

  if (req.method === 'POST' && rota === `/webhook/${WEBHOOK_TOKEN}`) {
    const corpo = await corpoDe(req);
    res.writeHead(200); res.end('ok');
    tratarEvento(corpo).catch((e) => console.error('evento', e.message));
    return;
  }

  if (!autorizado(req)) return pedirSenha(res);

  if (req.method === 'POST' && rota === '/salvar') {
    const corpo = await corpoDe(req);
    const f = new URLSearchParams(corpo);
    const numero = f.get('numero');
    const estado = ler();
    if (numero && estado[numero]) {
      estado[numero].agenda = f.get('agenda') || '';
      estado[numero].etapa = f.get('etapa') || estado[numero].etapa;
      estado[numero].obs = f.get('obs') || '';
      gravar(estado);
      console.log(`[${new Date().toISOString()}] painel salvou ${numero} etapa=${estado[numero].etapa} agenda=${estado[numero].agenda}`);
    }
    res.writeHead(303, { Location: '/' }); return res.end();
  }

  if (rota === '/api/dados') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify(ler(), null, 1));
  }

  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(pagina(ler()));
});

servidor.listen(3000, () => console.log(
  `triagem na 3000 | util ${ABRE}h-${FECHA}h | espera ${ESPERA / 1000}s | ia=${IA_KEY ? IA_MODELO : 'desligada'} | advogada=${ADVOGADA || 'nao definida'} | painel=${PAINEL_SENHA ? 'ligado' : 'SEM SENHA, bloqueado'} | webhook=/webhook/${WEBHOOK_TOKEN} | conhecidos=${CONHECIDOS.size || 'SEM LISTA (so texto do anuncio entra)'}`
));
