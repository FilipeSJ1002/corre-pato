# Mesa Verde

Poker (Texas Hold'em) e Truco Mineiro com os amigos, direto no navegador. Sem cadastro e sem banco de dados.

- **Menu**: escolhe o jogo, o apelido, e cria sala, joga contra bots ou entra com código.
- **Salas com código**: 4 letras + link de convite (copiar ou mandar no WhatsApp).
- **Bots**: o anfitrião completa a mesa com bots, um por um ou tudo de uma vez.
- **Quem sai ou some** (fechou a aba, ficou sem sinal, estourou o tempo duas vezes) vira piloto automático até voltar; quem recarrega a página volta para o mesmo lugar.
- **Quem chega com a partida rolando** assiste e pode sentar num lugar vago (poker) ou assumir um bot.

## Como funciona sem servidor

Quem cria a sala vira a mesa: o navegador do anfitrião roda as regras, os bots e o baralho, e manda para cada
jogador **só o que ele pode ver** (as cartas dos outros nunca saem da aba do anfitrião). A conexão entre os
navegadores é WebRTC via [PeerJS](https://peerjs.com) (servidor público de convites + TURN público deles).

Consequências:
- O anfitrião precisa deixar a aba aberta. Se ele recarregar, a sala reabre sozinha (o estado fica salvo no
  aparelho dele) e os amigos reconectam.
- Se o anfitrião fechar de vez, a sala acaba.
- Se um dia quiser salas que sobrevivem ao anfitrião, dá para trocar a camada de rede (`public/js/net.js`) por um
  servidor; o motor das regras (`public/lib/`) já é independente de onde roda.

## Estrutura

```
public/
  index.html            telas (menu, lobby, jogo)
  css/app.css           menu, lobby e mesa do poker
  css/truco.css         mesa do truco (do protótipo, escopada em .tr)
  js/app.js             navegação, lobby, sessões
  js/net.js             anfitrião / convidado (PeerJS) e modo offline
  js/poker-view.js      tela do poker
  js/truco-view.js      tela do truco (caras, sons, voz, efeitos)
  lib/rooms.js          salas: lugares, bots, anfitrião, permissões
  lib/poker.js          regras + bots do poker
  lib/truco.js          regras + bots + falas do truco
test/                   simulações do motor e testes no navegador
build.mjs               gera dist/ (minificado) para o deploy
```

## Rodar localmente

```bash
npm install
npm run dev          # http://localhost:5173
npm run peer         # servidor de convites local (opcional; para testar salas sem internet)
```

Com o servidor local, abra `http://localhost:5173/?peer=127.0.0.1:9000`.

## Testes

```bash
npm test             # simula centenas de partidas de poker e truco (fichas, placar, nada vazando)
npm run e2e          # Playwright: menu, jogos offline, sala online com 2 navegadores (precisa do dev + peer)
```

## Deploy no Vercel

É um site estático, sem variáveis de ambiente nem banco. O `vercel.json` já diz como construir
(`npm run build` → `dist/`).

**Pelo GitHub (recomendado):** no Vercel, *Add New → Project*, importe este repositório e clique em *Deploy*.
Daí em diante, cada push na `main` publica sozinho.

**Pela linha de comando:**

```bash
npm run build
npx vercel deploy dist --prod
```

Na primeira vez o Vercel pergunta o nome do projeto (sugestão: `mesa-verde`). Não precisa de variável de
ambiente nem de banco.
