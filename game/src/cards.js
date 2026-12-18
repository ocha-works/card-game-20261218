// Card definitions, deck building, and lane scoring for Lantern Duel.
// Suits form a readable triangle: Ember beats Grove, Grove beats Tide,
// Tide beats Ember. Star is wild: it never gains or gives the suit bonus,
// but Star cards are efficient for their cost.

export const SUITS = {
  ember: { id: 'ember', name: 'Ember', glyph: '▲', color: '#ff6b4a', beats: 'grove' },
  tide:  { id: 'tide',  name: 'Tide',  glyph: '●', color: '#39b6ff', beats: 'ember' },
  grove: { id: 'grove', name: 'Grove', glyph: '◆', color: '#4ade80', beats: 'tide' },
  star:  { id: 'star',  name: 'Star',  glyph: '★', color: '#ffd23f', beats: null },
};

export const LANE_NAMES = ['West Bridge', 'Lantern Bridge', 'East Bridge'];
export const LANE_ICONS = ['◐', '✦', '◑'];

// Small deterministic RNG so ?seed= gives reproducible deals (used for shots).
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function nextRandom() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const CARD_NAMES = {
  ember: ['Cinder Imp', 'Kiln Fox', 'Spark Archer', 'Coal Knight', 'Flame Dancer', 'Forge Golem', 'Pyre Herald', 'Sun Wyrm'],
  tide:  ['Pond Sprite', 'Reed Fisher', 'Mist Sailor', 'River Guard', 'Wave Singer', 'Deep Keeper', 'Storm Herald', 'Moon Leviathan'],
  grove: ['Seedling', 'Moss Scout', 'Thorn Archer', 'Oak Warden', 'Bloom Witch', 'Root Giant', 'Canopy Herald', 'Elder Treant'],
  star:  ['Wish Spark', 'Comet Page', 'Orbit Bard', 'Nova Guard', 'Eclipse Sage', 'Aurora Herald'],
};

let nextCardUid = 1;

export function makeCard(suitId, value) {
  const names = CARD_NAMES[suitId];
  const name = names[Math.min(names.length - 1, Math.max(0, value - 2))];
  // Cost curve: cheap cards are inefficient, Star cards are one cheaper.
  let cost = Math.max(1, Math.round(value / 2.4));
  if (suitId === 'star') cost = Math.max(1, cost - 1);
  return { uid: nextCardUid++, suit: suitId, value, cost, name };
}

export function buildDeck(rng) {
  const deck = [];
  for (const suitId of ['ember', 'tide', 'grove']) {
    for (let value = 2; value <= 9; value++) deck.push(makeCard(suitId, value));
    deck.push(makeCard(suitId, 4));
    deck.push(makeCard(suitId, 6));
  }
  for (let value = 3; value <= 8; value++) deck.push(makeCard('star', value));
  return shuffleDeck(deck, rng);
}

export function shuffleDeck(deck, rng) {
  const out = deck.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function drawCards(state, who, count) {
  const hand = who === 'player' ? state.playerHand : state.oppHand;
  const deck = who === 'player' ? state.playerDeck : state.oppDeck;
  for (let i = 0; i < count; i++) {
    if (deck.length === 0) break;
    if (hand.length >= 7) break;
    hand.push(deck.pop());
  }
}

// Majority suit of a lane side (Star never counts as a majority).
export function majoritySuit(cards) {
  const counts = {};
  for (const card of cards) {
    if (card.suit === 'star') continue;
    counts[card.suit] = (counts[card.suit] || 0) + 1;
  }
  let best = null;
  let bestCount = 0;
  for (const [suit, count] of Object.entries(counts)) {
    if (count > bestCount) { best = suit; bestCount = count; }
  }
  return best;
}

// Score one side of a lane against the other side.
// Returns { total, base, suitBonus, comboBonus, notes[] } so the UI can
// explain every point — readable math is the core of counter-play.
export function laneScore(cards, opposingCards) {
  const base = cards.reduce((sum, card) => sum + card.value, 0);
  const notes = [];

  let suitBonus = 0;
  const mine = majoritySuit(cards);
  const theirs = majoritySuit(opposingCards);
  if (mine && theirs && SUITS[mine].beats === theirs) {
    suitBonus = 3;
    notes.push(`${SUITS[mine].name} beats ${SUITS[theirs].name} +3`);
  }

  let comboBonus = 0;
  const valueCounts = {};
  const suitCounts = {};
  for (const card of cards) {
    valueCounts[card.value] = (valueCounts[card.value] || 0) + 1;
    suitCounts[card.suit] = (suitCounts[card.suit] || 0) + 1;
  }
  for (const [value, count] of Object.entries(valueCounts)) {
    if (count >= 2) { comboBonus += 2; notes.push(`Pair of ${value}s +2`); }
  }
  for (const [suit, count] of Object.entries(suitCounts)) {
    if (count >= 3) { comboBonus += 4; notes.push(`Three ${SUITS[suit].name} +4`); }
  }

  return { total: base + suitBonus + comboBonus, base, suitBonus, comboBonus, notes };
}

// Damage dealt by winning a lane: a flat push plus half the margin,
// so over-committing to one bridge has diminishing returns.
export function laneDamage(winnerTotal, loserTotal) {
  if (winnerTotal <= loserTotal) return 0;
  return 2 + Math.floor((winnerTotal - loserTotal) / 3);
}
