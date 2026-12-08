// Compara os textos prontos publicados no site com os marcadores que a
// triagem reconhece. Roda dentro do container, que alcanca a internet:
//   docker compose exec -T triagem node /app/fiscal-marcadores.js
//
// Este e o cruzamento que faltava quando a pagina /trabalhista/rio-de-janeiro
// foi criada com um texto novo: o lead chegaria e o porteiro o ignoraria.
const fs = require('fs');

const SITE = process.env.SITE || 'https://apontesadvocacia.adv.br';

function normalizar(t) {
  return (t || '').toLowerCase().normalize('NFD')
    .replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
}

function marcadoresDoCodigo() {
  const src = fs.readFileSync('/app/index.js', 'utf8');
  const ini = src.indexOf('const MARCADORES = [');
  if (ini === -1) return null;
  const fim = src.indexOf(']', ini);
  return src.slice(ini + 'const MARCADORES = ['.length, fim)
    .split('\n').map((l) => (l.match(/'([^']+)'/) || [])[1]).filter(Boolean);
}

(async () => {
  const problemas = [];
  const marcadores = marcadoresDoCodigo();
  if (!marcadores || marcadores.length === 0) {
    console.log('[X] nao consegui ler MARCADORES de /app/index.js');
    process.exit(1);
  }

  let paginas = [];
  try {
    const sm = await fetch(SITE + '/sitemap.xml', { cache: 'no-store' }).then((r) => r.text());
    paginas = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  } catch (e) {
    console.log('[X] sitemap.xml inacessivel: ' + e.message);
    process.exit(1);
  }

  const usados = new Set();
  for (const url of paginas) {
    let html;
    try { html = await fetch(url, { cache: 'no-store' }).then((r) => r.text()); }
    catch (e) { problemas.push(url + ': nao carregou'); continue; }
    const achados = [...html.matchAll(/wa\.me\/\d+\?text=([^"'\s<)]+)/g)]
      .map((m) => { try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; } });
    const semLink = achados.length === 0;
    if (semLink) problemas.push(url + ': nenhum link de WhatsApp com texto pronto');
    for (const texto of new Set(achados)) {
      const m = marcadores.find((x) => normalizar(texto).includes(x));
      if (m) usados.add(m);
      else problemas.push(url + ': texto que a triagem IGNORA -> "' + texto + '"');
    }
  }

  const mortos = marcadores.filter((m) => !usados.has(m));

  console.log('paginas do sitemap verificadas: ' + paginas.length);
  console.log('marcadores no codigo: ' + marcadores.length + ' | em uso no site: ' + usados.size);
  if (mortos.length) console.log('marcadores sem uso no site (nao e erro, so sobra): ' + mortos.join(' | '));
  if (problemas.length) {
    console.log('[X] ' + problemas.length + ' problema(s):');
    problemas.forEach((p) => console.log('    - ' + p));
    process.exit(1);
  }
  console.log('[ok] todo texto pronto do site e reconhecido pela triagem');
})();
