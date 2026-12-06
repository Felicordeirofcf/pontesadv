const ETAPAS = ['novo', 'aguardando', 'triado', 'agendado', 'cliente', 'descartado', 'ignorado'];
const ROTULO = { novo: 'Novo', aguardando: 'Aguardando', triado: 'Triado', agendado: 'Agendado', cliente: 'Cliente', descartado: 'Descartado', ignorado: 'Ignorado' };

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function quando(iso, completo) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d)) return '—';
  const opt = completo
    ? { timeZone: 'America/Sao_Paulo', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }
    : { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' };
  return d.toLocaleString('pt-BR', opt);
}

function atras(iso) {
  if (!iso) return '';
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (isNaN(min) || min < 0) return '';
  if (min < 1) return 'agora';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

function telefone(n) {
  const m = String(n).match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : n;
}

function campos(resumo) {
  if (!resumo) return null;
  const out = {};
  resumo.split('\n').forEach((l) => {
    const m = l.match(/^\*(.+?):\*\s*(.*)$/);
    if (m) out[m[1].trim()] = m[2].trim();
  });
  return Object.keys(out).length ? out : null;
}

function cartao(numero, a) {
  const etapa = a.etapa || 'novo';
  const c = campos(a.resumo);
  const msgs = a.mensagens || [];
  const inicial = (c && c['Nome'] && c['Nome'] !== 'nao informado' ? c['Nome'] : telefone(numero)).trim().charAt(0).toUpperCase();
  const titulo = c && c['Nome'] && c['Nome'] !== 'nao informado' ? c['Nome'] : telefone(numero);

  const dados = c
    ? `<dl>${['Empresa', 'Desde quando', 'Carteira assinada', 'Ainda trabalha la', 'Documentos enviados']
        .filter((k) => c[k] && c[k] !== 'nao informado')
        .map((k) => `<div><dt>${esc(k.replace('la', 'lá'))}</dt><dd>${esc(c[k])}</dd></div>`).join('')}</dl>`
    : '';
  const historia = c && c['O que houve'] ? `<p class="hist">${esc(c['O que houve'])}</p>` : '';
  const falta = c && c['Falta perguntar'] && c['Falta perguntar'] !== 'nao informado'
    ? `<p class="falta"><span>Falta perguntar</span> ${esc(c['Falta perguntar'])}</p>` : '';
  const cru = !c && msgs.length
    ? `<p class="hist">${esc(msgs.map((m) => m.texto).join(' · ')).slice(0, 320)}</p>` : '';

  const opcoes = ETAPAS.map((e) => `<option value="${e}"${e === etapa ? ' selected' : ''}>${ROTULO[e]}</option>`).join('');
  const conversa = msgs.map((m) => `<li><time>${quando(m.em)}</time>${esc(m.texto)}</li>`).join('');

  return `<article class="card" data-etapa="${etapa}">
  <div class="topo">
    <div class="av">${esc(inicial)}</div>
    <div class="quem">
      <h2>${esc(titulo)}</h2>
      <a href="https://wa.me/${esc(numero)}" target="_blank" rel="noopener">${esc(telefone(numero))}</a>
    </div>
    <div class="dir">
      <span class="pill p-${etapa}">${ROTULO[etapa]}</span>
      <span class="ha">${atras(a.ultimoContato)}</span>
    </div>
  </div>
  ${historia}${cru}${dados}${falta}
  <form method="POST" action="/salvar" class="acoes">
    <input type="hidden" name="numero" value="${esc(numero)}">
    <div class="campo"><label>Reunião</label><input type="datetime-local" name="agenda" value="${esc(a.agenda || '')}"></div>
    <div class="campo"><label>Etapa</label><select name="etapa">${opcoes}</select></div>
    <div class="campo cresce"><label>Observação</label><input type="text" name="obs" value="${esc(a.obs || '')}" placeholder="tema, valor da causa, o que ficou combinado"></div>
    <button>Salvar</button>
  </form>
  ${msgs.length ? `<details><summary>Conversa completa · ${msgs.length} mensagens</summary><ul class="conversa">${conversa}</ul></details>` : ''}
</article>`;
}

function pagina(estado) {
  const ordem = (x, y) => String(estado[y].ultimoContato || '').localeCompare(String(estado[x].ultimoContato || ''));
  const todos = Object.keys(estado).sort(ordem);
  const nums = todos.filter((k) => estado[k].etapa !== 'ignorado');
  const ignorados = todos.filter((k) => estado[k].etapa === 'ignorado');
  const n = (f) => nums.filter(f).length;
  const hoje = new Date().toLocaleDateString('sv', { timeZone: 'America/Sao_Paulo' });
  const kpis = [
    ['Contatos', nums.length, ''],
    ['Hoje', n((k) => String(estado[k].ultimoContato || '').slice(0, 10) === hoje), 'hoje'],
    ['Com reunião', n((k) => estado[k].agenda), 'ok'],
    ['Clientes', n((k) => estado[k].etapa === 'cliente'), 'ok']
  ].map(([r, v, cls]) => `<div class="kpi ${cls}"><b>${v}</b><span>${r}</span></div>`).join('');

  const corpo = nums.length
    ? nums.map((k) => cartao(k, estado[k])).join('')
    : `<div class="vazio"><p>Nenhum contato ainda.</p><p class="menor">Assim que alguém mandar mensagem no WhatsApp, o caso aparece aqui triado.</p></div>`;

  const bloqueados = ignorados.length
    ? `<details class="ignorados"><summary>${ignorados.length} mensagem(ns) ignorada(s) — não vieram do anúncio</summary>${ignorados.map((k) => cartao(k, estado[k])).join('')}</details>`
    : '';

  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<title>Triagem · Amanda Pontes Advocacia</title>
<style>
:root{--bg:#0a0b0d;--sup:#121419;--sup2:#171a21;--bor:#22262f;--txt:#eceef2;--dim:#8b92a1;--ac:#4ade80;--az:#60a5fa}
*{box-sizing:border-box;margin:0;padding:0}
body{background:var(--bg);color:var(--txt);font:15px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased;padding:20px 16px 56px}
.wrap{max-width:720px;margin:0 auto}
.cab{display:flex;align-items:baseline;gap:10px;margin-bottom:20px;flex-wrap:wrap}
.cab h1{font-size:20px;font-weight:650;letter-spacing:-.01em}
.cab span{color:var(--dim);font-size:13px}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:24px}
.kpi{background:var(--sup);border:1px solid var(--bor);border-radius:12px;padding:12px}
.kpi b{display:block;font-size:24px;font-weight:650;letter-spacing:-.02em;line-height:1.1}
.kpi span{color:var(--dim);font-size:11px;text-transform:uppercase;letter-spacing:.05em}
.kpi.ok b{color:var(--ac)}
.kpi.hoje b{color:var(--az)}
.ignorados{margin-top:28px;border-top:1px solid var(--bor);padding-top:16px}
.ignorados>summary{color:var(--dim);font-size:13px;cursor:pointer;margin-bottom:12px}
.card{background:var(--sup);border:1px solid var(--bor);border-radius:14px;padding:16px;margin-bottom:12px}
.topo{display:flex;align-items:center;gap:12px;margin-bottom:12px}
.av{width:38px;height:38px;border-radius:11px;background:linear-gradient(140deg,#2b3240,#1b2029);display:grid;place-items:center;font-weight:650;color:var(--dim);flex:none}
.quem h2{font-size:16px;font-weight:600;letter-spacing:-.01em}
.quem a{color:var(--dim);font-size:13px;text-decoration:none}
.quem a:hover{color:var(--ac)}
.dir{margin-left:auto;text-align:right;flex:none}
.pill{display:inline-block;font-size:11px;font-weight:600;padding:3px 9px;border-radius:99px;background:#252a34;color:var(--dim)}
.p-triado{background:#17304a;color:#8ec5f0}
.p-agendado{background:#3d3317;color:#f5cd6b}
.p-cliente{background:#15351f;color:var(--ac)}
.p-descartado{background:#331b1f;color:#e58a95}
.ha{display:block;color:#5d6472;font-size:11px;margin-top:4px}
.hist{background:var(--sup2);border-left:2px solid var(--bor);border-radius:0 8px 8px 0;padding:10px 12px;font-size:14px;margin-bottom:12px}
dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:9px;margin-bottom:12px}
dt{color:var(--dim);font-size:10px;text-transform:uppercase;letter-spacing:.05em;margin-bottom:1px}
dd{font-size:14px}
.falta{font-size:13px;color:#f5cd6b;margin-bottom:12px}
.falta span{display:inline-block;font-size:10px;text-transform:uppercase;letter-spacing:.05em;color:#8a7430;margin-right:6px}
.acoes{display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap;padding-top:12px;border-top:1px solid var(--bor)}
.campo{display:flex;flex-direction:column;gap:4px}
.campo.cresce{flex:1;min-width:160px}
label{color:var(--dim);font-size:10px;text-transform:uppercase;letter-spacing:.05em}
input,select{background:var(--bg);border:1px solid var(--bor);color:var(--txt);border-radius:9px;padding:8px 10px;font-size:14px;font-family:inherit;width:100%}
input:focus,select:focus{outline:none;border-color:var(--az)}
button{background:var(--txt);color:var(--bg);border:0;border-radius:9px;padding:9px 18px;font-size:14px;font-weight:600;font-family:inherit;cursor:pointer}
button:hover{opacity:.88}
details{margin-top:12px}
summary{cursor:pointer;color:var(--dim);font-size:12px;list-style:none}
summary::-webkit-details-marker{display:none}
summary::before{content:"▸ ";color:#4d5461}
details[open] summary::before{content:"▾ "}
.conversa{list-style:none;margin-top:10px;display:flex;flex-direction:column;gap:7px}
.conversa li{background:var(--sup2);border-radius:9px;padding:8px 11px;font-size:13px}
.conversa time{display:block;color:#5d6472;font-size:10px;margin-bottom:2px}
.vazio{background:var(--sup);border:1px dashed var(--bor);border-radius:14px;padding:40px 20px;text-align:center}
.vazio .menor{color:var(--dim);font-size:13px;margin-top:6px}
@media(max-width:560px){.kpis{grid-template-columns:repeat(2,1fr)}body{padding:16px 12px 48px}}
</style></head><body><div class="wrap">
<div class="cab"><h1>Triagem</h1><span>Amanda Pontes Advocacia · ${quando(new Date().toISOString(), true)}</span></div>
<div class="kpis">${kpis}</div>
${corpo}
${bloqueados}
</div></body></html>`;
}

module.exports = { pagina, ETAPAS };
