// O que as duas ferramentas usam: catálogo, tabela do README e leitura do mp4.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SITE = 'https://2e-tech.github.io/videos/';
export const REPO = 'https://github.com/2E-Tech/videos';
export const LIMITE = 100 * 1024 * 1024; // o GitHub recusa arquivo acima de 100 MB

export const nomes = (pasta) => ({
  principal: `${pasta}-full-hd-60fps.mp4`,
  leve: `${pasta}-leve.mp4`,
  capa: 'capa.jpg',
  previa: 'previa.webp',
  ficha: 'README.md',
});

export const lerCatalogo = () => JSON.parse(fs.readFileSync(path.join(raiz, 'catalogo.json'), 'utf8'));
export const segundos = (n) => `${Math.round(n)} segundos`;

const INICIO = '<!-- catalogo:inicio -->';
const FIM = '<!-- catalogo:fim -->';
const seguro = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

// Tabela com as prévias, dois vídeos por linha.
export function tabela(videos) {
  const celula = (v) => {
    const n = nomes(v.pasta);
    const titulo = seguro(v.titulo);
    return `<td align="center" width="50%">
<a href="${SITE}#${v.pasta}"><img src="${v.pasta}/${n.previa}" width="270" alt="Prévia do vídeo: ${titulo}"></a><br>
<b>${titulo}</b><br>
${segundos(v.duracao)}, Full HD, 60 fps<br>
<a href="${SITE}#${v.pasta}">Assistir</a> · <a href="${REPO}/raw/main/${v.pasta}/${n.principal}">Baixar</a> · <a href="${v.pasta}/${n.ficha}">Ficha</a>
</td>`;
  };
  const linhas = [];
  for (let i = 0; i < videos.length; i += 2) linhas.push(`<tr>\n${videos.slice(i, i + 2).map(celula).join('\n')}\n</tr>`);
  return `<table>\n${linhas.join('\n')}\n</table>`;
}

export function trocarTabela(texto, videos) {
  const a = texto.indexOf(INICIO);
  const b = texto.indexOf(FIM);
  if (a < 0 || b < a) throw new Error(`O README.md perdeu as marcas ${INICIO} e ${FIM}.`);
  return `${texto.slice(0, a + INICIO.length)}\n${tabela(videos)}\n${texto.slice(b)}`;
}

// Lê tamanho da imagem, quadros por segundo e duração no cabeçalho do mp4, sem precisar do FFmpeg.
export function lerMp4(arquivo) {
  const fd = fs.openSync(arquivo, 'r');
  try {
    const total = fs.fstatSync(fd).size;
    const ordem = [];
    let moov;
    for (let pos = 0; pos + 8 <= total;) {
      const cab = Buffer.alloc(16);
      fs.readSync(fd, cab, 0, 16, pos);
      let tam = cab.readUInt32BE(0);
      if (tam === 1) tam = Number(cab.readBigUInt64BE(8));
      if (tam === 0) tam = total - pos;
      if (tam < 8) break;
      const tipo = cab.toString('latin1', 4, 8);
      ordem.push(tipo);
      if (tipo === 'moov') { moov = Buffer.alloc(tam); fs.readSync(fd, moov, 0, tam, pos); }
      pos += tam;
    }
    if (!moov) throw new Error('não é um mp4 completo');
    const caixas = (ini, fim) => {
      const lista = [];
      for (let p = ini; p + 8 <= fim;) {
        const tam = moov.readUInt32BE(p);
        if (tam < 8) break;
        lista.push({ tipo: moov.toString('latin1', p + 4, p + 8), ini: p + 8, fim: p + tam });
        p += tam;
      }
      return lista;
    };
    const dentro = (caixa, ...tipos) => tipos.reduce((c, t) => c && caixas(c.ini, c.fim).find((x) => x.tipo === t), caixa);
    for (const trilha of caixas(8, moov.length).filter((c) => c.tipo === 'trak')) {
      const hdlr = dentro(trilha, 'mdia', 'hdlr');
      if (!hdlr || moov.toString('latin1', hdlr.ini + 8, hdlr.ini + 12) !== 'vide') continue;
      const tkhd = dentro(trilha, 'tkhd');
      const mdhd = dentro(trilha, 'mdia', 'mdhd');
      const stts = dentro(trilha, 'mdia', 'minf', 'stbl', 'stts');
      const t = tkhd.ini + (moov[tkhd.ini] === 1 ? 88 : 76);
      const novo = moov[mdhd.ini] === 1;
      const escala = moov.readUInt32BE(mdhd.ini + (novo ? 20 : 12));
      const duracao = (novo ? Number(moov.readBigUInt64BE(mdhd.ini + 24)) : moov.readUInt32BE(mdhd.ini + 16)) / escala;
      let quadros = 0;
      for (let i = 0, n = moov.readUInt32BE(stts.ini + 4); i < n; i++) quadros += moov.readUInt32BE(stts.ini + 8 + i * 8);
      return {
        largura: moov.readUInt32BE(t) / 65536,
        altura: moov.readUInt32BE(t + 4) / 65536,
        duracao,
        fps: quadros / duracao,
        inicioRapido: ordem.indexOf('moov') < ordem.indexOf('mdat'),
        bytes: total,
      };
    }
    throw new Error('não tem imagem');
  } finally {
    fs.closeSync(fd);
  }
}
