# Bichano

De um a seis gatos que moram na área de trabalho do Windows 10/11.

- `npm start` abre o gato. O menu fica no ícone ao lado do relógio.
- `npm run cena` roda os testes em cenas simuladas (imagens em `cenas/`). Para uma só: `npx electron scripts/cena.js parede semente=123`.
- `npm run icone` refaz o ícone a partir da arte.
- `npm run instalador` gera `dist/Bichano_Setup.exe`.
- `npm run publicar` envia a versão de `dist/` para as Releases do GitHub. Suba antes o número em `package.json`.

## Atualização automática

O Bichano instalado procura versões novas nas [Releases](https://github.com/MatheusGerloff/bichano/releases) ao abrir e a cada 4 horas. Ele baixa em segundo plano e instala ao fechar, ou na hora pelo menu "Atualizar agora".

[Baixar o instalador](https://github.com/MatheusGerloff/bichano/releases/latest/download/Bichano_Setup.exe)

| Arquivo | O que faz |
|---|---|
| `main.js` | janela transparente, menu da bandeja, configurações |
| `win32.js` | lê janelas e ícones do Windows (não altera nada) |
| `app/art.js` | desenho do gato, pelagens, poses e objetos |
| `app/surfaces.js` | onde ele pode pisar e como planeja a rota |
| `app/game.js` | física, comportamento, brinquedos e mouse |
| `config-preload.js`, `app/config.html`, `app/config.js` | janela de configurações |
| `app/catalogo.js` | listas de raças, cores e brinquedos |
| `app/toys.js` | caixa de brinquedos, varinha, ratinho e convivência entre gatos |
| `app/roda.js` | roda-gigante de Ano Novo: giro, cabines, luzes, 2027 e passeios |
| `app/toss.js` | arremesso e efeitos de desenho animado |
| `app/sound.js` | sons sintetizados |
| `app/fofo.js` | escaladas, carinhos entre gatos, lâmpadas e personalidades |
| `app/novidades.html` | aviso mostrado na primeira vez que uma versão nova abre (troque o texto e a foto a cada versão) |
| `telas.js` | vários monitores |
| `atualiza.js` | atualização pela internet |
