/* Fiscal do site — roda DENTRO do navegador, na origem do site.
 *
 * Como usar: abrir https://apontesadvocacia.adv.br/ e colar o conteudo
 * deste arquivo no console (ou executar via javascript_tool).
 *
 * Por que no navegador e nao no servidor: a maquina onde o script seria
 * rodado nao alcanca o dominio. Dentro da pagina, alcanca.
 *
 * O que ele verifica, pagina por pagina, partindo da home e seguindo
 * todo link interno ate acabar:
 *   - responde 200
 *   - carrega o gtag
 *   - tem a tag de conversao do Google Ads
 *   - nao tem o interceptador de clique antigo (whatsapp://send)
 *   - tem title e meta description
 *   - canonical aponta para ela mesma
 *   - tem pelo menos um link de WhatsApp
 *   - todo link de WhatsApp usa o numero certo
 *   - todo texto pronto bate com um marcador da triagem
 *   - toda ancora referenciada existe na pagina de destino
 * E no conjunto:
 *   - paginas orfas (existem no sitemap mas nenhum link leva a elas)
 *   - sitemap x paginas reais, nos dois sentidos
 *   - robots.txt aponta o sitemap
 *
 * Ao mudar os textos prontos do site, atualizar MARCADORES aqui E em
 * triagem/index.js. O fiscal do servidor compara os dois e acusa a
 * divergencia.
 */
(async () => {
  const NUMERO = '5521991159686';
  const TAG_CONVERSAO = 'AW-18571249053';
  const MARCADORES = [
    'preciso de ajuda com um problema no meu trabalho',
    'trabalhei sem carteira assinada e preciso de ajuda',
    'acho que meu caso pode ser de rescisao indireta',
    'quero entrar com uma acao trabalhista',
    'tive um problema com uma empresa e preciso de ajuda',
    'minha situacao e:',
    'fui demitido e nao recebi'
  ];

  const norm = (t) => (t || '').toLowerCase().normalize('NFD')
    .replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
  const limpa = (p) => (p.replace(/\/$/, '') || '/');

  const paginas = new Map();
  const fila = ['/'];
  const ancorasPedidas = [];
  const falhas = [];

  while (fila.length) {
    const p = fila.shift();
    if (paginas.has(p)) continue;
    let r, html;
    try {
      r = await fetch(p + (p.includes('?') ? '&' : '?') + 'fiscal=' + Date.now(), { cache: 'no-store' });
      html = r.ok ? await r.text() : '';
    } catch (e) {
      paginas.set(p, { erro: e.message });
      falhas.push(p + ': nao carregou (' + e.message + ')');
      continue;
    }
    const doc = html ? new DOMParser().parseFromString(html, 'text/html') : null;
    const info = { status: r.status, achadoPor: [] };
    paginas.set(p, info);
    if (!doc) { falhas.push(p + ': status ' + r.status); continue; }

    info.ids = new Set([...doc.querySelectorAll('[id]')].map((e) => e.id));
    const was = [...doc.querySelectorAll('a[href*="wa.me"]')];
    const textos = [...new Set(was.map((a) => {
      const t = (a.getAttribute('href').split('text=')[1] || '');
      return t ? decodeURIComponent(t) : '';
    }))];

    const can = doc.querySelector('link[rel="canonical"]');
    const canonical = can ? limpa(can.getAttribute('href').replace(/^https?:\/\/[^/]+/, '')) : null;

    const probs = [];
    if (!html.includes('googletagmanager.com/gtag')) probs.push('sem gtag');
    if (!html.includes(TAG_CONVERSAO)) probs.push('SEM TAG DE CONVERSAO');
    if (html.includes('whatsapp://send')) probs.push('interceptador antigo de volta');
    if (!doc.title) probs.push('sem title');
    if (!doc.querySelector('meta[name="description"]')) probs.push('sem meta description');
    if (canonical !== p) probs.push('canonical aponta para ' + canonical);
    if (!was.length) probs.push('SEM LINK DE WHATSAPP');
    const numErrados = [...new Set(was.map((a) => (a.getAttribute('href').match(/wa\.me\/(\d+)/) || [])[1])
      .filter((n) => n !== NUMERO))];
    if (numErrados.length) probs.push('numero errado: ' + numErrados.join(', '));
    const semMarcador = textos.filter((t) => !t || !MARCADORES.some((m) => norm(t).includes(m)));
    if (semMarcador.length) probs.push('TEXTO QUE A TRIAGEM IGNORA: ' + semMarcador.map((t) => t || '(vazio)').join(' | '));

    info.wa = was.length;
    info.problemas = probs;
    if (probs.length) falhas.push(p + ': ' + probs.join('; '));

    for (const a of doc.querySelectorAll('a[href]')) {
      const href = a.getAttribute('href');
      if (!href || /^(mailto|tel|javascript):/i.test(href)) continue;
      if (/^https?:\/\//i.test(href) && !href.includes(location.host)) continue;
      let u;
      try { u = new URL(href, location.origin + p); } catch (e) { continue; }
      if (u.origin !== location.origin) continue;
      const alvo = limpa(u.pathname);
      if (u.hash) ancorasPedidas.push({ de: p, para: alvo, ancora: u.hash.slice(1) });
      if (!paginas.has(alvo) && !fila.includes(alvo)) fila.push(alvo);
      const ja = paginas.get(alvo);
      if (ja) ja.achadoPor.push(p);
    }
  }

  for (const x of ancorasPedidas) {
    const alvo = paginas.get(x.para);
    if (!alvo || !alvo.ids || !alvo.ids.has(x.ancora)) {
      falhas.push('ancora quebrada: ' + x.de + ' -> ' + x.para + '#' + x.ancora);
    }
  }

  let noSitemap = [];
  try {
    const sm = await fetch('/sitemap.xml?fiscal=' + Date.now(), { cache: 'no-store' }).then((r) => r.text());
    noSitemap = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => limpa(m[1].replace(/^https?:\/\/[^/]+/, '')));
  } catch (e) { falhas.push('sitemap.xml nao carregou'); }

  for (const p of noSitemap) {
    if (!paginas.has(p)) {
      try {
        const r = await fetch(p + '?fiscal=' + Date.now(), { cache: 'no-store' });
        falhas.push(r.ok
          ? 'pagina orfa (no sitemap, nenhum link do site leva a ela): ' + p
          : 'sitemap aponta para pagina que responde ' + r.status + ': ' + p);
      } catch (e) { falhas.push('sitemap aponta para pagina que nao carrega: ' + p); }
    }
  }
  for (const p of paginas.keys()) {
    if (paginas.get(p).status === 200 && !noSitemap.includes(p)) falhas.push('fora do sitemap: ' + p);
  }

  try {
    const rb = await fetch('/robots.txt?fiscal=' + Date.now(), { cache: 'no-store' }).then((r) => r.text());
    if (!/sitemap:/i.test(rb)) falhas.push('robots.txt nao aponta o sitemap');
  } catch (e) { falhas.push('robots.txt nao carregou'); }

  const linhas = [...paginas.entries()].map(([p, i]) =>
    p.padEnd(56) + ' ' + (i.status || 'erro') + ' | wa:' + (i.wa === undefined ? '-' : i.wa) +
    ' | ' + (i.problemas && i.problemas.length ? '[X] ' + i.problemas.join('; ') : 'ok'));

  return JSON.stringify({
    veredito: falhas.length ? 'REPROVADO: ' + falhas.length + ' problema(s)' : 'APROVADO: nada a corrigir',
    paginas_verificadas: paginas.size,
    detalhe: linhas,
    problemas: falhas.length ? falhas : 'nenhum',
    marcadores_conferidos: MARCADORES.length,
    marcadores: MARCADORES
  }, null, 1);
})()
