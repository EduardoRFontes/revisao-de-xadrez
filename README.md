# Revisão de Xadrez — código-fonte

Espaço do Muse para revisar partidas do Lichess e do Chess.com lance a lance,
com análise do motor Stockfish (via APIs públicas), tabuleiro interativo com
setas/círculos desenháveis com o botão direito (como no Lichess), exploração de
variações e anotações pessoais. Interface em preto e branco, fonte Roboto,
peças clássicas cburnett (Colin M.L. Burnett, GFDL/BSD).

## Estrutura
- `client/` — React + Tailwind (tabuleiro em `client/src/Board.tsx`)
- `server/src/actions.ts` — ações do servidor (APIs do Lichess/Chess.com, motor)
- `server/src/schema.ts` + `drizzle/` — banco SQLite (perfis, partidas, cache de avaliações)
- `DATA-PLAN.md` — fontes de dados testadas e decisões do projeto

## Observação para rodar fora do Muse
Este é um Space do Muse: `@hatch/space-sdk` (em `package.json`, como `file:`)
é o runtime do Muse e não está no npm. `chess.js` e `lucide-react` também
apontam para arquivos locais neste ambiente — troque pelos pacotes públicos do
npm se for adaptar o projeto para rodar por conta própria.
