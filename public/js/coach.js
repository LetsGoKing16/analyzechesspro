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

/** Find undefended / hanging pieces for a given color on the current board. */
function findHangingPieces(chess, color) {
  const enemy = color === 'w' ? 'b' : 'w';
  const files = 'abcdefgh';
  const hanging = [];
  if (typeof chess.attackers !== 'function') return hanging;
  for (let f = 0; f < 8; f++) {
    for (let r = 1; r <= 8; r++) {
      const sq = files[f] + r;
      const p = chess.get(sq);
      if (!p || p.color !== color || p.type === 'k') continue;
      const attackers = chess.attackers(sq, enemy);
      if (!attackers.length) continue;
      const defenders = chess.attackers(sq, color);
      const minAtt = Math.min(...attackers.map((a) => PIECE_VAL[chess.get(a)?.type] || 1));
      if (defenders.length === 0 || minAtt < PIECE_VAL[p.type]) {
        hanging.push({ sq, type: p.type, val: PIECE_VAL[p.type], undefended: defenders.length === 0 });
      }
    }
  }
  return hanging.sort((a, b) => b.val - a.val);
}

/** Find forcing tactical moves (checks, captures, forks) available right now. */
function findTacticalMoves(chess) {
  const legal = chess.moves({ verbose: true });
  const checks = [];
  const captures = [];
  const forks = [];
  for (const m of legal) {
    if (m.san.includes('#')) return { mates: [m.san], checks: [], captures: [], forks: [] };
    if (m.san.includes('+')) checks.push(m.san);
    if (m.captured && (PIECE_VAL[m.captured] >= PIECE_VAL[m.piece] || PIECE_VAL[m.captured] >= 3)) {
      captures.push(`${m.san} (${PIECE_NAME[m.captured]})`);
    }
    const copy = new Chess(chess.fen());
    copy.move(m);
    const fk = detectFork(copy, m.to, chess.turn());
    if (fk.length >= 2) forks.push(`${m.san} (forks ${PIECE_NAME[fk[0].type]} & ${PIECE_NAME[fk[1].type]})`);
  }
  return { mates: [], checks: checks.slice(0, 4), captures: captures.slice(0, 4), forks: forks.slice(0, 3) };
}

/**
 * Answer a free-form user question about the live board position using Stockfish lines,
 * Game Review context, threat engine output, and real chess.js board analysis.
 */
export function answerCoachQuestion(question, ctx = {}) {
  const q = String(question || '').trim().toLowerCase();
  if (!q) return 'Ask me anything about this position — for example: "What is the best move?", "Any threats?", "What\'s hanging?", or "Who is winning?"';

  const {
    fen,
    lines = [],
    threatSan = null,
    opening = null,
    playedMove = null,
    playedCls = null,
    prevFen = null,
    reviewBestSan = null,
    reviewLossStr = '',
  } = ctx;

  const chess = new Chess(fen);
  const turn = chess.turn();
  const side = turn === 'w' ? 'White' : 'Black';
  const opp = turn === 'w' ? 'Black' : 'White';
  const oppColor = turn === 'w' ? 'b' : 'w';
  const mat = getMaterial(chess).score; // + = White ahead
  const fullMove = Number(fen.split(' ')[5]) || 1;
  const top = lines[0];
  const second = lines[1];
  const topSan = top?.pv?.[0] ? (() => { const c = new Chess(fen); const m = safeMove(c, top.pv[0]); return m ? m.san : ''; })() : '';
  const topCp = top ? (top.mate !== undefined ? (top.mate > 0 ? 10000 - top.mate : -10000 - top.mate) * (turn === 'w' ? 1 : -1) : top.cp * (turn === 'w' ? 1 : -1)) : null;
  const evalLabel = topCp == null ? 'not computed yet' : Math.abs(topCp) >= 9000
    ? `${topCp > 0 ? 'White' : 'Black'} has forced mate in ${Math.max(1, 10000 - Math.abs(topCp))}`
    : `${topCp > 0 ? '+' : ''}${(topCp / 100).toFixed(2)} (${Math.abs(topCp) < 35 ? 'about equal' : topCp > 0 ? 'White is better' : 'Black is better'})`;

  // Game over check
  if (chess.isGameOver()) {
    if (chess.isCheckmate()) return `This game is over — **Checkmate!** ${opp} won.`;
    return `This position is a **draw** (${chess.isStalemate() ? 'stalemate' : chess.isInsufficientMaterial() ? 'insufficient material' : 'draw rule'}).`;
  }

  // 1. Threat / danger questions
  if (/threat|danger|watch out|opponent.*do|opponent.*want|attack.*me/.test(q)) {
    const myHanging = findHangingPieces(chess, turn);
    const parts = [];
    if (threatSan) parts.push(`If you passed your turn right now, ${opp}'s strongest threat would be **${threatSan}**.`);
    else parts.push(`Toggle **⚠ Threat** in the toolbar to draw ${opp}'s exact threat arrow on the board.`);
    if (chess.inCheck()) parts.push(`You are currently **in check** — you must resolve it immediately!`);
    if (myHanging.length) {
      parts.push(`Watch your ${myHanging.slice(0, 2).map((h) => `**${PIECE_NAME[h.type]} on ${h.sq}** (${h.undefended ? 'undefended' : 'attacked by lower piece'})`).join(' and ')}.`);
    } else if (!threatSan && !chess.inCheck()) {
      parts.push(`None of your pieces are currently hanging outright.`);
    }
    return parts.join(' ');
  }

  // 2. Hanging / loose pieces / material
  if (/hang|loose|undefend|blundered|material|pieces|up a|down a|score/.test(q)) {
    const myH = findHangingPieces(chess, turn);
    const oppH = findHangingPieces(chess, oppColor);
    const matTxt = mat === 0 ? 'Material is **completely equal**.' : `**${mat > 0 ? 'White' : 'Black'}** is up **+${Math.abs(mat)}** point${Math.abs(mat) === 1 ? '' : 's'} of material.`;
    const hParts = [matTxt];
    if (myH.length) hParts.push(`${side}'s vulnerable pieces: ${myH.slice(0, 3).map((h) => `**${PIECE_NAME[h.type]} on ${h.sq}**`).join(', ')}.`);
    else hParts.push(`${side} has no hanging pieces right now.`);
    if (oppH.length) hParts.push(`${opp}'s targets you can pressure: ${oppH.slice(0, 3).map((h) => `**${PIECE_NAME[h.type]} on ${h.sq}**`).join(', ')}.`);
    return hParts.join(' ');
  }

  // 3. Why was my last move bad / review comparison
  if (/why.*bad|mistake|blunder|wrong|last move|instead|should i have|what did i miss/.test(q)) {
    if (playedMove && playedCls && ['blunder', 'mistake', 'inaccuracy'].includes(playedCls) && reviewBestSan) {
      const a = buildCoachAnalysis({
        fenBefore: prevFen || fen,
        bestUci: '',
        playedMove,
        playedCls,
      });
      const note = a?.headline || '';
      void note;
      return `**${playedMove.san}** was graded a **${playedCls}**${reviewLossStr ? ` (${reviewLossStr} eval)` : ''}. **${reviewBestSan}** was much better — look at the **What-If board** right below to step through how ${reviewBestSan} works out.`;
    }
    if (playedMove && playedCls === 'best') return `**${playedMove.san}** was actually Stockfish's **#1 best move**! Nothing wrong with it.`;
    if (topSan) return `Run **★ Review Game** to grade every move in the game. Right now, Stockfish's top suggestion for ${side} is **${topSan}**.`;
    return `Run **★ Review Game** first and click any mistake so I can break down exactly what went wrong.`;
  }

  // 4. Second best / alternative move
  if (/second|another|other move|alternative|option|else/.test(q)) {
    if (second?.pv?.[0]) {
      const c2 = new Chess(fen);
      const m2 = safeMove(c2, second.pv[0]);
      if (m2) {
        const info2 = moveReasons(fen, second.pv[0], second.pv);
        return `Besides **${topSan}**, the next best alternative is **${m2.san}**. ${info2.bullets[0] || ''}`.trim();
      }
    }
    return `Switch **Lines** in the right Stockfish panel to **3** or **5** to compare alternative candidate moves!`;
  }

  // 5. Who's winning / evaluation
  if (/win|winning|ahead|better|eval|advantage|losing|draw|equal/.test(q)) {
    const matTxt = mat === 0 ? 'Material is equal' : `${mat > 0 ? 'White' : 'Black'} is up +${Math.abs(mat)} material`;
    return `Current evaluation: **${evalLabel}**. ${matTxt}. ${topSan ? `Top engine move for ${side}: **${topSan}**.` : ''}`.trim();
  }

  // 6. Tactics / forks / checks / captures / attack
  if (/tactic|fork|pin|check|captur|attack|combo|trick|win material/.test(q)) {
    const tac = findTacticalMoves(chess);
    if (tac.mates.length) return `There is an immediate checkmate: **${tac.mates[0]}**!`;
    const list = [];
    if (tac.forks.length) list.push(`**Forks:** ${tac.forks.join(', ')}`);
    if (tac.checks.length) list.push(`**Checks:** ${tac.checks.join(', ')}`);
    if (tac.captures.length) list.push(`**Captures:** ${tac.captures.join(', ')}`);
    if (!list.length) return `No obvious forcing checks or forks jump out right now — focus on improving piece coordination and king safety.${topSan ? ` Stockfish prefers **${topSan}**.` : ''}`;
    return `Forcing ideas for ${side}: ${list.join(' · ')}. ${topSan ? `Strongest overall: **${topSan}**.` : ''}`;
  }

  // 7. King safety / castling
  if (/king|castle|safe/.test(q)) {
    const opPrefix = (/opening|eco/.test(q) && opening?.name) ? `We're in the **${opening.eco} ${opening.name}**. ` : '';
    const legal = chess.moves({ verbose: true });
    const canK = legal.some((m) => m.flags.includes('k'));
    const canQ = legal.some((m) => m.flags.includes('q'));
    if (chess.inCheck()) return `${opPrefix}${side}'s king is currently **in check** — get out of check before anything else!`;
    if (canK || canQ) return `${opPrefix}You can castle right now (${[canK ? '**O-O** (kingside)' : '', canQ ? '**O-O-O** (queenside)' : ''].filter(Boolean).join(' or ')}). Castling tucks your king to safety and connects your rooks.`;
    return `${opPrefix}Castling is not immediately available for ${side} right now. Keep pawns sheltering your king and avoid opening lines straight toward it.`;
  }

  // 8. Opening / plan / strategy / endgame
  if (/opening|eco|name|plan|strategy|idea|should i do|next|endgame|middlegame/.test(q)) {
    const parts = [];
    if (opening && opening.name) parts.push(`We're in the **${opening.eco} ${opening.name}**.`);
    if (fullMove <= 10) parts.push(`Opening priorities: fight for the center, develop knights & bishops once each, and castle early.`);
    else if ((fen.split(' ')[0].match(/[pnbrqPNBRQ]/g) || []).length <= 12) parts.push(`Endgame priorities: activate your king immediately, push passed pawns, and place rooks behind passed pawns.`);
    else parts.push(`Middlegame priorities: improve your least active piece, look for weak enemy squares, and check CCT (Checks, Captures, Threats).`);
    if (topSan) parts.push(`Concrete best move here: **${topSan}**.`);
    return parts.join(' ');
  }

  // 9. Default: explain the best move and why!
  if (topSan && top?.pv) {
    const info = moveReasons(fen, top.pv[0], top.pv);
    const bullets = info.bullets.join(' ');
    return `For ${side}, the best move right now is **${topSan}** (eval: ${evalLabel}). ${bullets} Click **▶ Play** on the What-If board to see how it plays out!`;
  }
  return `Wait a moment for Stockfish 19 to finish analyzing, then ask me about the best move, threats, hanging pieces, or plans!`;
}
