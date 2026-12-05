const ETAPAS = ['novo', 'aguardando', 'triado', 'agendado', 'cliente', 'descartado'];

function escapar(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

function quando(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
}

function linha(numero, a) {
  const etapa = a.etapa || 'novo';
  const opcoes = ETAPAS.map((e) => `<option value="${e}"${e === etapa ? ' selected' : ''}>${e}</option>`).join('');
  const corpo = a.resumo
    ? escapar(a.resumo).replace(/\*(.+?)\*/g, '<b>$1</b>').replace(/\n/g, '<br>')
    : '<i>sem resumo — ' + (a.mensagens || []).length + ' mensagens</i>';
  const transcricao = (a.mensagens || []).map((m) => `<li><span>${quando(m.em)}</span> ${escapar(m.texto)}</li>`).join('');
  return `<article>
  <header>
    <a href="https://wa.me/${escapar(numero)}" target="_blank" rel="noopener">${escapar(numero)}</a>
    <span class="et et-${etapa}">${etapa}</span>
    <time>${quando((a.mensagens && a.mensagens[0] && a.mensagens[0].em) || a.ultimoContato)}</time>
  </header>
  <div class="resumo">${corpo}</div>
  <form method="POST" action="/salvar">
    <input type="hidden" name="numero" value="${escapar(numero)}">
    <label>Reunião <input type="datetime-local" name="agenda" value="${escapar(a.agenda || '')}"></label>
    <label>Etapa <select name="etapa">${opcoes}</select></label>
    <label class="obs">Observação <input type="text" name="obs" value="${escapar(a.obs || '')}" placeholder="tema, valor da causa, o que combinaram"></label>
    <button type="submit">Salvar</button>
  </form>
  <details><summary>Conversa (${(a.mensagens || []).length})</summary><ul>${transcricao}</ul></details>
</article>`;
}

function pagina(estado) {
  const nums = Object.keys(estado).sort((x, y) => {
    const a = estado[x].ultimoContato || '', b = estado[y].ultimoContato || '';
    return b.localeCompare(a);
  });
  const total = nums.length;
  const triados = nums.filter((n) => ['triado', 'agendado', 'cliente'].includes(estado[n].etapa)).length;
  const agendados = nums.filter((n) => estado[n].agenda).length;
  const corpo = total ? nums.map((n) => linha(n, estado[n])).join('') : '<p class="vazio">Nenhum contato ainda.</p>';
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Triagem — Amanda Pontes Advocacia</title><style>
*{box-sizing:border-box}
body{margin:0;padding:16px;font:15px/1.5 system-ui,sans-serif;background:#0f1115;color:#e7e9ee}
h1{font-size:19px;margin:0 0 4px}
.sub{color:#8b93a7;font-size:13px;margin:0 0 18px}
.kpis{display:flex;gap:10px;margin-bottom:18px;flex-wrap:wrap}
.kpi{background:#171a21;border:1px solid #242938;border-radius:10px;padding:10px 14px;min-width:92px}
.kpi b{display:block;font-size:22px}
.kpi span{color:#8b93a7;font-size:12px}
article{background:#171a21;border:1px solid #242938;border-radius:12px;padding:14px;margin-bottom:12px}
header{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px}
header a{color:#6ee7a8;font-weight:600;text-decoration:none}
time{color:#8b93a7;font-size:12px;margin-left:auto}
.et{font-size:11px;padding:2px 8px;border-radius:99px;background:#242938;text-transform:uppercase;letter-spacing:.04em}
.et-triado{background:#1d3a52;color:#8ec5f0}
.et-agendado{background:#43351a;color:#f0c674}
.et-cliente{background:#1c4030;color:#6ee7a8}
.et-descartado{background:#3a2328;color:#e08a96}
.resumo{background:#0f1115;border-radius:8px;padding:11px;font-size:14px;margin-bottom:11px;white-space:normal}
form{display:flex;gap:9px;flex-wrap:wrap;align-items:flex-end}
label{font-size:11px;color:#8b93a7;display:flex;flex-direction:column;gap:3px}
.obs{flex:1;min-width:180px}
input,select{background:#0f1115;border:1px solid #2d3344;color:#e7e9ee;border-radius:7px;padding:7px 9px;font-size:14px;width:100%}
button{background:#2563eb;border:0;color:#fff;border-radius:7px;padding:8px 16px;font-size:14px;cursor:pointer}
details{margin-top:11px}
summary{cursor:pointer;color:#8b93a7;font-size:13px}
details ul{margin:8px 0 0;padding-left:17px;font-size:13px;color:#c3c9d6}
details span{color:#6b7488;font-size:11px;margin-right:5px}
.vazio{color:#8b93a7}
</style></head><body>
<h1>Triagem do WhatsApp</h1>
<p class="sub">Amanda Pontes Advocacia · atualizado ${quando(new Date().toISOString())}</p>
<div class="kpis">
<div class="kpi"><b>${total}</b><span>contatos</span></div>
<div class="kpi"><b>${triados}</b><span>triados</span></div>
<div class="kpi"><b>${agendados}</b><span>com reunião</span></div>
</div>
${corpo}
</body></html>`;
}

module.exports = { pagina, ETAPAS };
