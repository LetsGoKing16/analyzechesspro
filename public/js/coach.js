// AI Coach Explainer: inspects the actual board state + Stockfish PV to produce
// clear, specific, human-readable explanations of WHY a move is best or where a move went wrong.
import { Chess } from '/vendor/chess.js';
import { getMaterial } from './board.js';

const PIECE_NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const PIECE_VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const CENTER = new Set(['d4', 'e4', 'd5', 'e5']);
const EXT_CENTER = new Set(['c3', 'd3', 'e3', 'f3', 'c4', 'f4', 'c5', 'f5', 'c6', 'd6', 'e6', 'f6']);

function safeMove(chess, uci) {
  if (!uci || uci.length < 4) return null;
  try { return chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); } catch { return null; }
}

/** Detect if the piece that just moved to `sq` now attacks 2+ higher-value or undefended enemy pieces (fork). */
function detectFork(chess, movedTo, moverColor) {
  const enemy = moverColor === 'w' ? 'b' : 'w';
  const piece = chess.get(movedTo);
  if (!piece) return [];
  const targets = [];
  // Flip turn temporarily to query attacks? Easier: list all legal pseudo-captures from movedTo by switching turn isn't valid if enemy is in check, so probe squares.
  const files = 'abcdefgh';
  for (let f = 0; f < 8; f++) {
    for (let r = 1; r <= 8; r++) {
      const sq = files[f] + r;
      const t = chess.get(sq);
      if (!t || t.color !== enemy) continue;
      if (t.type === 'p') continue;
      // Check if movedTo attacks sq directly via chess.attackers (v1.4) or fallback geometry
      if (typeof chess.attackers === 'function') {
        if (chess.attackers(sq, moverColor).includes(movedTo)) {
          targets.push({ sq, type: t.type });
        }
      }
    }
  }
  if (targets.length >= 2) {
    const valuable = targets.filter((t) => t.type === 'k' || t.type === 'q' || PIECE_VAL[t.type] > PIECE_VAL[piece.type] || chess.attackers(t.sq, enemy).length === 0);
    if (valuable.length >= 2) return valuable.slice(0, 2);
  }
  return [];
}

/** Check material swing along a short PV line. */
function analyzePvMaterial(fen, pv, moverSign) {
  const c = new Chess(fen);
  const startMat = getMaterial(c).score * moverSign;
  let lastMove = null;
  let mateIn = null;
  let firstMove = null;
  let firstCapture = null;
  let oppCapture = null;
  for (let i = 0; i < Math.min(pv.length, 6); i++) {
    const m = safeMove(c, pv[i]);
    if (!m) break;
    if (i === 0) firstMove = m;
    if (m.captured && i % 2 === 0 && !firstCapture) firstCapture = m;
    if (m.captured && i === 1 && !oppCapture) oppCapture = m;
    lastMove = m;
    if (c.isCheckmate()) { mateIn = i + 1; break; }
  }
  const endMat = getMaterial(c).score * moverSign;
  return { delta: endMat - startMat, firstMove, firstCapture, oppCapture, mateIn, lastMove };
}

function moveReasons(fen, uci, pv = []) {
  const c = new Chess(fen);
  const mover = c.turn();
  const sign = mover === 'w' ? 1 : -1;
  const fullMove = Number(fen.split(' ')[5]) || 1;
  const m = safeMove(c, uci);
  if (!m) return { san: '', bullets: [], pvInfo: null };

  const bullets = [];
  const pName = PIECE_NAME[m.piece];

  // 1. Checkmate / forced mate in PV
  const pvInfo = analyzePvMaterial(fen, pv.length ? pv : [uci], sign);
  if (c.isCheckmate()) {
    bullets.push(`Delivers immediate checkmate with the ${pName} on ${m.to}.`);
  } else if (pvInfo.mateIn) {
    const movesToMate = Math.ceil(pvInfo.mateIn / 2);
    bullets.push(`Starts a forced checkmate sequence in ${movesToMate} move${movesToMate === 1 ? '' : 's'}.`);
  } else if (c.inCheck()) {
    bullets.push(`Gives check to the enemy king, seizing the initiative.`);
  }

  // 2. Forks / double attacks
  const fork = detectFork(c, m.to, mover);
  if (fork.length >= 2) {
    bullets.push(`Creates a fork attacking the ${PIECE_NAME[fork[0].type]} on ${fork[0].sq} and ${PIECE_NAME[fork[1].type]} on ${fork[1].sq}.`);
  }

  // 3. Castling / king safety
  if (m.flags.includes('k')) bullets.push('Castles kingside, tucking the king to safety and connecting the rook.');
  else if (m.flags.includes('q')) bullets.push('Castles queenside, safeguarding the king and activating the d-file rook.');

  // 4. Promotion
  if (m.promotion) bullets.push(`Promotes the pawn to a ${PIECE_NAME[m.promotion]}, creating decisive material.`);

  // 5. Captures & material gain
  if (m.captured) {
    const capName = PIECE_NAME[m.captured];
    if (pvInfo.delta >= 2) bullets.push(`Captures the ${capName} on ${m.to} and wins material (+${pvInfo.delta} in the line).`);
    else if (m.captured === 'q' && m.piece === 'q') bullets.push('Trades queens, simplifying the position.');
    else bullets.push(`Captures the ${capName} on ${m.to} to improve the structure or gain tempo.`);
  } else if (pvInfo.delta >= 2) {
    bullets.push(`Sets up a concrete tactical win of about +${pvInfo.delta} points of material.`);
  }

  // 6. Opening development / center control
  if (fullMove <= 12) {
    if ((m.piece === 'n' || m.piece === 'b') && (m.from.endsWith('1') || m.from.endsWith('8'))) {
      bullets.push(`Develops the ${pName} off the back rank toward active central squares.`);
    }
    if (m.piece === 'p' && CENTER.has(m.to)) {
      bullets.push(`Stakes a claim in the center on ${m.to}, opening lines for bishops and queen.`);
    }
  }

  // 7. Centralization & piece activity
  if (bullets.length < 2 && m.piece !== 'p' && CENTER.has(m.to)) {
    bullets.push(`Centralizes the ${pName} on ${m.to}, maximizing its scope.`);
  } else if (bullets.length < 2 && m.piece === 'r' && (m.to[0] === 'd' || m.to[0] === 'e' || m.to[0] === 'c')) {
    bullets.push(`Activates the rook on the ${m.to[0]}-file.`);
  } else if (bullets.length < 2 && m.piece === 'p' && EXT_CENTER.has(m.to)) {
    bullets.push(`Supports central space and controls key squares.`);
  }

  // 8. Safety check: does opponent have an immediate dangerous reply in PV?
  if (bullets.length === 0) {
    bullets.push(`Improves piece coordination and preserves flexibility for the next phase.`);
  }

  return { san: m.san, bullets: bullets.slice(0, 3), pvInfo };
}

/**
 * Explain a position or compare a played move against Stockfish's best move.
 * Returns { mode: 'compare' | 'live', tone, headline, summary, playedBullets, bestBullets, bestSan, playedSan, evalSwing }
 */
export function buildCoachAnalysis({ fenBefore, bestUci, bestPv = [], playedMove = null, playedCls = null, evalBefore = null, evalAfter = null, bestEval = null }) {
  const cBefore = new Chess(fenBefore);
  const side = cBefore.turn() === 'w' ? 'White' : 'Black';
  const sign = cBefore.turn() === 'w' ? 1 : -1;
  const bestInfo = moveReasons(fenBefore, bestUci, bestPv);

  // Compare mode: user just stepped onto a reviewed mistake / inaccuracy / blunder (or any reviewed move)
  if (playedMove && playedCls && ['blunder', 'mistake', 'inaccuracy'].includes(playedCls) && bestUci && (playedMove.from + playedMove.to + (playedMove.promotion || '')) !== bestUci) {
    const playedUci = playedMove.from + playedMove.to + (playedMove.promotion || '');
    const playedC = new Chess(fenBefore);
    const pm = safeMove(playedC, playedUci);
    const cpLoss = evalBefore != null && evalAfter != null ? Math.max(0, sign * (evalBefore - evalAfter)) : null;
    const lossStr = cpLoss != null ? `−${(cpLoss / 100).toFixed(2)}` : '';

    // Check if the played move hangs the moved piece or falls into mate
    const problems = [];
    if (playedC.inCheck()) {
      // rare unless opponent is in check, skip
    }
    if (pm && typeof playedC.attackers === 'function') {
      const enemy = playedC.turn();
      const attackers = playedC.attackers(pm.to, enemy);
      const defenders = playedC.attackers(pm.to, cBefore.turn());
      if (attackers.length > 0 && defenders.length === 0 && PIECE_VAL[pm.piece] >= 3) {
        problems.push(`Leaves the ${PIECE_NAME[pm.piece]} on ${pm.to} undefended and attacked.`);
      } else if (attackers.some((sq) => PIECE_VAL[playedC.get(sq)?.type] < PIECE_VAL[pm.piece])) {
        problems.push(`Allows a lower-value piece to attack the ${PIECE_NAME[pm.piece]} on ${pm.to}.`);
      }
    }
    if (evalAfter != null && sign * evalAfter <= -8500) {
      problems.push(`Walks into a forced checkmate sequence!`);
    } else if (cpLoss != null && cpLoss >= 300) {
      problems.push(`Swings the game decisively (${lossStr} evaluation) in the opponent's favor.`);
    } else if (cpLoss != null && cpLoss >= 120) {
      problems.push(`Gives up a clear edge (${lossStr} evaluation) compared to the best move.`);
    } else if (cpLoss != null) {
      problems.push(`Slightly inaccurate (${lossStr} eval), giving the opponent easier counterplay.`);
    }

    const tone = playedCls === 'blunder' ? 'bad' : playedCls === 'mistake' ? 'warn' : 'info';
    const headline = playedCls === 'blunder'
      ? `Blunder! Should have played ${bestInfo.san}`
      : playedCls === 'mistake'
        ? `Mistake — ${bestInfo.san} was much stronger`
        : `Better option: ${bestInfo.san}`;

    const summary = `Instead of ${playedMove.san}, ${side} should have played ${bestInfo.san}. Watch the second board below to see how ${bestInfo.san} unfolds.`;
    return {
      mode: 'compare',
      tone,
      headline,
      summary,
      playedSan: playedMove.san,
      bestSan: bestInfo.san,
      problems: problems.slice(0, 2),
      bestBullets: bestInfo.bullets,
      lossStr,
    };
  }

  // Live / positive mode: explain why Stockfish recommends this move right now
  if (!bestUci) return null;
  let tone = 'good';
  let headline = `${side}'s best move is ${bestInfo.san}`;
  let summary = `Here's why Stockfish favors ${bestInfo.san} in this position.`;
  if (playedCls === 'brilliant') {
    tone = 'brilliant';
    headline = `Brilliant move! ${playedMove.san}`;
    summary = `Outstanding tactic — a creative sacrifice that works out strongly for ${side}.`;
  } else if (playedCls === 'great') {
    tone = 'great';
    headline = `Great find: ${playedMove.san}`;
    summary = `The only move that maintains control in a razor-sharp position.`;
  } else if (playedCls === 'best' && playedMove) {
    tone = 'good';
    headline = `Best move played: ${playedMove.san}`;
    summary = `You matched Stockfish's #1 choice. Step through the What-If board to explore the continuation.`;
  } else if (bestEval != null && Math.abs(bestEval) >= 9000) {
    tone = 'brilliant';
    headline = `Winning sequence: ${bestInfo.san}`;
  }

  return {
    mode: 'live',
    tone,
    headline,
    summary,
    bestSan: bestInfo.san,
    problems: [],
    bestBullets: bestInfo.bullets,
    lossStr: '',
  };
}
