<a href="https://2e-tech.github.io/videos/"><img src="imagens/banner.jpg" alt="2E Tech. Vídeos em Full HD a 60 quadros por segundo."></a>

# Vídeos da 2E Tech

Como um reparo funciona, em vídeos verticais de 30 segundos. **[Assista na página de vídeos](https://2e-tech.github.io/videos/)** ou baixe em Full HD.

<!-- catalogo:inicio -->
<table>
<tr>
<td align="center" width="50%">
<a href="https://2e-tech.github.io/videos/#placa-de-video"><img src="placa-de-video/previa.webp" width="270" alt="Prévia do vídeo: Reparo de placa de vídeo"></a><br>
<b>Reparo de placa de vídeo</b><br>
30 segundos, Full HD, 60 fps<br>
<a href="https://2e-tech.github.io/videos/#placa-de-video">Assistir</a> · <a href="https://github.com/2E-Tech/videos/raw/main/placa-de-video/placa-de-video-full-hd-60fps.mp4">Baixar</a> · <a href="placa-de-video/README.md">Ficha</a>
</td>
<td align="center" width="50%">
<a href="https://2e-tech.github.io/videos/#notebook"><img src="notebook/previa.webp" width="270" alt="Prévia do vídeo: Conserto de notebook"></a><br>
<b>Conserto de notebook</b><br>
31 segundos, Full HD, 60 fps<br>
<a href="https://2e-tech.github.io/videos/#notebook">Assistir</a> · <a href="https://github.com/2E-Tech/videos/raw/main/notebook/notebook-full-hd-60fps.mp4">Baixar</a> · <a href="notebook/README.md">Ficha</a>
</td>
</tr>
</table>
<!-- catalogo:fim -->

Está com um aparelho parado? [Chame @2e_tech no direct](https://www.instagram.com/2e_tech/). O orçamento é grátis.

## O que tem em cada pasta

| Arquivo | Para que serve |
|---|---|
| `…-full-hd-60fps.mp4` | O vídeo na melhor qualidade. É este que vai para o Instagram |
| `…-leve.mp4` | O mesmo vídeo em arquivo menor, para a página abrir rápido no celular |
| `capa.jpg` | Imagem de capa |
| `previa.webp` | Prévia animada, sem som |
| `README.md` | Ficha: legenda, roteiro e dados técnicos |

## Padrão de todo vídeo

- Vertical, 1080 x 1920, 60 quadros por segundo e menos de 100 MB, que é o limite do GitHub por arquivo.
- Música própria ou com licença para uso comercial, anotada na ficha.
- Animação identificada como animação na legenda.
- Nada que identifique um cliente, como nome, tela, foto ou número de série, sem autorização escrita.

## Pôr um vídeo novo

A ferramenta cria a pasta, a versão leve, a capa, a prévia e a ficha, e atualiza a página. Precisa do [Node](https://nodejs.org) e do [FFmpeg](https://ffmpeg.org) instalados.

1. Abra o terminal nesta pasta e rode, trocando o que está entre aspas:

   ```
   node ferramentas/novo-video.mjs "C:\caminho\video.mp4" --pasta montagem-de-pc --titulo "Montagem de PC" --descricao "Uma frase sobre o vídeo."
   ```

2. Complete a legenda, o roteiro e a trilha na ficha que ela criou.
3. Escreva uma linha no [histórico](CHANGELOG.md).
4. Confira com `node ferramentas/conferir.mjs` e envie pelo [GitHub Desktop](https://github.com/2E-Tech/.github/blob/main/CONTRIBUTING.md#enviar-vídeo-ou-vários-arquivos).

A página se atualiza sozinha alguns minutos depois. Cada vídeo ocupa perto de 100 MB, e a página do GitHub aceita até 1 GB no total. A conferência avisa quando estiver chegando perto.

## Uso

Os vídeos, a logo e a trilha são da 2E Tech, com [todos os direitos reservados](LICENSE). Pode compartilhar o link à vontade. Para republicar o arquivo, peça no direct.
