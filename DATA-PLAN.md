# Data Plan

## Context provenance
- `é possivel criar um motor de xadrez, que ao jogar o link do chees.com ou do lichess.org, ou colocando o link do meu perfil e vendo o registro das partidas anteriores, para revisar as partidas jogadas?` (verbatim request; defines the three entry points: game link, profile link, game history)
- `Cria o espaço de revisão de xadrez` (verbatim request)
- Assistant proposal accepted by the request: colar link de perfil/partida do Lichess ou Chess.com, histórico via API pública sem senha, revisão lance a lance com motor Stockfish marcando erros e melhores lances, estatísticas (aberturas, rating). Limite honesto registrado: só partidas terminadas, sem análise ao vivo.
- Nenhum usuário foi informado ainda; o espaço começa vazio e o Eduardo cola o link/usuário dele. Perfis e partidas revisadas ficam salvos no banco do espaço para acesso rápido.

## Tested sources
### Lichess API (perfil, histórico, partida)
**Used by**: `resolveInput`, `fetchProfile`, `openGame`
**Test command**: `curl -s 'https://lichess.org/api/user/DrNykterstein'`; `curl -s -H 'Accept: application/x-ndjson' 'https://lichess.org/api/games/user/DrNykterstein?max=2&opening=true&moves=true'`; `curl -s -H 'Accept: application/json' 'https://lichess.org/game/export/L07dBpjM?pgnInJson=true&opening=true'`
**Sample output**: perfil com `perfs` (bullet/blitz/rapid rating+games), `count` win/draw/loss; histórico NDJSON com `id`, `players.white/black.user.name+rating`, `winner`, `speed`, `opening{eco,name}`, `moves` em SAN, `clock`; partida individual com `pgn`, `clocks`, `analysis` quando o Lichess já analisou.
**Processing**: parse NDJSON linha a linha; SAN convertido com chess.js para FEN por lance; link de partida = id de 8 caracteres em lichess.org/{id}; link de perfil = lichess.org/@/{user}.

### Chess.com PubAPI (perfil, arquivos mensais, stats)
**Used by**: `resolveInput`, `fetchProfile`, `openGame`
**Test command**: `curl -s -H 'User-Agent: revisao-de-xadrez/1.0' 'https://api.chess.com/pub/player/hikaru'`; `.../pub/player/hikaru/games/archives`; `.../pub/player/hikaru/games/2026/12`; `.../pub/player/hikaru/stats`
**Sample output**: perfil com username/title/avatar; archives lista URLs mensais; mês retorna `games[]` com `url`, `pgn` completo (headers ECO, WhiteElo, TimeControl, Termination, relógios [%clk]), `white/black{username,rating,result}`, `time_class`, `end_time`; stats com rating/record por formato.
**Processing**: buscar archives, baixar os meses mais recentes até juntar ~50 partidas; PGN parseado com chess.js (remover comentários [%clk] guardando os relógios). User-Agent próprio obrigatório.

### Chess.com callback de partida avulsa
**Used by**: `openGame` para link chess.com/game/live/{id} ou /daily/{id}
**Test command**: `curl -s -H 'User-Agent: Mozilla/5.0' 'https://www.chess.com/callback/live/game/188463846084'`
**Sample output**: `game.pgnHeaders{White,Black,Date,ECO,WhiteElo,BlackElo,Result,Termination}`, `players`, `endTime` — mas `moveList` vem codificado (TCN), não SAN/PGN.
**Processing**: usar os headers (jogador + data) para localizar a partida no arquivo mensal oficial da PubAPI e pegar o PGN de lá; se não achar, erro honesto pedindo o perfil. Não decodificar TCN.

### Motor Stockfish (avaliação de posições)
**Used by**: `analyzeChunk`, `evalPosition`
**Test command**: `curl -s 'https://lichess.org/api/cloud-eval?fen=...&multiPv=2'` → `{depth:60, pvs:[{moves,cp}]}` (só posições já em cache no Lichess, ótimo para abertura); `curl -s 'https://stockfish.online/api/s/v2.php?fen=...&depth=15'` → `{success:true, evaluation:0.38, mate:null, bestmove:'bestmove f1b5 ponder a7a6', continuation:'...'}` em ~1,2s; depth>15 é recusado (`Depth must be less than 16`).
**Processing**: por posição, tentar cloud-eval do Lichess primeiro; fallback Stockfish.online depth 14–15. Cache permanente por FEN no banco (reabrir partida analisada é instantâneo). Análise da partida em blocos (chunks) com concorrência limitada e barra de progresso no cliente; classificação de lances (melhor/bom/imprecisão/erro/capivarada) e precisão calculadas a partir da perda de win% (fórmula do Lichess) no cliente.

## Long-term data behavior
- **Refresh policy**: sem agendamento; perfil/partidas são buscados sob demanda ao colar link ou tocar em atualizar. Avaliações ficam em cache por FEN e nunca expiram (posição é imutável).
- **Growth**: perfis salvos, partidas abertas/revisadas (PGN + análise + anotação do usuário) e cache de avaliações crescem com o uso; listas limitadas às mais recentes.
- **Ordering**: histórico da plataforma do mais recente para o mais antigo; partidas revisadas por última revisão.
- **Time semantics**: `played_at` é o instante da partida vindo da plataforma (epoch), exibido na data local do Eduardo; relógios por lance quando a plataforma fornece.

## Rejected approaches
- **Tried**: Stockfish WASM embutido no navegador (pacote npm `stockfish`)
  **Why rejected**: bundling de worker+WASM no pipeline do espaço é incerto e arriscado; Stockfish real via API (depth 15) + cloud-eval do Lichess (depth até 60 em abertura) entrega avaliação mais forte e cacheável, com progresso visível. A UI nomeia a fonte/depth de cada avaliação, sem fingir motor local.
- **Tried**: decodificar `moveList` TCN do callback do Chess.com
  **Why rejected**: formato não documentado; localizar a partida no arquivo mensal oficial é robusto e usa só API pública.
- **Tried**: `pgnInJson=true` na lista de partidas do Lichess
  **Why rejected**: retornou 404 no probe; `moves` em SAN + chess.js reconstrói tudo.

## Edição 2026-12-19 — peças, fonte e preto e branco
- Pedido do Eduardo: peças bonitas/profissionais com brancas e pretas claramente distintas (os peões dos dois lados estavam da mesma cor), fonte Roboto (a mesma do projeto Allure) e site inteiro em preto e branco.
- Peças: conjunto clássico cburnett (o mesmo do Lichess), de Colin M.L. Burnett, GFDL/BSD. SVGs baixados de `https://raw.githubusercontent.com/lichess-org/lila/master/public/piece/cburnett/{wP,wN,wB,wR,wQ,wK,bP,bN,bB,bR,bQ,bK}.svg` e copiados para `client/src/assets/pieces/` (bytes próprios, sem hotlink). Brancas: preenchimento branco, contorno preto; pretas: preenchimento preto.
- Fonte: Roboto variável via Google Fonts (`family=Roboto:ital,wght@0,100..900;1,100..900`), aplicada a todo o site.
- Paleta: só preto/branco/cinza em tema claro e escuro, tabuleiro (#f0f0f0 / #9a9a9a), classificações de lance em escala de cinza (melhor = preto … capivarada = branco com contorno) e barra de avaliação branco × preto.

## Edição 2026-12-19 — setas/círculos no tabuleiro e cavalo único
- Pedido do Eduardo: desenhar no tabuleiro como no Lichess (botão direito + arrastar = seta; clique direito numa casa = círculo; repetir apaga; clique esquerdo limpa) e deixar só o cavalo branco centralizado na página inicial (removido o preto). Também pediu o arquivo do código para colocar no Git.
- Implementado em `client/src/Board.tsx` (estado local, limpa ao trocar de posição; seta de cavalo em "L"; Shift/Alt/Shift+Alt mudam o tom — branco/cinza/tracejado — mantendo o preto e branco) e dica de uso sob o tabuleiro em `App.tsx`. Sem fonte externa nova.
- Zip do código-fonte (sem banco, node_modules nem builds) gerado em `~/workspace/revisao-de-xadrez-codigo.zip` para o Eduardo subir no Git.
