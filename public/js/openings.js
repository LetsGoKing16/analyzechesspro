// Curated opening book (ECO code + name) and classic master sample games for instant analysis.

const RAW_OPENINGS = [
  // King's Pawn (1. e4)
  ['B00', 'King\'s Pawn Opening', 'e4'],
  ['B01', 'Scandinavian Defense', 'e4 d5'],
  ['B01', 'Scandinavian Defense, Modern', 'e4 d5 exd5 Nf6'],
  ['B01', 'Scandinavian Defense, Main Line', 'e4 d5 exd5 Qxd5 Nc3 Qa5'],
  ['B02', 'Alekhine\'s Defense', 'e4 Nf6'],
  ['B06', 'Modern Defense', 'e4 g6'],
  ['B07', 'Pirc Defense', 'e4 d6 d4 Nf6'],
  ['B10', 'Caro-Kann Defense', 'e4 c6'],
  ['B12', 'Caro-Kann, Advance Variation', 'e4 c6 d4 d5 e5'],
  ['B13', 'Caro-Kann, Exchange Variation', 'e4 c6 d4 d5 exd5 cxd5'],
  ['B14', 'Caro-Kann, Panov Attack', 'e4 c6 d4 d5 exd5 cxd5 c4'],
  ['B15', 'Caro-Kann, Tartakower', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6'],
  ['B18', 'Caro-Kann, Classical Variation', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5'],
  ['B20', 'Sicilian Defense', 'e4 c5'],
  ['B21', 'Sicilian, Smith-Morra Gambit', 'e4 c5 d4 cxd4 c3'],
  ['B22', 'Sicilian, Alapin Variation', 'e4 c5 c3'],
  ['B23', 'Sicilian, Closed', 'e4 c5 Nc3'],
  ['B27', 'Sicilian, Hyperaccelerated Dragon', 'e4 c5 Nf3 g6'],
  ['B30', 'Sicilian, Rossolimo Attack', 'e4 c5 Nf3 Nc6 Bb5'],
  ['B33', 'Sicilian, Sveshnikov Variation', 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5'],
  ['B40', 'Sicilian, Pin/French Variation', 'e4 c5 Nf3 e6'],
  ['B41', 'Sicilian, Kan Variation', 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6'],
  ['B44', 'Sicilian, Taimanov Variation', 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6'],
  ['B50', 'Sicilian Defense, Open', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3'],
  ['B51', 'Sicilian, Moscow Attack', 'e4 c5 Nf3 d6 Bb5+'],
  ['B60', 'Sicilian, Richter-Rauzer', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6 Bg5'],
  ['B70', 'Sicilian, Dragon Variation', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6'],
  ['B76', 'Sicilian Dragon, Yugoslav Attack', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3'],
  ['B80', 'Sicilian, Scheveningen Variation', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6'],
  ['B90', 'Sicilian, Najdorf Variation', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6'],
  ['B92', 'Sicilian Najdorf, Opocensky', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2'],
  ['B96', 'Sicilian Najdorf, 6.Bg5', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bg5'],
  ['B97', 'Sicilian Najdorf, Poisoned Pawn', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bg5 e6 f4 Qb6'],
  ['C00', 'French Defense', 'e4 e6'],
  ['C01', 'French, Exchange Variation', 'e4 e6 d4 d5 exd5 exd5'],
  ['C02', 'French, Advance Variation', 'e4 e6 d4 d5 e5'],
  ['C03', 'French, Tarrasch Variation', 'e4 e6 d4 d5 Nd2'],
  ['C11', 'French, Classical Variation', 'e4 e6 d4 d5 Nc3 Nf6'],
  ['C15', 'French, Winawer Variation', 'e4 e6 d4 d5 Nc3 Bb4'],
  ['C20', 'King\'s Pawn Game', 'e4 e5'],
  ['C21', 'Danish Gambit', 'e4 e5 d4 exd4 c3'],
  ['C23', 'Bishop\'s Opening', 'e4 e5 Bc4'],
  ['C25', 'Vienna Game', 'e4 e5 Nc3'],
  ['C29', 'Vienna Gambit', 'e4 e5 Nc3 Nf6 f4'],
  ['C30', 'King\'s Gambit', 'e4 e5 f4'],
  ['C33', 'King\'s Gambit Accepted', 'e4 e5 f4 exf4'],
  ['C40', 'King\'s Knight Opening', 'e4 e5 Nf3'],
  ['C41', 'Philidor Defense', 'e4 e5 Nf3 d6'],
  ['C42', 'Petrov\'s Defense', 'e4 e5 Nf3 Nf6'],
  ['C44', 'Scotch Game', 'e4 e5 Nf3 Nc6 d4'],
  ['C45', 'Scotch Game, Main Line', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4'],
  ['C46', 'Three Knights Opening', 'e4 e5 Nf3 Nc6 Nc3'],
  ['C47', 'Four Knights Game', 'e4 e5 Nf3 Nc6 Nc3 Nf6'],
  ['C50', 'Italian Game', 'e4 e5 Nf3 Nc6 Bc4'],
  ['C51', 'Evans Gambit', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4'],
  ['C53', 'Italian Game, Giuoco Piano', 'e4 e5 Nf3 Nc6 Bc4 Bc5'],
  ['C54', 'Giuoco Pianissimo', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3'],
  ['C55', 'Two Knights Defense', 'e4 e5 Nf3 Nc6 Bc4 Nf6'],
  ['C57', 'Fried Liver Attack', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7'],
  ['C60', 'Ruy Lopez (Spanish Opening)', 'e4 e5 Nf3 Nc6 Bb5'],
  ['C63', 'Ruy Lopez, Schliemann Defense', 'e4 e5 Nf3 Nc6 Bb5 f5'],
  ['C65', 'Ruy Lopez, Berlin Defense', 'e4 e5 Nf3 Nc6 Bb5 Nf6'],
  ['C68', 'Ruy Lopez, Exchange Variation', 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6'],
  ['C70', 'Ruy Lopez, Morphy Defense', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4'],
  ['C78', 'Ruy Lopez, Archangel/Moller', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O'],
  ['C80', 'Ruy Lopez, Open Variation', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4'],
  ['C88', 'Ruy Lopez, Closed', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O'],
  ['C89', 'Ruy Lopez, Marshall Attack', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5'],
  // Queen's Pawn (1. d4)
  ['A40', 'Queen\'s Pawn Opening', 'd4'],
  ['A45', 'Trompowsky Attack', 'd4 Nf6 Bg5'],
  ['A52', 'Budapest Gambit', 'd4 Nf6 c4 e5'],
  ['A57', 'Benko Gambit', 'd4 Nf6 c4 c5 d5 b5'],
  ['A60', 'Benoni Defense', 'd4 Nf6 c4 c5 d5'],
  ['A80', 'Dutch Defense', 'd4 f5'],
  ['D00', 'Queen\'s Pawn Game', 'd4 d5'],
  ['D02', 'London System', 'd4 d5 Bf4'],
  ['D02', 'London System, Classical', 'd4 d5 Nf3 Nf6 Bf4'],
  ['D06', 'Queen\'s Gambit', 'd4 d5 c4'],
  ['D07', 'Queen\'s Gambit, Chigorin Defense', 'd4 d5 c4 Nc6'],
  ['D08', 'Queen\'s Gambit, Albin Countergambit', 'd4 d5 c4 e5'],
  ['D10', 'Slav Defense', 'd4 d5 c4 c6'],
  ['D15', 'Slav Defense, Main Line', 'd4 d5 c4 c6 Nf3 Nf6 Nc3'],
  ['D20', 'Queen\'s Gambit Accepted', 'd4 d5 c4 dxc4'],
  ['D30', 'Queen\'s Gambit Declined', 'd4 d5 c4 e6'],
  ['D35', 'QGD, Exchange Variation', 'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5'],
  ['D37', 'QGD, Three Knights', 'd4 d5 c4 e6 Nc3 Nf6 Nf3'],
  ['D43', 'Semi-Slav Defense', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6'],
  ['D45', 'Semi-Slav, Meran/Botvinnik', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6 e3'],
  ['D53', 'QGD, Bg5 Line', 'd4 d5 c4 e6 Nc3 Nf6 Bg5'],
  ['D70', 'Grünfeld Defense', 'd4 Nf6 c4 g6 Nc3 d5'],
  ['D85', 'Grünfeld, Exchange Variation', 'd4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4'],
  ['E00', 'Catalan Opening', 'd4 Nf6 c4 e6 g3'],
  ['E01', 'Catalan, Main Line', 'd4 Nf6 c4 e6 g3 d5 Bg2'],
  ['E12', 'Queen\'s Indian Defense', 'd4 Nf6 c4 e6 Nf3 b6'],
  ['E15', 'Queen\'s Indian, 4.g3', 'd4 Nf6 c4 e6 Nf3 b6 g3'],
  ['E20', 'Nimzo-Indian Defense', 'd4 Nf6 c4 e6 Nc3 Bb4'],
  ['E32', 'Nimzo-Indian, Classical', 'd4 Nf6 c4 e6 Nc3 Bb4 Qc2'],
  ['E46', 'Nimzo-Indian, Rubinstein', 'd4 Nf6 c4 e6 Nc3 Bb4 e3'],
  ['E60', 'King\'s Indian Defense', 'd4 Nf6 c4 g6'],
  ['E62', 'King\'s Indian, Fianchetto', 'd4 Nf6 c4 g6 Nc3 Bg7 Nf3 d6 g3'],
  ['E70', 'King\'s Indian, Classical', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6'],
  ['E76', 'King\'s Indian, Four Pawns Attack', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4'],
  ['E80', 'King\'s Indian, Sämisch Variation', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3'],
  ['E97', 'King\'s Indian, Mar del Plata', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6'],
  // Flank Openings
  ['A00', 'Polish Opening', 'b4'],
  ['A01', 'Nimzo-Larsen Attack', 'b3'],
  ['A02', 'Bird\'s Opening', 'f4'],
  ['A04', 'Réti Opening', 'Nf3'],
  ['A05', 'King\'s Indian Attack', 'Nf3 Nf6 g3'],
  ['A07', 'King\'s Indian Attack, vs d5', 'Nf3 d5 g3'],
  ['A10', 'English Opening', 'c4'],
  ['A15', 'English, Anglo-Indian', 'c4 Nf6'],
  ['A20', 'English, Reversed Sicilian', 'c4 e5'],
  ['A28', 'English, Four Knights', 'c4 e5 Nc3 Nf6 Nf3 Nc6'],
  ['A30', 'English, Symmetrical Variation', 'c4 c5'],
];

const BY_LINE = RAW_OPENINGS
  .map(([eco, name, line]) => ({ eco, name, moves: line.split(' ') }))
  .sort((a, b) => b.moves.length - a.moves.length);

/** Return the deepest matching opening { eco, name, ply } for a list of SAN moves, or null. */
export function detectOpening(sanMoves) {
  for (const op of BY_LINE) {
    if (sanMoves.length < op.moves.length) continue;
    let match = true;
    for (let i = 0; i < op.moves.length; i++) {
      if (sanMoves[i] !== op.moves[i]) { match = false; break; }
    }
    if (match) return { eco: op.eco, name: op.name, ply: op.moves.length };
  }
  return null;
}

/** Check if a specific ply (1-based) is inside the known opening book sequence. */
export function isBookPly(sanMoves, ply) {
  if (ply > 14) return false;
  const sub = sanMoves.slice(0, ply);
  return BY_LINE.some((op) => op.moves.length >= ply && sub.every((m, i) => op.moves[i] === m));
}

export const SAMPLE_GAMES = [
  {
    id: 'opera',
    title: 'The Opera Game (1858)',
    players: 'Paul Morphy vs Duke Karl / Count Isouard',
    tag: 'Classic Brilliancy · 17 moves',
    pgn: `[Event "Paris Opera"]
[Site "Paris FRA"]
[Date "1858.11.02"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`,
  },
  {
    id: 'kasparov-topalov',
    title: 'Kasparov\'s Immortal (1999)',
    players: 'Garry Kasparov vs Veselin Topalov',
    tag: 'Legendary Attack · 44 moves',
    pgn: `[Event "Hoogovens"]
[Site "Wijk aan Zee NED"]
[Date "1999.01.20"]
[White "Garry Kasparov"]
[Black "Veselin Topalov"]
[Result "1-0"]

1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Be3 Bg7 5. Qd2 c6 6. f3 b5 7. Nge2 Nbd7 8. Bh6 Bxh6 9. Qxh6 Bb7 10. a3 e5 11. O-O-O Qe7 12. Kb1 a6 13. Nc1 O-O-O 14. Nb3 exd4 15. Rxd4 c5 16. Rd1 Nb6 17. g3 Kb8 18. Na5 Ba8 19. Bh3 d5 20. Qf4+ Ka7 21. Rhe1 d4 22. Nd5 Nbxd5 23. exd5 Qd6 24. Rxd4 cxd4 25. Re7+ Kb6 26. Qxd4+ Kxa5 27. b4+ Ka4 28. Qc3 Qxd5 29. Ra7 Bb7 30. Rxb7 Qc4 31. Qxf6 Kxa3 32. Qxa6+ Kxb4 33. c3+ Kxc3 34. Qa1+ Kd2 35. Qb2+ Kd1 36. Bf1 Rd2 37. Rd7 Rxd7 38. Bxc4 bxc4 39. Qxh8 Rd3 40. Qa8 c3 41. Qa4+ Ke1 42. f4 f5 43. Kc1 Rd2 44. Qa7 1-0`,
  },
  {
    id: 'fischer-century',
    title: 'Game of the Century (1956)',
    players: 'Donald Byrne vs Bobby Fischer (age 13)',
    tag: 'Queen Sacrifice · 41 moves',
    pgn: `[Event "Third Rosenwald Trophy"]
[Site "New York, NY USA"]
[Date "1956.10.17"]
[White "Donald Byrne"]
[Black "Robert James Fischer"]
[Result "0-1"]

1. Nf3 Nf6 2. c4 g6 3. Nc3 Bg7 4. d4 O-O 5. Bf4 d5 6. Qb3 dxc4 7. Qxc4 c6 8. e4 Nbd7 9. Rd1 Nb6 10. Qc5 Bg4 11. Bg5 Na4 12. Qa3 Nxc3 13. bxc3 Nxe4 14. Bxe7 Qb6 15. Bc4 Nxc3 16. Bc5 Rfe8+ 17. Kf1 Be6 18. Bxb6 Bxc4+ 19. Kg1 Ne2+ 20. Kf1 Nxd4+ 21. Kg1 Ne2+ 22. Kf1 Nc3+ 23. Kg1 axb6 24. Qb4 Ra4 25. Qxb6 Nxd1 26. h3 Rxa2 27. Kh2 Nxf2 28. Re1 Rxe1 29. Qd8+ Bf8 30. Nxe1 Bd5 31. Nf3 Ne4 32. Qb8 b5 33. h4 h5 34. Ne5 Kg7 35. Kg1 Bc5+ 36. Kf1 Ng3+ 37. Ke1 Bb4+ 38. Kd1 Bb3+ 39. Kc1 Ne2+ 40. Kb1 Nc3+ 41. Kc1 Rc2# 0-1`,
  },
  {
    id: 'carlsen-karjakin',
    title: 'World Championship Finale (2016)',
    players: 'Magnus Carlsen vs Sergey Karjakin',
    tag: 'World Title · 50 moves',
    pgn: `[Event "World Chess Championship Tiebreak"]
[Site "New York, NY USA"]
[Date "2016.11.30"]
[White "Magnus Carlsen"]
[Black "Sergey Karjakin"]
[Result "1-0"]

1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. f3 e5 6. Nb3 Be7 7. c4 O-O 8. Nc3 a5 9. Be3 a4 10. Nc1 Qa5 11. Qd2 Na6 12. Be2 Nc5 13. O-O Bd7 14. Rb1 Rfc8 15. b4 axb3 16. axb3 Qd8 17. Nd3 Ne6 18. Nb4 Bc6 19. Rfd1 h5 20. Bf1 h4 21. Qf2 Nd7 22. g3 Ra3 23. Bh3 Rca8 24. Nc2 R3a6 25. Nb4 Ra5 26. Nc2 b6 27. Rd2 Qc7 28. Rbd1 Bf8 29. gxh4 Nf4 30. Bxf4 exf4 31. Bxd7 Qxd7 32. Nb4 Ra3 33. Nxc6 Qxc6 34. Nb5 Rxb3 35. Nd4 Qxc4 36. Nxb3 Qxb3 37. Qe2 Be7 38. Kg2 Qe6 39. h5 Ra5 40. hxg6 Qxg6+ 41. Kh1 Rg5 42. Qd3 Qe6 43. Rg2 Rxg2 44. Kxg2 Qa2+ 45. Rd2 Qe6 46. Qd5 Qxd5 47. Rxd5 Kf8 48. Kh3 Ke8 49. Kg4 Kd7 50. Kxf4 1-0`,
  },
  {
    id: 'fried-liver',
    title: 'Quick Tactical Trap Study',
    players: 'Italian Game · Fried Liver Attack',
    tag: 'Tactics · 11 moves',
    pgn: `[Event "Tactical Study"]
[Site "AnalyzeChessPro"]
[Date "2026.01.01"]
[White "Attacker"]
[Black "Defender"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 d5 5. exd5 Nxd5 6. Nxf7 Kxf7 7. Qf3+ Ke6 8. Nc3 Nce7 9. d4 c6 10. Bg5 Kd6 11. dxe5+ 1-0`,
  },
  {
    id: 'immortal',
    title: 'The Immortal Game (1851)',
    players: 'Adolf Anderssen vs Lionel Kieseritzky',
    tag: 'Double Rook + Queen Sac · 23 moves',
    pgn: `[Event "London Exhibition"]
[Site "London ENG"]
[Date "1851.06.21"]
[White "Adolf Anderssen"]
[Black "Lionel Kieseritzky"]
[Result "1-0"]

1. e4 e5 2. f4 exf4 3. Bc4 Qh4+ 4. Kf1 b5 5. Bxb5 Nf6 6. Nf3 Qh6 7. d3 Nh5 8. Nh4 Qg5 9. Nf5 c6 10. g4 Nf6 11. Rg1 cxb5 12. h4 Qg6 13. h5 Qg5 14. Qf3 Ng8 15. Bxf4 Qf6 16. Nc3 Bc5 17. Nd5 Qxb2 18. Bd6 Bxg1 19. e5 Qxa1+ 20. Ke2 Na6 21. Nxg7+ Kd8 22. Qf6+ Nxf6 23. Be7# 1-0`,
  },
  {
    id: 'evergreen',
    title: 'The Evergreen Game (1852)',
    players: 'Adolf Anderssen vs Jean Dufresne',
    tag: 'Evans Gambit Mate · 24 moves',
    pgn: `[Event "Berlin Casual"]
[Site "Berlin GER"]
[Date "1852.01.01"]
[White "Adolf Anderssen"]
[Black "Jean Dufresne"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Ba5 6. d4 exd4 7. O-O d3 8. Qb3 Qf6 9. e5 Qg6 10. Re1 Nge7 11. Ba3 b5 12. Qxb5 Rb8 13. Qa4 Bb6 14. Nbd2 Bb7 15. Ne4 Qf5 16. Bxd3 Qh5 17. Nf6+ gxf6 18. exf6 Rg8 19. Rad1 Qxf3 20. Rxe7+ Nxe7 21. Qxd7+ Kxd7 22. Bf5+ Ke8 23. Bd7+ Kf8 24. Bxe7# 1-0`,
  },
  {
    id: 'spassky72',
    title: 'Fischer vs Spassky Game 6 (1972)',
    players: 'Bobby Fischer vs Boris Spassky',
    tag: 'World Championship · 41 moves',
    pgn: `[Event "World Chess Championship"]
[Site "Reykjavik ISL"]
[Date "1972.07.23"]
[White "Bobby Fischer"]
[Black "Boris Spassky"]
[Result "1-0"]

1. c4 e6 2. Nf3 d5 3. d4 Nf6 4. Nc3 Be7 5. Bg5 O-O 6. e3 h6 7. Bh4 b6 8. cxd5 Nxd5 9. Bxe7 Qxe7 10. Nxd5 exd5 11. Rc1 Be6 12. Qa4 c5 13. Qa3 Rc8 14. Bb5 a6 15. dxc5 bxc5 16. O-O Ra7 17. Be2 Nd7 18. Nd4 Qf8 19. Nxe6 fxe6 20. e4 d4 21. f4 Qe7 22. e5 Rb8 23. Bc4 Kh8 24. Qh3 Nf8 25. b3 a5 26. f5 exf5 27. Rxf5 Nh7 28. Rcf1 Qd8 29. Qg3 Re7 30. h4 Rbb7 31. e6 Rbc7 32. Qe5 Qe8 33. a4 Qd8 34. R1f2 Qe8 35. R2f3 Qd8 36. Bd3 Qe8 37. Qe4 Nf6 38. Rxf6 gxf6 39. Rxf6 Kg8 40. Bc4 Kh8 41. Qf4 1-0`,
  },
  {
    id: 'deepblue',
    title: 'Deep Blue vs Kasparov G6 (1997)',
    players: 'Deep Blue vs Garry Kasparov',
    tag: 'Human vs Machine · 19 moves',
    pgn: `[Event "IBM Rematch Game 6"]
[Site "New York, NY USA"]
[Date "1997.05.11"]
[White "Deep Blue"]
[Black "Garry Kasparov"]
[Result "1-0"]

1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Nd7 5. Ng5 Ngf6 6. Bd3 e6 7. N1f3 h6 8. Nxe6 Qe7 9. O-O fxe6 10. Bg6+ Kd8 11. Bf4 b5 12. a4 Bb7 13. Re1 Nd5 14. Bg3 Kc8 15. axb5 cxb5 16. Qd3 Bc6 17. Bf5 exf5 18. Rxe7 Bxe7 19. c4 1-0`,
  },
];
