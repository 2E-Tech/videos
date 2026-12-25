// Cria a pasta de um vídeo a partir de um arquivo pronto: cópia em Full HD, versão leve
// para a página, capa, prévia animada e ficha. Também atualiza o catálogo e o README.
//
// Uso, na pasta do repositório:
//   node ferramentas/novo-video.mjs "C:\caminho\video.mp4" --pasta montagem-de-pc --titulo "Montagem de PC" --descricao "Uma frase sobre o vídeo."
// Opcionais:
//   --capa imagem.jpg   ou   --capa 3.5        imagem pronta, ou segundo do vídeo
//   --trechos "0-2,8-10,15-17"                 partes que entram na prévia
//   --data 2027-01-15                          data de publicação (padrão: hoje)
//   --trocar                                   refaz um vídeo que já existe, sem mexer na ficha
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { raiz, SITE, REPO, LIMITE, nomes, lerCatalogo, lerMp4, segundos, trocarTabela } from './comum.mjs';

const parar = (texto) => { console.error(texto); process.exit(1); };
const rodar = (programa, args) => {
  const r = spawnSync(programa, args, { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.error?.code === 'ENOENT') parar(`Falta o FFmpeg. Instale com: winget install Gyan.FFmpeg`);
  if (r.status !== 0) parar(`O ${programa} falhou:\n${(r.stderr ?? '').trim().split('\n').slice(-5).join('\n')}`);
  return r.stdout;
};
const mb = (bytes) => Math.round(bytes / 1e6);

const { values: op, positionals: [entrada] } = parseArgs({
  allowPositionals: true,
  options: {
    pasta: { type: 'string' }, titulo: { type: 'string' }, descricao: { type: 'string' },
    capa: { type: 'string' }, trechos: { type: 'string' }, data: { type: 'string' }, trocar: { type: 'boolean' },
  },
});
if (!entrada || !op.pasta || !op.titulo || !op.descricao) parar('Faltou alguma coisa. São obrigatórios: o arquivo, --pasta, --titulo e --descricao.');
if (!fs.existsSync(entrada)) parar(`Não achei o arquivo: ${entrada}`);
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(op.pasta)) parar('Use só letras minúsculas sem acento, números e hífen em --pasta. Exemplo: montagem-de-pc');

const destino = path.join(raiz, op.pasta);
if (fs.existsSync(destino) && !op.trocar) parar(`A pasta ${op.pasta} já existe. Para refazer, use --trocar.`);

// O vídeo precisa ser vertical, Full HD ou maior, e ter 60 quadros por segundo de verdade.
const info = JSON.parse(rodar('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', entrada]));
const v = info.streams.find((s) => s.codec_type === 'video');
if (!v) parar('O arquivo não tem imagem.');
const giro = Math.abs(v.side_data_list?.find((d) => d.rotation !== undefined)?.rotation ?? 0) % 180 === 90;
const [largura, altura] = giro ? [v.height, v.width] : [v.width, v.height];
const [num, den] = v.avg_frame_rate.split('/').map(Number);
const fps = num / den;
const duracao = Number(info.format.duration);
if (Math.abs(largura / altura - 9 / 16) > 0.005) parar(`O vídeo tem ${largura} x ${altura}. O padrão é vertical, 9:16.`);
if (altura < 1920) parar(`O vídeo tem ${largura} x ${altura}. O mínimo é 1080 x 1920.`);
if (fps < 59) parar(`O vídeo tem ${Math.round(fps)} quadros por segundo. O padrão é 60: grave ou exporte de novo em 60.`);

fs.mkdirSync(destino, { recursive: true });
const n = nomes(op.pasta);
const em = (arquivo) => path.join(destino, arquivo);
const cores = ['-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709'];

// 1. Cópia em Full HD. Se o arquivo já está no padrão, vai igual, sem perder qualidade.
const noPadrao = v.codec_name === 'h264' && v.pix_fmt === 'yuv420p' && !giro && largura === 1080 && Math.abs(fps - 60) < 0.01 && Number(info.format.size) < LIMITE;
console.log(noPadrao ? 'Copiando o vídeo…' : 'Convertendo para Full HD a 60 fps…');
if (noPadrao && lerMp4(entrada).inicioRapido) fs.copyFileSync(entrada, em(n.principal));
else if (noPadrao) rodar('ffmpeg', ['-v', 'error', '-y', '-i', entrada, '-c', 'copy', '-movflags', '+faststart', em(n.principal)]);
else {
  const teto = Math.min(20000, Math.floor((90e6 * 8) / duracao / 1000) - 320);
  if (teto < 6000) parar('Vídeo longo demais para caber em 100 MB com boa qualidade. Corte antes.');
  rodar('ffmpeg', ['-v', 'error', '-y', '-i', entrada, '-vf', 'scale=1080:1920:flags=lanczos,fps=60', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17',
    '-maxrate', `${teto}k`, '-bufsize', `${teto}k`, ...cores, '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart', em(n.principal)]);
}

// 2. Versão leve: mesma resolução e mesmos 60 fps, para abrir rápido no celular.
console.log('Fazendo a versão leve…');
rodar('ffmpeg', ['-v', 'error', '-y', '-i', em(n.principal), '-c:v', 'libx264', '-preset', 'medium', '-crf', '25', '-maxrate', '7M', '-bufsize', '14M',
  '-g', '120', ...cores, '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', em(n.leve)]);

// 3. Capa.
console.log('Fazendo a capa e a prévia…');
const segundo = op.capa === undefined ? Math.min(1, duracao / 2) : Number(op.capa);
const fonteCapa = Number.isNaN(segundo) ? ['-i', op.capa] : ['-ss', String(segundo), '-i', em(n.principal)];
rodar('ffmpeg', ['-v', 'error', '-y', ...fonteCapa, '-frames:v', '1', '-vf', 'scale=1080:1920:flags=lanczos', '-q:v', '3', em(n.capa)]);

// 4. Prévia sem som, com pedaços do vídeo.
const trechos = op.trechos
  ? op.trechos.split(',').map((t) => t.split('-').map(Number))
  : [0.05, 0.25, 0.45, 0.65, 0.85].map((p) => [p * duracao, p * duracao + 1.8]);
if (trechos.some(([a, b]) => !(b > a))) parar('Escreva --trechos assim: "0-2,8-10,15-17"');
const escolha = trechos.map(([a, b]) => `between(t,${a},${b})`).join('+');
rodar('ffmpeg', ['-v', 'error', '-y', '-i', em(n.leve), '-an', '-vf', `fps=12,select='${escolha}',setpts=N/12/TB,scale=360:640:flags=lanczos`,
  '-c:v', 'libwebp_anim', '-q:v', '55', '-compression_level', '6', '-loop', '0', em(n.previa)]);

// 5. Ficha, só se ainda não existir.
const dados = lerMp4(em(n.principal));
if (!fs.existsSync(em(n.ficha))) {
  fs.writeFileSync(em(n.ficha), `[← Vídeos](../README.md)

# ${op.titulo}

${op.descricao}

<a href="${SITE}#${op.pasta}"><img src="previa.webp" width="300" alt="Prévia do vídeo: ${op.titulo}"></a>

**[Assistir](${SITE}#${op.pasta})** · [Baixar em Full HD, ${mb(dados.bytes)} MB](${REPO}/raw/main/${op.pasta}/${n.principal})

## Legenda para o Instagram

\`\`\`
Escreva aqui a legenda.
\`\`\`

## Roteiro

| Tempo | Na tela | O que aparece |
|---|---|---|
| 0 a 2 s | | |

## Ficha técnica

| | |
|---|---|
| **Tamanho** | 1080 x 1920, vertical |
| **Movimento** | 60 quadros por segundo |
| **Duração** | ${segundos(dados.duracao)} |
| **Formato** | MP4, H.264 e AAC |
| **Trilha** | Diga de onde veio a música e a licença |
| **Imagem** | Filmagem ou animação |
`);
}

// 6. Catálogo e tabela do README.
const catalogo = lerCatalogo();
const item = {
  pasta: op.pasta, titulo: op.titulo, descricao: op.descricao,
  data: op.data ?? new Date().toLocaleDateString('sv-SE'),
  duracao: Number(dados.duracao.toFixed(1)), tamanhoMB: mb(dados.bytes),
};
const posicao = catalogo.videos.findIndex((x) => x.pasta === op.pasta);
if (posicao < 0) catalogo.videos.unshift(item); else catalogo.videos[posicao] = item;
fs.writeFileSync(path.join(raiz, 'catalogo.json'), `${JSON.stringify(catalogo, null, 2)}\n`);
const leia = path.join(raiz, 'README.md');
fs.writeFileSync(leia, trocarTabela(fs.readFileSync(leia, 'utf8'), catalogo.videos));

console.log(`Pronto: ${op.pasta}/ (${mb(dados.bytes)} MB em Full HD, ${mb(fs.statSync(em(n.leve)).size)} MB na versão leve, ${(fs.statSync(em(n.previa)).size / 1e6).toFixed(1)} MB na prévia)
Falta:
1. Completar a legenda, o roteiro e a trilha em ${op.pasta}/README.md
2. Escrever uma linha no CHANGELOG.md
3. Rodar: node ferramentas/conferir.mjs`);
