# apontesadvocacia.adv.br

Site de Amanda Pontes Advocacia — Amanda Pontes Pereira, OAB/RJ 241.725.
Site estático, sem build e sem dependências de runtime.

## Estrutura

```
index.html              hub da marca, leva às duas áreas
trabalhista/index.html  LP de Direito do Trabalho (foco em ingressar com ação)
consumidor/index.html   LP de Direito do Consumidor + verificador de documentos
vercel.json             cleanUrls e headers de segurança
robots.txt              aponta para o sitemap
sitemap.xml             as três URLs
PLAYBOOK.md             operação: triagem, checklist, campanhas, métricas
```

URLs em produção:

- `https://apontesadvocacia.adv.br/`
- `https://apontesadvocacia.adv.br/trabalhista`
- `https://apontesadvocacia.adv.br/consumidor`

## Deploy na Vercel

1. Vercel → Add New → Project → importar este repositório
2. Framework Preset: **Other**
3. Build Command, Output Directory e Install Command: **em branco**
4. Deploy
5. Settings → Domains → adicionar `apontesadvocacia.adv.br` e `www.apontesadvocacia.adv.br`
6. Configurar redirecionamento de `www` para o domínio raiz

### DNS no Registro.br

Escolher um caminho:

- **Delegar à Vercel**: trocar os servidores DNS pelos nameservers informados pela Vercel
- **Manter no Registro.br**: registro `A` em `@` para o IP informado pela Vercel, e `CNAME` em `www` para `cname.vercel-dns.com`

Usar sempre os valores exibidos no painel da Vercel ao adicionar o domínio.

## Medição

A medição já está configurada e ativa nas três páginas:

| Item | Valor |
|---|---|
| GA4 (ID de medição) | `G-SGTN6T6VTN` |
| Propriedade GA4 | Amanda Pontes Advocacia |
| Google Ads (conta) | Pontes Ferreira Cálculos — 967-084-5329 |
| Conversão | Advocacia - Clique WhatsApp |
| send_to | `AW-18571249053/h0YpCPnsvr0dEJ2Lu5dF` |

O evento de conversão dispara em qualquer clique em link `wa.me`, nas duas páginas, com o caminho da página como parâmetro de origem.

## Conformidade

As páginas seguem o Código de Ética e Disciplina da OAB e o Provimento nº 205/2021 do Conselho Federal da OAB: conteúdo meramente informativo, sem promessa de resultado, sem caso concreto, sem depoimento de cliente e sem informação de honorários.

Ao editar qualquer texto, manter essa regra. O `PLAYBOOK.md` traz na seção 1 o teste rápido de aprovação de qualquer novo texto.

## Pendências

- [ ] Substituir o avatar `AP` por foto profissional nas duas LPs
- [ ] Criar o Perfil da Empresa no Google com o endereço da Barra da Tijuca
- [ ] Verificar o domínio no Google Search Console e enviar o sitemap
