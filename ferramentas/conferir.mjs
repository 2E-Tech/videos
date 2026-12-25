// Confere o repositório antes de publicar: arquivos, tamanho, formato dos vídeos, tabela e links.
// Uso: node ferramentas/conferir.mjs
import fs from 'node:fs';
import path from 'node:path';
import { raiz, LIMITE, nomes, lerCatalogo, lerMp4, trocarTabela } from './comum.mjs';

const problemas = [];
const avisos = [];
const erro = (onde, texto) => problemas.push(`${onde}: ${texto}`);

const arquivos = new Map(); // caminho exato -> tamanho
const pastas = new Set(['.']);
(function listar(pasta) {
  for (const item of fs.readdirSync(path.join(raiz, pasta), { withFileTypes: true })) {
    if (item.name === '.git') continue;
    const rel = path.posix.join(pasta, item.name);
    if (item.isDirectory()) { pastas.add(rel); listar(rel); } else arquivos.set(rel, fs.statSync(path.join(raiz, rel)).size);
  }
})('.');

// 1. Cada vídeo do catálogo está completo e no padrão.
const { videos } = lerCatalogo();
for (const v of videos) {
  for (const campo of ['pasta', 'titulo', 'descricao', 'data', 'duracao', 'tamanhoMB']) if (!v[campo]) erro('catalogo.json', `falta "${campo}" em ${v.pasta ?? 'um dos vídeos'}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.data)) erro('catalogo.json', `a data de ${v.pasta} precisa ser AAAA-MM-DD`);
  if (videos.filter((x) => x.pasta === v.pasta).length > 1) erro('catalogo.json', `${v.pasta} aparece duas vezes`);
  const n = nomes(v.pasta);
  for (const nome of Object.values(n)) if (!arquivos.has(`${v.pasta}/${nome}`)) erro(v.pasta, `falta o arquivo ${nome}`);
  for (const nome of [n.principal, n.leve]) {
    const rel = `${v.pasta}/${nome}`;
    if (!arquivos.has(rel)) continue;
    try {
      const d = lerMp4(path.join(raiz, rel));
      if (d.largura !== 1080 || d.altura !== 1920) erro(rel, `tem ${d.largura} x ${d.altura}; o padrão é 1080 x 1920`);
      if (Math.abs(d.fps - 60) > 0.1) erro(rel, `tem ${d.fps.toFixed(1)} quadros por segundo; o padrão é 60`);
      if (!d.inicioRapido) erro(rel, 'só toca depois de baixar inteiro; refaça com ferramentas/novo-video.mjs --trocar');
      if (Math.abs(d.duracao - v.duracao) > 0.2) erro(rel, `dura ${d.duracao.toFixed(1)} s e o catálogo diz ${v.duracao} s`);
    } catch (e) { erro(rel, e.message); }
  }
  const ficha = arquivos.has(`${v.pasta}/README.md`) ? fs.readFileSync(path.join(raiz, v.pasta, 'README.md'), 'utf8') : '';
  if (/Escreva aqui a legenda|Diga de onde veio a música|\| Filmagem ou animação \|/.test(ficha)) erro(`${v.pasta}/README.md`, 'a ficha ainda tem partes por preencher');
}

// 2. Nada pesado demais e nenhum vídeo fora do catálogo.
let total = 0;
for (const [a, tamanho] of arquivos) {
  total += tamanho;
  if (tamanho >= LIMITE) erro(a, `tem ${Math.round(tamanho / 1e6)} MB e o GitHub recusa acima de 100`);
  if (a.endsWith('.mp4') && !videos.some((v) => a.startsWith(`${v.pasta}/`))) erro(a, 'está fora do catálogo; use ferramentas/novo-video.mjs');
}
if (total > 800e6) avisos.push(`O repositório tem ${Math.round(total / 1e6)} MB. A página do GitHub aceita até 1 GB: comece um repositório novo para os próximos.`);

// 3. Tabela do README igual ao catálogo.
const leia = fs.readFileSync(path.join(raiz, 'README.md'), 'utf8').replace(/\r\n/g, '\n');
if (trocarTabela(leia, videos) !== leia) erro('README.md', 'a tabela não bate com o catálogo; rode ferramentas/novo-video.mjs de novo');

// 4. Links para arquivos daqui.
let links = 0;
for (const pagina of [...arquivos.keys()].filter((a) => /\.(md|html)$/.test(a))) {
  const texto = fs.readFileSync(path.join(raiz, pagina), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '').replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
  for (const [, a, b] of texto.matchAll(/\]\(([^)\s]+)\)|(?:src|href)="([^"]+)"/g)) {
    const alvo = decodeURIComponent(a ?? b);
    links++;
    if (/^[a-z]+:|^#/i.test(alvo)) continue;
    const destino = path.posix.normalize(path.posix.join(path.posix.dirname(pagina), alvo.split('#')[0])).replace(/\/$/, '');
    if (!arquivos.has(destino) && !pastas.has(destino)) erro(pagina, `link quebrado: ${alvo}`);
  }
}

for (const a of avisos) console.log(`Aviso: ${a}`);
if (problemas.length) {
  console.error(`${problemas.length} problema(s):\n- ${problemas.join('\n- ')}`);
  process.exit(1);
}
console.log(`Tudo certo: ${videos.length} vídeos em Full HD a 60 fps, ${links} links, ${Math.round(total / 1e6)} MB no total.`);
