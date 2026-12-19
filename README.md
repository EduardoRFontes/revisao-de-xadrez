# Revisão de Xadrez

Revise suas partidas do **Lichess** e do **Chess.com** lance a lance, com
análise do motor Stockfish: barra de avaliação, seta do melhor lance,
classificação de cada lance (melhor, excelente, imprecisão, erro,
capivarada), precisão de cada lado, gráfico da partida, momentos
decisivos, exploração de variações e setas/círculos desenháveis com o
botão direito no tabuleiro (como no Lichess).

Interface em preto e branco, fonte Roboto, peças clássicas cburnett
(Colin M.L. Burnett, GFDL/BSD).

## Como funciona

- Cole o link do seu perfil ou de uma partida do Lichess/Chess.com, só o
  seu usuário, ou um PGN. Os dados vêm das APIs públicas das plataformas —
  sem senha e sem login.
- O motor usa a cloud-eval do Lichess quando a posição já foi analisada e
  o Stockfish.online (depth 14) como fallback.
- **Sem banco de dados**: perfis salvos, partidas revisadas, análises,
  anotações e cache de avaliações ficam no `localStorage` do navegador.
  O servidor (route handler em `app/api/actions`) é stateless, só busca
  dados e avaliações.

## Rodar localmente

```bash
npm install
npm run dev
```

Abra http://localhost:3000.

## Publicar na Vercel

1. Suba este código para um repositório no GitHub (arquivos na raiz).
2. Na Vercel, **Add New → Project** e importe o repositório.
3. A Vercel detecta o Next.js automaticamente — não precisa configurar
   nada: sem variáveis de ambiente, sem banco, plano Hobby (grátis) basta.
4. **Deploy**. Pronto.

## Estrutura

- `app/` — Next.js App Router (página, layout, route handler da API)
- `components/App.tsx` — telas (inicial, perfil, revisão)
- `components/Board.tsx` — tabuleiro interativo com setas/marcações
- `lib/server.ts` — APIs do Lichess/Chess.com e motor (servidor)
- `lib/api.ts` — cliente + persistência em localStorage
- `lib/chess-utils.ts` — classificação de lances, precisão, formatação
- `public/pieces/` — SVGs das peças cburnett
