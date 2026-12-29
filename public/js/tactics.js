// Advanced Tactical & Strategic Motif Engine + Pro / Pro Max AI Coach Report Generator.
import { Chess } from '/vendor/chess.js';

const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const FILES = 'abcdefgh';
const PIECE_NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

function sqCoords(sq) {
  return { f: FILES.indexOf(sq[0]), r: Number(sq[1]) - 1 };
}

function toSq(f, r) {
  if (f < 0 || f > 7 || r < 0 || r > 7) return null;
  return FILES[f] + (r + 1);
}

function kingZoneSquares(chess, color) {
  const board = chess.board();
  let kf = -1, kr = -1;
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = board[7 - r][f];
      if (p && p.type === 'k' && p.color === color) { kf = f; kr = r; }
    }
  }
  if (kf < 0) return [];
  const out = [];
  for (let df = -1; df <= 1; df++) {
    for (let dr = -1; dr <= 1; dr++) {
      if (!df && !dr) continue;
      const s = toSq(kf + df, kr + dr);
      if (s) out.push(s);
    }
  }
  return out;
}

function isPassedPawn(chess, sq, color) {
  const { f, r } = sqCoords(sq);
  const dir = color === 'w' ? 1 : -1;
  const opp = color === 'w' ? 'b' : 'w';
  for (let rr = r + dir; rr >= 0 && rr <= 7; rr += dir) {
    for (let df = -1; df <= 1; df++) {
      const s = toSq(f + df, rr);
      if (!s) continue;
      const p = chess.get(s);
      if (p && p.type === 'p' && p.color === opp) return false;
    }
  }
  return true;
}

function detectForkOrDoubleAttack(chessAfter, movedSq, mover) {
  const opp = mover === 'w' ? 'b' : 'w';
  const piece = chessAfter.get(movedSq);
  if (!piece || piece.color !== mover) return null;
  const attacks = chessAfter.moves({ square: movedSq, verbose: true });
  const targets = new Map();
  for (const mv of attacks) {
    if (!mv.captured) continue;
    const tp = chessAfter.get(mv.to);
    if (tp && tp.color === opp) targets.set(mv.to, tp);
  }
  // Also check if moved piece gives check (king attack counts as a fork target)
  const givingCheck = chessAfter.inCheck();
  if (givingCheck && targets.size >= 1) {
    const bestTarget = [...targets.values()].sort((a, b) => VAL[b.type] - VAL[a.type])[0];
    if (VAL[bestTarget.type] >= 3) {
      return { id: 'fork', label: 'Fork (Check)', detail: `Checks the king while attacking the ${PIECE_NAMES[bestTarget.type]}.` };
    }
  }
  if (targets.size >= 2) {
    const high = [...targets.values()].filter((p) => VAL[p.type] >= 3);
    if (high.length >= 2) {
      return { id: 'fork', label: 'Double Attack', detail: `Attacks the ${PIECE_NAMES[high[0].type]} and ${PIECE_NAMES[high[1].type]} simultaneously.` };
    }
  }
  return null;
}

function detectPinOrSkewer(chessAfter, mover) {
  const opp = mover === 'w' ? 'b' : 'w';
  const dirs = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [1, 1], [1, -1], [-1, 1], [-1, -1],
  ];
  const board = chessAfter.board();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = board[7 - r][f];
      if (!p || p.color !== mover || !['b', 'r', 'q'].includes(p.type)) continue;
      for (const [df, dr] of dirs) {
        const isDiag = df !== 0 && dr !== 0;
        if (p.type === 'b' && !isDiag) continue;
        if (p.type === 'r' && isDiag) continue;
        const hits = [];
        for (let step = 1; step < 8; step++) {
          const s = toSq(f + df * step, r + dr * step);
          if (!s) break;
          const q = chessAfter.get(s);
          if (!q) continue;
          if (q.color === mover) break;
          hits.push({ sq: s, piece: q });
          if (hits.length === 2) break;
        }
        if (hits.length === 2) {
          const [first, second] = hits;
          if (second.piece.type === 'k' && VAL[first.piece.type] >= 3) {
            return { id: 'pin', label: 'Absolute Pin', detail: `Pins the ${PIECE_NAMES[first.piece.type]} on ${first.sq} to the king.` };
          }
          if (first.piece.type === 'k' && VAL[second.piece.type] >= 5) {
            return { id: 'skewer', label: 'Skewer', detail: `Skewers the king to win the ${PIECE_NAMES[second.piece.type]} on ${second.sq}.` };
          }
          if (second.piece.type === 'q' && ['n', 'b', 'r'].includes(first.piece.type)) {
            return { id: 'pin', label: 'Queen Pin', detail: `Pins the ${PIECE_NAMES[first.piece.type]} on ${first.sq} against the queen.` };
          }
        }
      }
    }
  }
  return null;
}

function findUndefendedTargets(chess, color) {
  const opp = color === 'w' ? 'b' : 'w';
  const board = chess.board();
  const list = [];
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = board[7 - r][f];
      if (!p || p.color !== color || p.type === 'p' || p.type === 'k') continue;
      const sq = toSq(f, r);
      const attacked = chess.isAttacked ? chess.isAttacked(sq, opp) : false;
      const defended = chess.isAttacked ? chess.isAttacked(sq, color) : true;
      if (attacked && !defended) list.push({ sq, type: p.type });
    }
  }
  return list.sort((a, b) => VAL[b.type] - VAL[a.type]);
}

function countKingRingAttackers(chess, defenderColor) {
  const attackerColor = defenderColor === 'w' ? 'b' : 'w';
  if (!chess.isAttacked) return 0;
  return kingZoneSquares(chess, defenderColor).filter((sq) => chess.isAttacked(sq, attackerColor)).length;
}

/**
 * Inspects a single played move and returns tactical/strategic motif tags.
 * Returns array of { id, label, severity: 'pos'|'neg'|'info', detail }
 */
export function detectMoveMotifs({ prevFen, afterFen, move, mover, evalBeforeWhite, evalAfterWhite, bestUci, dropWp, cls }) {
  const motifs = [];
  const sign = mover === 'w' ? 1 : -1;
  const opp = mover === 'w' ? 'b' : 'w';
  const eb = sign * (evalBeforeWhite ?? 0);
  const ea = sign * (evalAfterWhite ?? 0);

  let afterChess;
  let prevChess;
  try {
    prevChess = new Chess(prevFen);
    afterChess = new Chess(afterFen);
  } catch {
    return motifs;
  }

  // 1. Missed mate / Found mate
  if (eb >= 9000 && ea < 9000) {
    motifs.push({ id: 'missed-mate', label: 'Missed Mate', severity: 'neg', detail: 'There was a forced checkmate available on this turn.' });
  } else if (ea >= 9000 && eb < 9000) {
    motifs.push({ id: 'found-mate', label: 'Forced Mate', severity: 'pos', detail: 'Locks in a forced checkmate sequence.' });
  } else if (ea <= -9000 && eb > -9000) {
    motifs.push({ id: 'allowed-mate', label: 'Allowed Mate', severity: 'neg', detail: 'Allows a forced checkmate for your opponent.' });
  }

  // 2. Forks / Double attacks
  const fork = detectForkOrDoubleAttack(afterChess, move.to, mover);
  if (fork && ['best', 'great', 'brilliant', 'excellent', 'good'].includes(cls)) {
    motifs.push({ ...fork, severity: 'pos' });
  }

  // 3. Pins / Skewers
  const pin = detectPinOrSkewer(afterChess, mover);
  if (pin && ['best', 'great', 'brilliant'].includes(cls)) {
    motifs.push({ ...pin, severity: 'pos' });
  }

  // 4. Hanging / En prise piece left by mistake
  if (['inaccuracy', 'mistake', 'blunder'].includes(cls)) {
    const hanging = findUndefendedTargets(afterChess, mover);
    if (hanging.length) {
      motifs.push({
        id: 'hanging',
        label: 'Hanging Piece',
        severity: 'neg',
        detail: `Leaves the ${PIECE_NAMES[hanging[0].type]} on ${hanging[0].sq} undefended and vulnerable.`,
      });
    }
  }

  // 5. Missed tactical shot when best move was a capture or check
  if (['mistake', 'blunder'].includes(cls) && bestUci) {
    try {
      const alt = new Chess(prevFen);
      const bm = alt.move({ from: bestUci.slice(0, 2), to: bestUci.slice(2, 4), promotion: bestUci[4] });
      if (bm && (bm.captured || bm.san.includes('+') || bm.san.includes('#'))) {
        const bestFork = detectForkOrDoubleAttack(alt, bm.to, mover);
        if (bestFork) {
          motifs.push({ id: 'missed-tactic', label: 'Missed Fork', severity: 'neg', detail: `Playing ${bm.san} would have set up a ${bestFork.label.toLowerCase()}.` });
        } else if (bm.captured && VAL[bm.captured] >= 3) {
          motifs.push({ id: 'missed-capture', label: 'Missed Win', severity: 'neg', detail: `Missed winning the ${PIECE_NAMES[bm.captured]} with ${bm.san}.` });
        }
      }
    } catch { /* ignore */ }
  }

  // 6. King safety attack pressure
  const kBefore = countKingRingAttackers(prevChess, opp);
  const kAfter = countKingRingAttackers(afterChess, opp);
  if (kAfter >= kBefore + 2 && kAfter >= 3 && !['blunder', 'mistake'].includes(cls)) {
    motifs.push({ id: 'king-attack', label: 'King Attack', severity: 'pos', detail: 'Intensifies attacking pressure around the enemy king.' });
  }

  // 7. Passed pawn advancement
  const movedPiece = afterChess.get(move.to);
  if (movedPiece && movedPiece.type === 'p' && isPassedPawn(afterChess, move.to, mover)) {
    const rank = Number(move.to[1]);
    const advanced = mover === 'w' ? rank >= 5 : rank <= 4;
    if (advanced && dropWp < 6) {
      motifs.push({ id: 'passed-pawn', label: 'Passed Pawn', severity: 'pos', detail: `Advances a dangerous passed pawn to ${move.to}.` });
    }
  }

  return motifs.slice(0, 3);
}

/**
 * Computes Multi-PV sharpness and forced-move index for a position.
 * Higher sharpness = huge gap between top moves (narrow tactical tightrope).
 */
export function computeSharpness(lines, fen) {
  if (!lines || lines.length < 2) return { score: 0, label: 'Calm', gapCp: 0, forced: false };
  const stm = fen.split(' ')[1];
  const norm = (l) => {
    const v = l.mate !== undefined ? (l.mate > 0 ? 10000 - l.mate : -10000 - l.mate) : (l.cp ?? 0);
    return stm === 'w' ? v : v; // already side-to-move POV
  };
  const s1 = norm(lines[0]);
  const s2 = norm(lines[1]);
  const gapCp = Math.max(0, Math.abs(s1 - s2));
  const forced = gapCp >= 220;
  const spread = lines.length >= 3 ? Math.abs(s1 - norm(lines[2])) : gapCp;
  const score = Math.max(0, Math.min(100, Math.round(spread / 4.2)));
  const label = score >= 75 ? 'Razor Sharp' : score >= 45 ? 'Tactical' : score >= 20 ? 'Dynamic' : 'Positional';
  return { score, label, gapCp, forced };
}

/**
 * Generates a structured AI Coach Report for Pro & Pro Max tiers.
 */
export function buildCoachReport({
  planId,
  moves,
  cls,
  evals,
  acc,
  cpLosses,
  phaseAcc,
  motifsByPly,
  sharpnessByPly,
  openingName,
  firstOutOfBookPly,
  headers,
  recheckCount,
  threatFindings,
}) {
  const isMax = planId === 'promax';
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  const wAcc = avg(acc.w);
  const bAcc = avg(acc.b);
  const focusColor = wAcc == null ? 'b' : bAcc == null ? 'w' : (Math.abs(wAcc - bAcc) < 1 ? 'w' : (wAcc < bAcc ? 'w' : 'b'));
  const focusName = headers?.[focusColor === 'w' ? 'White' : 'Black'] || (focusColor === 'w' ? 'White' : 'Black');

  // Detect collapse streaks (2+ mistakes/blunders within 6 plies for same player)
  const collapses = [];
  ['w', 'b'].forEach((side) => {
    const badPlies = [];
    for (let i = 1; i <= moves.length; i++) {
      const mColor = i % 2 === 1 ? 'w' : 'b';
      if (mColor === side && ['mistake', 'blunder'].includes(cls[i])) badPlies.push(i);
    }
    for (let j = 0; j < badPlies.length - 1; j++) {
      if (badPlies[j + 1] - badPlies[j] <= 6) {
        collapses.push({ side, fromPly: badPlies[j], toPly: badPlies[j + 1] });
        break;
      }
    }
  });

  // Count motif frequencies
  const negMotifs = {};
  const posMotifs = {};
  Object.values(motifsByPly || {}).forEach((list) => {
    for (const mo of list) {
      const bag = mo.severity === 'neg' ? negMotifs : posMotifs;
      bag[mo.label] = (bag[mo.label] || 0) + 1;
    }
  });

  const topNeg = Object.entries(negMotifs).sort((a, b) => b[1] - a[1]);
  const topPos = Object.entries(posMotifs).sort((a, b) => b[1] - a[1]);

  // Consistency score (lower std dev of centipawn loss = higher consistency)
  const calcConsistency = (losses) => {
    if (!losses.length) return 100;
    const mean = avg(losses);
    const variance = avg(losses.map((x) => (x - mean) ** 2));
    const std = Math.sqrt(variance);
    return Math.max(25, Math.min(99, Math.round(100 - std / 2.8)));
  };

  // Sharpness profile
  const sharpValues = Object.values(sharpnessByPly || {}).map((s) => s.score).filter((x) => x > 0);
  const avgSharp = sharpValues.length ? Math.round(avg(sharpValues)) : 0;
  const forcedCount = Object.values(sharpnessByPly || {}).filter((s) => s.forced).length;

  // Build strengths & leaks narrative
  const strengths = [];
  const leaks = [];

  const wPh = {
    op: avg(phaseAcc.opening.w),
    mg: avg(phaseAcc.middlegame.w),
    eg: avg(phaseAcc.endgame.w),
  };
  const bPh = {
    op: avg(phaseAcc.opening.b),
    mg: avg(phaseAcc.middlegame.b),
    eg: avg(phaseAcc.endgame.b),
  };
  const ph = focusColor === 'w' ? wPh : bPh;

  const phPairs = [['Opening', ph.op], ['Middlegame', ph.mg], ['Endgame', ph.eg]].filter((x) => x[1] != null);
  if (phPairs.length) {
    phPairs.sort((a, b) => b[1] - a[1]);
    strengths.push(`Strongest phase for ${focusName}: <b>${phPairs[0][0]}</b> (${Math.round(phPairs[0][1])}% accuracy).`);
    if (phPairs.length >= 2 && phPairs[phPairs.length - 1][1] < 80) {
      leaks.push(`Primary leak for ${focusName}: <b>${phPairs[phPairs.length - 1][0]}</b> (${Math.round(phPairs[phPairs.length - 1][1])}% accuracy).`);
    }
  }
  if (topPos.length) {
    strengths.push(`Tactical bright spots: found <b>${topPos[0][1]}× ${topPos[0][0]}</b>${topPos[1] ? ` and <b>${topPos[1][1]}× ${topPos[1][0]}</b>` : ''}.`);
  }
  if (topNeg.length) {
    leaks.push(`Recurring blunder pattern: <b>${topNeg[0][1]}× ${topNeg[0][0]}</b>${topNeg[1] ? `, plus ${topNeg[1][1]}× ${topNeg[1][0]}` : ''}.`);
  }
  if (collapses.length) {
    const c = collapses[0];
    leaks.push(`Momentum swing alert: back-to-back errors for ${c.side === 'w' ? 'White' : 'Black'} around moves ${Math.ceil(c.fromPly / 2)}–${Math.ceil(c.toPly / 2)}.`);
  }
  if (firstOutOfBookPly && openingName) {
    strengths.push(`Followed <b>${openingName}</b> theory until move ${Math.ceil(firstOutOfBookPly / 2)}.`);
  }

  // Custom study drills (Pro Max prioritizes worst + sharpest positions)
  const drills = [];
  if (isMax) {
    for (let i = 1; i <= moves.length; i++) {
      if (['blunder', 'mistake'].includes(cls[i])) {
        const sh = sharpnessByPly?.[i - 1]?.score || 0;
        const drop = Math.abs((evals[i - 1] ?? 0) - (evals[i] ?? 0));
        drills.push({
          ply: i,
          san: moves[i - 1].san,
          mover: i % 2 === 1 ? 'w' : 'b',
          priority: Math.round(drop / 10 + sh * 0.8),
          reason: (motifsByPly?.[i] || [])[0]?.label || (sh >= 50 ? 'Sharp Tactical Miss' : 'Critical Swing'),
        });
      }
    }
    drills.sort((a, b) => b.priority - a.priority);
  }

  return {
    isMax,
    focusName,
    consistency: {
      w: calcConsistency(cpLosses.w),
      b: calcConsistency(cpLosses.b),
    },
    sharpness: { avg: avgSharp, forcedCount },
    recheckCount: recheckCount || 0,
    threatCount: threatFindings?.length || 0,
    collapses,
    strengths: strengths.slice(0, isMax ? 4 : 2),
    leaks: leaks.slice(0, isMax ? 4 : 2),
    topNeg: topNeg.slice(0, 4),
    topPos: topPos.slice(0, 4),
    drills: drills.slice(0, 5),
    recommendation: leaks.length
      ? (topNeg[0]?.[0] === 'Hanging Piece'
        ? 'Before moving, run a 2-second blunder check for undefended pieces on the board.'
        : topNeg[0]?.[0] === 'Missed Mate'
          ? 'Practice forcing-move calculation: checks, captures, and threats first.'
          : topNeg[0]?.[0] === 'Missed Fork'
            ? 'Drill 10 minutes of double-attack puzzles daily to sharpen tactical vision.'
            : 'Review the prioritized drills below and replay each turning point before looking at the engine line.')
      : 'Very disciplined game! Study the sharp positions to push your conversion even higher.',
  };
}
