// Diagnostico: roda o porteiro da IA contra as conversas ja gravadas e
// mostra o veredito de cada uma, sem enviar mensagem nenhuma.
//   docker compose exec -T triagem node /app/testeporta.js
const fs = require('fs');
const IA_KEY = process.env.ANTHROPIC_API_KEY || '';
const IA_MODELO = process.env.IA_MODELO || 'claude-haiku-5-5';

const PORTA_INSTRUCAO = `Voce decide se uma mensagem recebida no WhatsApp de um escritorio de advocacia trabalhista e de alguem procurando advogado.

Responda com UMA palavra, nada mais:

LEAD - a pessoa descreve um problema de trabalho ou de consumo, fala de demissao, salario, verbas, carteira, horas extras, empresa, processo, direitos ou valores a receber, ou pede ajuda juridica
PESSOAL - conversa particular, recado entre conhecidos, assunto que nao e juridico, mensagem automatica de empresa
INDEFINIDO - so cumprimento, so emoji, so midia, ou curto demais para decidir

Na duvida entre LEAD e PESSOAL, responda INDEFINIDO.`;

async function classificar(mensagens) {
  const conversa = mensagens.map((m) => `- ${m.texto}`).join('\n');
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': IA_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: IA_MODELO, max_tokens: 300, system: PORTA_INSTRUCAO,
      messages: [{ role: 'user', content: `Mensagens recebidas:\n${conversa}` }] })
  });
  if (!r.ok) return 'ERRO ' + r.status;
  const j = await r.json();
  const b = (j.content || []).find((c) => c && c.type === 'text');
  const t = String((b && b.text) || '').toUpperCase();
  if (t.includes('LEAD')) return 'LEAD';
  if (t.includes('PESSOAL')) return 'PESSOAL';
  return 'INDEFINIDO';
}

(async () => {
  const d = JSON.parse(fs.readFileSync('/dados/estado.json', 'utf8'));
  for (const [numero, a] of Object.entries(d)) {
    const ms = a.mensagens || [];
    if (ms.length === 0) continue;
    const v = await classificar(ms);
    const amostra = ms.map((m) => m.texto).join(' / ').slice(0, 70).replace(/\s+/g, ' ');
    console.log(`${v.padEnd(11)} ${numero}  [${a.etapa}, ${ms.length} msgs]  ${amostra}`);
  }
})();
