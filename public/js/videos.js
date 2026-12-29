// Curated verified YouTube chess videos, Strategies & Fundamentals, Real-Life Historic Games,
// and an intelligent AI Game Guide Q&A engine for the Learn hub.

export const VIDEOS = [
  // Openings (7)
  { id: '8IlJ3v8I4Z8', category: 'Openings', level: 'Beginner', duration: '8:51', author: 'GothamChess', title: 'Basic Chess Openings Explained', tip: 'Learn the core plans behind the Italian, Ruy Lopez, Sicilian, and Queen\'s Gambit instead of memorizing random traps.' },
  { id: '6IegDENuxU4', category: 'Openings', level: 'Intermediate', duration: '22:41', author: 'GothamChess', title: 'How To Learn & Study Chess Openings', tip: 'Build a small repertoire based on pawn structures and plans so you handle surprises calmly.' },
  { id: 'ECMMct_jnEM', category: 'Openings', level: 'Beginner', duration: '29:39', author: 'GothamChess', title: 'How to Win with the London System', tip: 'A rock-solid d4 setup with consistent piece placement so you reach comfortable middlegames easily.' },
  { id: 'TemLSMDKSMw', category: 'Openings', level: 'Beginner', duration: '25:30', author: 'GothamChess', title: 'The Best Beginner Chess Opening', tip: 'Focus on simple, principled opening setups that control the center and get your king safe quickly.' },
  { id: 'ebfzL_GwiIE', category: 'Openings', level: 'Intermediate', duration: '34:27', author: 'GothamChess', title: 'How to Crush with the Caro-Kann', tip: 'Meet 1. e4 with a solid pawn foundation on c6 and d5 while fighting for long-term endgame edges.' },
  { id: 'qM4e7g2RukI', category: 'Openings', level: 'Intermediate', duration: '9:36', author: 'GothamChess', title: 'The Sicilian Defense in 10 Minutes', tip: 'Fight for an immediate imbalance against 1. e4 by trading your c-pawn for White\'s central d-pawn.' },
  { id: 'xh4sO1ICS_Q', category: 'Openings', level: 'Beginner', duration: '56:39', author: 'Saint Louis Chess Club', title: 'Beginners\' Openings & Tactics', tip: 'GM Varuzhan Akobian breaks down practical opening plans paired with real tactical examples.' },
  // Fundamentals (5)
  { id: 'Ao9iOeK_jvU', category: 'Fundamentals', level: 'All Levels', duration: '54:38', author: 'John Bartholomew', title: 'Chess Fundamentals #1: Undefended Pieces', tip: 'Keep every piece protected — most games below 1800 are decided by hanging pieces.' },
  { id: 'TWJ6751RRis', category: 'Fundamentals', level: 'Intermediate', duration: '51:50', author: 'John Bartholomew', title: 'Chess Fundamentals #2: Coordination', tip: 'Pieces are exponentially stronger when they defend each other and aim at one shared target.' },
  { id: 'I5o2d9slUCM', category: 'Fundamentals', level: 'All Levels', duration: '1:33:13', author: 'John Bartholomew', title: 'Chess Fundamentals #3: Typical Mistakes', tip: 'Spot recurring errors like moving the same piece twice or neglecting king safety before they cost you points.' },
  { id: 'h-JGqEiNs-I', category: 'Fundamentals', level: 'Intermediate', duration: '1:25:15', author: 'John Bartholomew', title: 'Chess Fundamentals #4: Pawn Play', tip: 'Pawns can never move backward — learn how to avoid creating permanent weak squares and holes.' },
  { id: 'nXyJdetptXg', category: 'Fundamentals', level: 'All Levels', duration: '18:51', author: 'Chess Vibes', title: '35 Vital Chess Principles', tip: 'A rapid checklist covering opening, middlegame, and endgame rules you can apply to every game.' },
  // Strategies (4)
  { id: 'u8MKyE9Qt8I', category: 'Strategies', level: 'All Levels', duration: '11:25', author: 'GothamChess', title: 'Chess Tips: How To Make a Plan', tip: 'Use imbalances, pawn breaks, and your worst piece to pick a real plan on every middlegame move.' },
  { id: '74D0PCKYfqU', category: 'Strategies', level: 'Intermediate', duration: '48:49', author: 'Pegasus Chess', title: 'The Complete Pawn Structure Guide', tip: 'Pawn skeletons dictate where pieces belong — understand IQPs, hanging pawns, and Carlsbad chains.' },
  { id: 'A-HTpnOfVcE', category: 'Strategies', level: 'Intermediate', duration: '46:29', author: 'Daniel Naroditsky', title: 'Sideline Strategies & Developing Instincts', tip: 'Learn how to punish unusual setups using central tension and healthy piece activity.' },
  { id: 'enR0ntHVjG8', category: 'Strategies', level: 'Advanced', duration: '49:13', author: 'Saint Louis Chess Club', title: 'Karpov & His Ruy Lopez Strategy', tip: 'GM Ben Finegold explores how world champion Anatoly Karpov squeezed opponents with quiet maneuvers.' },
  // Real-Life Historic Games (6)
  { id: 'Z-2FpiEzeYI', category: 'Real Games', level: 'All Levels', duration: '5:45', author: 'agadmator', title: 'Paul Morphy\'s Opera Game (1858)', tip: 'The textbook example of rapid development, central control, and sacrificing material to open lines against an uncastled king.' },
  { id: 'AaKWUiiEHgA', category: 'Real Games', level: 'All Levels', duration: '7:12', author: 'agadmator', title: 'The Original Immortal Game (1851)', tip: 'Anderssen sacrificed both rooks and his queen to weave a stunning checkmating net with just minor pieces.' },
  { id: 'A82NI_42kgY', category: 'Real Games', level: 'Intermediate', duration: '10:57', author: 'agadmator', title: 'Game of the Century — Bobby Fischer (1956)', tip: 'At age 13, Fischer played 17...Be6!! sacrificing his queen to unleash a devastating windmill attack.' },
  { id: 'uDi6s89ooak', category: 'Real Games', level: 'Advanced', duration: '13:45', author: 'agadmator', title: 'Kasparov\'s Immortal Game (1999)', tip: 'A fearless rook sacrifice on d4 dragged Black\'s king all the way across the board into a mating hunt.' },
  { id: 'lYqx12onV0A', category: 'Real Games', level: 'All Levels', duration: '7:18', author: 'Chess Feed', title: 'Fischer vs Spassky Game 6 (1972)', tip: 'A legendary World Championship masterpiece of positional harmony capped by a stunning kingside breakthrough.' },
  { id: 'C5j6qjyY0MA', category: 'Real Games', level: 'Intermediate', duration: '20:50', author: 'Silicon Road', title: 'Deep Blue vs Kasparov Game 6 (1997)', tip: 'The historic human-vs-computer deciding game showing the devastating power of 8. Nxe6!' },
  // Tactics (5)
  { id: 'MbMslp2WcI0', category: 'Tactics', level: 'Beginner', duration: '6:57', author: 'Chess Vibes', title: 'Forks, Pins & Skewers Guide', tip: 'Train your eyes to scan every check, capture, and threat on every single move.' },
  { id: '2KlDixnZMhM', category: 'Tactics', level: 'Beginner', duration: '5:19', author: 'ChessKid', title: 'The Skewer — Tactical Pattern', tip: 'A skewer forces a king or queen to step aside so you win the piece hiding behind it.' },
  { id: 'UjKCl8AqiLk', category: 'Tactics', level: 'Intermediate', duration: '45:47', author: 'Saint Louis Chess Club', title: 'Introduction to Tactical Motifs', tip: 'Spot recurring tactical combinations — deflection, overloading, back-rank threats, and discovered attacks.' },
  { id: 'kcxBucFaosc', category: 'Tactics', level: 'Beginner', duration: '26:57', author: 'Chess Strategy', title: 'Tactics You Must Know (Fork, Pin, Skewer)', tip: 'Step-by-step exercises showing how to set up double attacks cleanly during real games.' },
  { id: '5YxFKV0woi0', category: 'Tactics', level: 'Intermediate', duration: '21:33', author: 'John Bartholomew', title: 'Practical Chess Tactics Exercises', tip: 'Learn how to build tactical pattern recognition systematically instead of guessing.' },
  // Checkmates (4)
  { id: 'iBZLU1FXhcI', category: 'Checkmates', level: 'Beginner', duration: '21:46', author: 'GothamChess', title: '6 Checkmate Patterns You Must Know', tip: 'Back-rank mate, smothered mate, and Anastasia\'s mate decide countless real games.' },
  { id: '_ijunCGyTmI', category: 'Checkmates', level: 'Intermediate', duration: '42:37', author: 'Saint Louis Chess Club', title: 'Checkmating Attacks (GM Ben Finegold)', tip: 'See how to open lines around the enemy king and bring every piece into the final mating attack.' },
  { id: 'mFeTcZhTW5k', category: 'Checkmates', level: 'Beginner', duration: '39:39', author: 'Saint Louis Chess Club', title: 'Exploring Back-Rank Checkmate', tip: 'GM Yasser Seirawan teaches both how to deliver back-rank mates and how to create luft to prevent them.' },
  { id: '2-7Spm8drQo', category: 'Checkmates', level: 'Intermediate', duration: '10:29', author: 'Arturs Neiksans', title: 'How to Win Queen vs Rook', tip: 'Master the technique to force the enemy king to the edge and separate it from its defending rook.' },
  // Positional (4)
  { id: 'Qe6L7y3bdjM', category: 'Positional', level: 'Intermediate', duration: '36:52', author: 'Daniel Naroditsky', title: 'Forcing Positional Weaknesses', tip: 'Identify squares your opponent can no longer guard with a pawn — those outposts win games quietly.' },
  { id: '049NnoR1LGE', category: 'Positional', level: 'Intermediate', duration: '45:38', author: 'Saint Louis Chess Club', title: 'Blocked Center Positions (GM Finegold)', tip: 'When the center is locked, redirect your plans to flank pawn breaks and maneuvering knights.' },
  { id: 'o7M24gcivnw', category: 'Positional', level: 'Intermediate', duration: '26:57', author: 'GothamChess', title: 'How to Win Closed Chess Positions', tip: 'Stay patient, deny counterplay, and open the right file only after your pieces are fully positioned.' },
  { id: 'mr0CJXDlT1Q', category: 'Positional', level: 'All Levels', duration: '48:46', author: 'John Bartholomew', title: 'Escaping Tough Positional Spots', tip: 'Evaluate structural damage honestly and fight for active piece placement instead of passive defense.' },
  // Defense (4)
  { id: 'kQHOIgVhyow', category: 'Defense', level: 'Intermediate', duration: '1:08:39', author: 'Daniel Naroditsky', title: 'Mastering Transitions & Defense', tip: 'When under attack, calculate calmly to trade off your opponent\'s most dangerous attacking piece.' },
  { id: 'hF7JCxBRPxY', category: 'Defense', level: 'All Levels', duration: '7:27', author: 'GothamChess', title: 'Chess Tips: How To Defend', tip: 'Stay calm when attacked — look for defenders, counter-threats, and key trading squares.' },
  { id: 'lQ39XCTtN2s', category: 'Defense', level: 'Intermediate', duration: '55:58', author: 'John Bartholomew', title: 'Defend Patiently, Counterattack Fearlessly', tip: 'Hold critical weak points with minimal pieces so you are ready to strike back once the attack fizzles.' },
  { id: 'oUhyUlyh1Fs', category: 'Defense', level: 'Intermediate', duration: '22:47', author: 'Daniel Naroditsky', title: 'Precision & Converting Tough Positions', tip: 'Minimize your opponent\'s counterplay before grabbing extra pawns or pushing for checkmate.' },
  // Endgames (6)
  { id: 'mCsc24k-Q8M', category: 'Endgames', level: 'Beginner', duration: '21:15', author: 'GothamChess', title: 'Easy Chess Endgames: King & Pawns', tip: 'Learn opposition, key squares, and triangulation — the most valuable endgame points in chess.' },
  { id: 'YWh0XubB2aY', category: 'Endgames', level: 'Beginner', duration: '1:02:41', author: 'Saint Louis Chess Club', title: 'The Endgame | Beginner Breakdown', tip: 'Activate your king immediately in the endgame — it becomes a powerful attacking piece.' },
  { id: 'PLUu9hXOpLQ', category: 'Endgames', level: 'Intermediate', duration: '44:12', author: 'Saint Louis Chess Club', title: 'King & Pawn Endgames Breakdown', tip: 'Master the rule of the square and opposition to convert winning pawn endings effortlessly.' },
  { id: 'iyl_vVXeFuI', category: 'Endgames', level: 'Intermediate', duration: '48:00', author: 'Daniel Naroditsky', title: 'Pawn Breakthroughs & Endgame Principles', tip: 'Create an unstoppable passed pawn by sacrificing one pawn to clear the path for another.' },
  { id: 'PVwl3DyOXiM', category: 'Endgames', level: 'Intermediate', duration: '19:23', author: 'John Bartholomew', title: 'Know Your Rook Endings!', tip: 'Lucena, Philidor, and keeping your rook active save or win half of all practical chess games.' },
  { id: 'NRDTwj1ha_w', category: 'Endgames', level: 'Advanced', duration: '28:11', author: 'Chess Vibes', title: 'Queen vs Rook Endgame Practice', tip: 'Watch practical technique against Stockfish on separating the rook from its king safely.' },
  // Calculation (4)
  { id: 'iuNHBypLG_4', category: 'Calculation', level: 'Advanced', duration: '45:00', author: 'Daniel Naroditsky', title: 'Grandmaster Puzzle Calculation & Tips', tip: 'List candidate moves first, then always calculate the opponent\'s toughest defense.' },
  { id: '9Ga9dP3bvN8', category: 'Calculation', level: 'Intermediate', duration: '32:02', author: 'GothamChess', title: 'How To Calculate In Chess', tip: 'Build a repeatable calculation tree starting with checks, captures, and forcing threats.' },
  { id: 'Ng1Wj87dWHk', category: 'Calculation', level: 'Advanced', duration: '1:05:23', author: 'Saint Louis Chess Club', title: 'Calculate & Evaluate Like a GM', tip: 'GM Emilio Cordova demonstrates how to visualize 4+ moves ahead without losing track of tactics.' },
  { id: 'uivPu0YAEoI', category: 'Calculation', level: 'Intermediate', duration: '6:36', author: 'John Bartholomew', title: 'Real-Time Blitz Calculation', tip: 'See how a master prioritizes candidate moves accurately even when the clock is ticking down.' },
  // Traps (5)
  { id: 'T2X5JLBwuJE', category: 'Traps', level: 'Intermediate', duration: '1:09:51', author: 'Eric Rosen', title: 'Winning Quickly with Tricks & Traps', tip: 'Spot clever tactical traps while making sure every move stays sound if your opponent declines.' },
  { id: 'fotEfEXL60o', category: 'Traps', level: 'Beginner', duration: '39:02', author: 'GothamChess', title: '10 Chess Traps to Win Fast', tip: 'Learn the most common opening pitfalls so you can both set them safely and never fall for them.' },
  { id: 'YCB4_Fj0WKQ', category: 'Traps', level: 'All Levels', duration: '10:34', author: 'Chess Explained', title: '8 Deadly Opening Traps to Know', tip: 'Recognizing classic tactical snares early protects your rating against aggressive opponents.' },
  { id: 'Flgu9C7pgp8', category: 'Traps', level: 'Beginner', duration: '8:34', author: 'Chess Vibes', title: '6 Quick-Win Traps Strong Players Fell For', tip: 'Even experienced players drop games to subtle back-rank and deflection traps in the opening.' },
  { id: 'eIecRRl1cfc', category: 'Traps', level: 'Intermediate', duration: '6:13', author: 'Eric Rosen', title: 'Top 10 Best Stafford Gambit Traps', tip: 'Explore sharp tactical mating ideas — and learn how to refute unsound gambits cleanly as White.' },
];

export const TIPS = [
  { tag: 'Fundamental', title: 'CCT Every Single Move', body: 'Before moving, scan Checks, Captures, and Threats — for both you AND your opponent.' },
  { tag: 'Fundamental', title: 'LPDO: Loose Pieces Drop Off', body: 'Undefended pieces invite forks and discovered attacks. Secure loose pieces before launching plans.' },
  { tag: 'Opening', title: 'Center, Develop, Castle', body: 'Occupy the center, bring knights and bishops out once each, and castle within 10 moves.' },
  { tag: 'Opening', title: 'Don\'t Move Twice Early', body: 'Avoid moving the same piece repeatedly in the opening unless winning material or answering a direct threat.' },
  { tag: 'Opening', title: 'Keep Your Queen Home Early', body: 'Bringing the queen out too soon lets your opponent gain free tempos chasing it while developing.' },
  { tag: 'Strategy', title: 'Improve Your Worst Piece', body: 'When no tactic jumps out, find your least active piece and reroute it to a stronger square or open file.' },
  { tag: 'Strategy', title: 'Attack Where Your Pawns Point', body: 'Pawn chains naturally point toward the side of the board where you hold space and attacking chances.' },
  { tag: 'Strategy', title: 'Control Open Files With Rooks', body: 'Connect your rooks by castling and place them on open or half-open files pointing at weak pawns.' },
  { tag: 'Strategy', title: 'Create Two Weaknesses', body: 'In closed or even positions, attack on one flank to tie defenders down, then switch to the opposite wing.' },
  { tag: 'Trades', title: 'Trade Wisely', body: 'Ahead in material? Trade pieces (not pawns). Down or attacking? Keep attacking pieces on the board.' },
  { tag: 'Tactics', title: 'Compare Using What-If', body: 'Never just look at the eval drop — step through the What-If board to understand the refutation.' },
  { tag: 'Calculation', title: 'Always Check Their Best Reply', body: 'Skip "hope chess." Before playing a tactic, ask: "What is the most annoying reply my opponent has?"' },
  { tag: 'Defense', title: 'Prophylaxis Saves Games', body: 'Pause and ask what your opponent wants to do next. Stopping their idea often beats rushing your own.' },
  { tag: 'Endgame', title: 'Rooks Behind Passed Pawns', body: 'Put your rook behind a passed pawn — yours to push it forward, or the opponent\'s to tie it down.' },
  { tag: 'Endgame', title: 'Activate Your King Early', body: 'Once queens leave the board, march your king straight toward the center — it acts like a fighting piece.' },
  { tag: 'Endgame', title: 'Opposition Wins K+P Endings', body: 'Stand directly across from the enemy king with one square between you to force it to give way.' },
];

export const FAMOUS_GAMES = [
  {
    id: 'opera',
    year: '1858',
    title: 'The Opera Game',
    players: 'Paul Morphy vs Duke Karl & Count Isouard',
    opening: 'C41 · Philidor Defense',
    result: '1–0 · 17 moves',
    summary: 'Played in a private box at the Paris Opera during a performance. Morphy crushed two consulting amateurs using pure textbook opening development.',
    turningPoint: '10. Nxb5! followed by 13. Rxd7! and 16. Qb8+! — a flawless sacrifice sequence finishing with 17. Rd8#.',
    lesson: 'Every single piece Morphy developed joined the attack, while Black\'s rook and bishop never left the back rank.',
  },
  {
    id: 'immortal',
    year: '1851',
    title: 'The Immortal Game',
    players: 'Adolf Anderssen vs Lionel Kieseritzky',
    opening: 'C33 · King\'s Gambit Accepted',
    result: '1–0 · 23 moves',
    summary: 'One of the most romantic sacrificial battles in chess history, played in London during the first international tournament.',
    turningPoint: '18. Bd6! leaving both rooks hanging — White gave up both rooks, a bishop, and the queen (22. Qf6+!).',
    lesson: 'Material is meaningless if your opponent\'s king is trapped in a mating net with zero defenders.',
  },
  {
    id: 'evergreen',
    year: '1852',
    title: 'The Evergreen Game',
    players: 'Adolf Anderssen vs Jean Dufresne',
    opening: 'C52 · Evans Gambit',
    result: '1–0 · 24 moves',
    summary: 'A dazzling attack against an aggressive counter-attacker, showing why open files and pins overwhelm material.',
    turningPoint: '19. Rad1! ignoring the threat of checkmate on g2, leading into 20. Rxe7+! and 21. Qxd7+! Kxd7 24. Bxe7#.',
    lesson: 'Always calculate forcing moves — pins and discovered checks can completely nullify your opponent\'s threats.',
  },
  {
    id: 'fischer-century',
    year: '1956',
    title: 'Game of the Century',
    players: 'Donald Byrne vs Bobby Fischer (age 13)',
    opening: 'D92 · Grünfeld / King\'s Indian',
    result: '0–1 · 41 moves',
    summary: 'A 13-year-old Bobby Fischer stunned a leading American master with one of the most famous queen sacrifices ever played.',
    turningPoint: '17... Be6!! offering his queen on c5; capturing it allowed Fischer\'s unstoppable bishop + rook windmill check.',
    lesson: 'Moving a piece twice in the opening (Byrne\'s 11. Bg5) while leaving the king uncastled invites tactical punishment.',
  },
  {
    id: 'spassky72',
    year: '1972',
    title: 'Fischer vs Spassky (Game 6)',
    players: 'Bobby Fischer vs Boris Spassky',
    opening: 'D59 · QGD Tartakower',
    result: '1–0 · 41 moves',
    summary: 'Widely considered the greatest game of the 1972 World Championship match — even Spassky stood up and applauded at the end.',
    turningPoint: '14. Bb5! and the crushing positional squeeze leading to 38. Rxf6! shattering Black\'s kingside fortress.',
    lesson: 'Patient positional pressure, central control, and piece harmony naturally create decisive tactics.',
  },
  {
    id: 'deepblue',
    year: '1997',
    title: 'Deep Blue vs Kasparov (G6)',
    players: 'Deep Blue vs Garry Kasparov',
    opening: 'B17 · Caro-Kann Defense',
    result: '1–0 · 19 moves',
    summary: 'The historic deciding game of the 1997 rematch — the first time a computer defeated a reigning World Champion in a match.',
    turningPoint: '8. Nxe6! smashing Kasparov\'s king shelter and preventing Black from ever castling safely.',
    lesson: 'Even world champions can fall quickly if a tactical sacrifice rips open the center while the king is still stuck on e8.',
  },
  {
    id: 'kasparov-topalov',
    year: '1999',
    title: 'Kasparov\'s Immortal',
    players: 'Garry Kasparov vs Veselin Topalov',
    opening: 'B07 · Pirc Defense',
    result: '1–0 · 44 moves',
    summary: 'A breathtaking 44-move masterpiece where Kasparov hunted Black\'s king all the way from d8 to d1 across the entire board.',
    turningPoint: '24. Rxd4!! sacrificing a full rook purely for initiative and king exposure, followed by 25. Re7+! Kb6 26. Qxd4+!',
    lesson: 'When attacking an exposed king, keep pouring fresh pieces into the hunt instead of stopping to regain material.',
  },
  {
    id: 'carlsen-karjakin',
    year: '2016',
    title: 'World Championship Finale',
    players: 'Magnus Carlsen vs Sergey Karjakin',
    opening: 'B50 · Sicilian Defense',
    result: '1–0 · 50 moves',
    summary: 'The dramatic rapid tiebreak finale that decided the 2016 World Chess Championship in New York City.',
    turningPoint: '47... Kf8? and Carlsen\'s iconic quiet queen sacrifice finish 50. Qh6+! gxh6 51. Rh7# (resigned on 50. Kxf4).',
    lesson: 'Grandmaster chess combines deep patience with constant awareness of back-rank mating patterns, even in the endgame.',
  },
];

export const CATEGORIES = ['All', 'Real Games', 'Strategies', 'Fundamentals', 'Openings', 'Tactics', 'Checkmates', 'Positional', 'Defense', 'Endgames', 'Calculation', 'Traps'];

export const ytThumb = (id) => `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
export const ytUrl = (id) => `https://www.youtube.com/watch?v=${id}`;
export const ytEmbed = (id) => `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`;

/** Intelligent side AI chatbot explaining famous real-life games, strategies, openings & fundamentals. */
export function answerLearnQuestion(question) {
  const q = String(question || '').trim().toLowerCase();
  if (!q) return 'Ask me to explain any famous game (like **The Opera Game**, **The Immortal Game**, **Game of the Century**, or **Kasparov\'s Immortal**), opening principles, tactics, middlegame plans, or endgame rules!';

  // Check if the user asked about a specific real-life game
  const matchers = [
    ['opera', /opera|morphy|isouard/],
    ['immortal', /the immortal game|original immortal|anderssen.*kieser|kieseritzky|1851/],
    ['evergreen', /evergreen|dufresne|1852/],
    ['fischer-century', /century|byrne|1956|13.?year/],
    ['spassky72', /spassky|1972|reykjavik|game 6.*fischer/],
    ['deepblue', /deep ?blue|1997|ibm/],
    ['kasparov-topalov', /kasparov.*immortal|topalov|1999|wijk/],
    ['carlsen-karjakin', /carlsen|karjakin|2016|tiebreak/],
  ];
  for (const [id, re] of matchers) {
    if (re.test(q)) {
      const g = FAMOUS_GAMES.find((x) => x.id === id);
      if (g) {
        return `**${g.title} (${g.year})** — *${g.players}* (${g.opening}, ${g.result}).\n\n${g.summary}\n\n**Key Turning Point:** ${g.turningPoint}\n\n**What you can steal for your games:** ${g.lesson} Click **Analyze →** on its card to watch the AI Coach & What-If board walk through it!`;
      }
    }
  }

  // Fallback for "immortal" alone
  if (/immortal/.test(q)) {
    return `There are **two legendary "Immortal" games** in our library!\n• **The Immortal Game (1851)** — Anderssen sacrificed both rooks and his queen for mate (` + '`23. Be7#`' + `).\n• **Kasparov\'s Immortal (1999)** — Kasparov sacrificed a rook on d4 to chase Topalov\'s king across the whole board.\nAsk about either one, or click **Analyze →** to explore every move!`;
  }

  // Fundamentals & blunder prevention
  if (/blunder|hang|stop losing|beginner|fundamental|basic/.test(q)) {
    return `**Top 3 Fundamentals to Jump 300+ Points:**\n1. **CCT Every Move:** Check every **C**heck, **C**apture, and **T**hreat (for both sides) before letting go of a piece.\n2. **LPDO (Loose Pieces Drop Off):** Make sure your pieces defend each other.\n3. **Opening Discipline:** Claim the center, develop knights & bishops once each, and castle before move 10. Start with John Bartholomew's **Chess Fundamentals #1–#4** videos right here!`;
  }

  // Opening principles
  if (/opening|start|first move|castle|develop/.test(q)) {
    return `**Golden Opening Rules:**\n• Put at least one pawn in the center (` + '`e4`' + ` or ` + '`d4`' + `).\n• Develop knights before bishops — both belong aiming at central squares.\n• **Castle early** (usually before move 10) to tuck your king safe and connect rooks.\n• Avoid bringing the queen out early or moving the same piece twice without a concrete tactic.`;
  }

  // Middlegame strategy / making a plan
  if (/plan|strateg|middlegame|no tactic|what to do|positional/.test(q)) {
    return `**How to Make a Middlegame Plan:**\n1. **Find your worst piece** and reroute it to a better square or open file.\n2. **Look at pawn chains:** attack toward the side your pawns point.\n3. **Spot weak squares:** outposts the opponent can never attack with a pawn.\n4. **Decide on trades:** trade pieces when up material or cramped; keep them when attacking!`;
  }

  // Tactics
  if (/tactic|fork|pin|skewer|combo|puzzle/.test(q)) {
    return `**Core Tactical Motifs to Master:**\n• **Fork:** One piece attacks two valuable targets at once (knights are fork kings!).\n• **Pin:** Attacking a piece that can't move without exposing a king or queen behind it.\n• **Skewer:** Attacking a high-value piece so it moves and reveals a piece behind it.\n• **Discovered Attack:** Moving one piece to unleash a second hidden attacker behind it. Use **Game of the Century (1956)** to see a real windmill discovered attack!`;
  }

  // Endgames
  if (/endgame|pawn.*end|rook|king.*active|opposition/.test(q)) {
    return `**Essential Endgame Rules:**\n• **Activate your king** immediately once queens are traded.\n• **Rooks belong behind passed pawns** — yours to push, the opponent's to stop.\n• **Opposition:** Keep your king directly facing the enemy king (1 square apart) when it's *their* turn to move.\n• **Rule of the Square:** Imagine a square from a passed pawn to the promotion rank — if the enemy king can't step inside, the pawn promotes!`;
  }

  // Time / defense / mindset
  if (/defend|defense|under attack|pressure|time/.test(q)) {
    return `**Defending Under Pressure:**\n• Stay calm and use **prophylaxis** — ask *"What is my opponent's #1 threat?"*\n• Trade off the opponent's most active attacking piece.\n• Keep defenders close to your king and avoid pushing pawns in front of it unnecessarily.`;
  }

  return `Great question! Here are quick things I can explain right now:\n• **Famous Real-Life Games:** Opera Game, Immortal Game, Evergreen Game, Game of the Century, Fischer vs Spassky (1972), Deep Blue vs Kasparov, Kasparov's Immortal, or Carlsen vs Karjakin (2016).\n• **Concepts:** Opening rules, blunder prevention, middlegame planning, tactics (forks/pins/skewers), defense, or endgames.\nOr click **Ask AI** on any game card below for a full breakdown!`;
}
