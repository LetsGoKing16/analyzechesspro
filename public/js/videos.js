// Curated real YouTube chess videos & actionable Tips & Tricks library.
// All video IDs were fetched live from YouTube search results.

export const VIDEOS = [
  {
    id: '8IlJ3v8I4Z8',
    category: 'Openings',
    level: 'Beginner',
    duration: '8:51',
    author: 'GothamChess',
    title: 'Basic Chess Openings Explained',
    tip: 'Learn the core goals behind the Italian, Ruy Lopez, Sicilian, and Queen\'s Gambit instead of memorizing random traps.',
  },
  {
    id: 'Ao9iOeK_jvU',
    category: 'Fundamentals',
    level: 'All Levels',
    duration: '54:38',
    author: 'John Bartholomew',
    title: 'Chess Fundamentals #1: Undefended Pieces',
    tip: 'Most games under 1800 are decided by hanging pieces — keep everything protected before launching an attack.',
  },
  {
    id: 'MbMslp2WcI0',
    category: 'Tactics',
    level: 'Beginner',
    duration: '6:57',
    author: 'Chess Vibes',
    title: 'Forks, Pins & Skewers Guide',
    tip: 'Train your eyes to scan every check, capture, and threat on every single move.',
  },
  {
    id: 'iBZLU1FXhcI',
    category: 'Checkmates',
    level: 'Beginner',
    duration: '21:46',
    author: 'GothamChess',
    title: '6 Checkmate Patterns You Must Know',
    tip: 'Back-rank mate, smothered mate, and Anastasia\'s mate show up in real games constantly.',
  },
  {
    id: '6IegDENuxU4',
    category: 'Openings',
    level: 'Intermediate',
    duration: '22:41',
    author: 'GothamChess',
    title: 'How To Learn & Study Chess Openings',
    tip: 'Build a small repertoire based on plans and pawn structures so you thrive even when opponents play surprises.',
  },
  {
    id: 'TWJ6751RRis',
    category: 'Fundamentals',
    level: 'Intermediate',
    duration: '51:50',
    author: 'John Bartholomew',
    title: 'Chess Fundamentals #2: Coordination',
    tip: 'Pieces are exponentially stronger when they defend each other and aim at the same target.',
  },
  {
    id: 'YWh0XubB2aY',
    category: 'Endgames',
    level: 'Beginner',
    duration: '1:02:41',
    author: 'Saint Louis Chess Club',
    title: 'The Endgame | Beginner Breakdown',
    tip: 'Activate your king immediately in the endgame — it turns from a liability into a fighting piece.',
  },
  {
    id: 'Qe6L7y3bdjM',
    category: 'Positional',
    level: 'Intermediate',
    duration: '36:52',
    author: 'Daniel Naroditsky',
    title: 'Forcing Positional Weaknesses (Speedrun)',
    tip: 'Notice squares your opponent can no longer guard with a pawn — those outposts win games quietly.',
  },
  {
    id: 'iuNHBypLG_4',
    category: 'Calculation',
    level: 'Advanced',
    duration: '45:00',
    author: 'Daniel Naroditsky',
    title: 'Grandmaster Puzzle Calculation & Tips',
    tip: 'Identify candidate moves first, then calculate the opponent\'s toughest defense instead of hope chess.',
  },
  {
    id: '2KlDixnZMhM',
    category: 'Tactics',
    level: 'Beginner',
    duration: '5:19',
    author: 'ChessKid',
    title: 'The Skewer — Tactical Pattern',
    tip: 'A skewer forces a king or queen to step aside so you win the piece hiding behind it.',
  },
  {
    id: 'PLUu9hXOpLQ',
    category: 'Endgames',
    level: 'Intermediate',
    duration: '44:12',
    author: 'Saint Louis Chess Club',
    title: 'King & Pawn Endgames Breakdown',
    tip: 'Master the rule of the square and opposition — they win countless drawn-looking endgames.',
  },
  {
    id: 'T2X5JLBwuJE',
    category: 'Traps',
    level: 'Intermediate',
    duration: '1:09:51',
    author: 'Eric Rosen',
    title: 'Winning Quickly with Tricks & Traps',
    tip: 'Spot clever tactical ideas without relying on unsound moves — always make sure the trap is safe if declined.',
  },
];

export const TIPS = [
  { tag: 'Thinking Process', title: 'CCT Every Move', body: 'Before moving, scan Checks, Captures, and Threats — for both you AND your opponent.' },
  { tag: 'Blunder Prevention', title: 'LPDO: Loose Pieces Drop Off', body: 'Undefended pieces are magnets for forks and tactics. Fix hanging pieces before attacking.' },
  { tag: 'Opening', title: 'Center, Develop, Castle', body: 'Put a pawn in the center, bring knights/bishops out once each, and castle within 10 moves.' },
  { tag: 'Tactics', title: 'Compare With Your Engine', body: 'Don\'t just see the eval drop — step through the What-If board to understand the opponent\'s refutation.' },
  { tag: 'Middlegame', title: 'Improve Your Worst Piece', body: 'When no tactic jumps out, find your least active piece and reroute it to a stronger square.' },
  { tag: 'Endgame', title: 'Rooks Behind Passed Pawns', body: 'Put your rook behind a passed pawn — yours to push it forward, or the enemy\'s to stop it.' },
  { tag: 'Trades', title: 'Who Benefits From a Trade?', body: 'When up material, trade pieces (not pawns). When down or attacking, keep pieces on the board.' },
  { tag: 'Calculation', title: 'Verify Their Best Reply', body: 'Never assume your opponent will take the bait. Ask: "What is the most annoying move they have?"' },
];

export const CATEGORIES = ['All', 'Openings', 'Fundamentals', 'Tactics', 'Checkmates', 'Positional', 'Endgames', 'Calculation', 'Traps'];

export const ytThumb = (id) => `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
export const ytUrl = (id) => `https://www.youtube.com/watch?v=${id}`;
export const ytEmbed = (id) => `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`;
