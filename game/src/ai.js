// Opponent AI for Lantern Duel.
//
// The rival "Keeper of the Bridges" telegraphs its plan before you act:
// a forecast names the bridge it will push hardest and the suit it leads
// with. The forecast is honest — the AI really commits to that bridge —
// so the skill is reading it and answering with the counter-suit,
// a pair combo, or by abandoning that bridge and winning the other two.

import { SUITS, laneScore } from './cards.js';

// Decide the rival's intent for the round from its actual hand.
// Picks the suit it holds most of and the bridge it will contest.
export function planOpponentIntent(state, rng) {
  const suitCounts = {};
  for (const card of state.oppHand) {
    if (card.suit === 'star') continue;
    suitCounts[card.suit] = (suitCounts[card.suit] || 0) + 1;
  }
  let leadSuit = 'ember';
  let best = -1;
  for (const [suit, count] of Object.entries(suitCounts)) {
    if (count > best) { best = count; leadSuit = suit; }
  }
  // Push the bridge where the player is currently weakest (ties: random-ish
  // but seeded, so screenshots stay deterministic).
  let pushLane = 0;
  let weakest = Infinity;
  for (let lane = 0; lane < 3; lane++) {
    const playerPower = state.lanes[lane].player.reduce((s, c) => s + c.value, 0);
    const jitter = rng() * 2;
    if (playerPower + jitter < weakest) { weakest = playerPower + jitter; pushLane = lane; }
  }
  const counterSuit = Object.values(SUITS).find((s) => s.beats === leadSuit);
  return { leadSuit, pushLane, counterSuit: counterSuit ? counterSuit.id : null };
}

// Choose the actual plays when the round resolves. The AI honours its
// forecast: lead-suit cards go to the push bridge first, remaining energy
// defends the bridge it is losing by the least (winnable defence).
export function chooseOpponentPlays(state) {
  const plays = []; // { card, lane }
  let energy = state.oppEnergy;
  const hand = state.oppHand.slice().sort((a, b) => b.value - a.value);
  const { leadSuit, pushLane } = state.intent;

  const tryPlay = (card, lane) => {
    if (card.cost > energy) return false;
    energy -= card.cost;
    plays.push({ card, lane });
    return true;
  };

  // 1) Honour the forecast: lead suit onto the push bridge.
  for (const card of hand) {
    if (card.suit === leadSuit) tryPlay(card, pushLane);
  }
  // 2) A Star or two reinforces the push if energy remains.
  for (const card of hand) {
    if (plays.some((p) => p.card === card)) continue;
    if (card.suit === 'star' && energy >= card.cost + 2) tryPlay(card, pushLane);
  }
  // 3) Spend the rest defending the closest other bridge.
  const remaining = hand.filter((card) => !plays.some((p) => p.card === card));
  for (const card of remaining) {
    if (card.cost > energy) continue;
    let bestLane = pushLane;
    let bestGap = Infinity;
    for (let lane = 0; lane < 3; lane++) {
      const mine = laneScore(state.lanes[lane].opp.concat(plays.filter((p) => p.lane === lane).map((p) => p.card)), state.lanes[lane].player).total;
      const theirs = laneScore(state.lanes[lane].player, state.lanes[lane].opp).total;
      const gap = theirs - mine;
      if (gap > 0 && gap < bestGap) { bestGap = gap; bestLane = lane; }
    }
    tryPlay(card, bestLane);
  }
  return plays;
}

// One-line forecast text shown to the player before they commit.
export function forecastText(state) {
  const { leadSuit, pushLane, counterSuit } = state.intent;
  const laneName = ['West Bridge', 'Lantern Bridge', 'East Bridge'][pushLane];
  const suit = SUITS[leadSuit];
  const counter = counterSuit ? SUITS[counterSuit] : null;
  return {
    headline: `Keeper pushes ${laneName} with ${suit.glyph} ${suit.name}`,
    hint: counter
      ? `${counter.glyph} ${counter.name} beats ${suit.name} (+3) — or concede it and take the other two bridges.`
      : 'Answer with a pair combo, or take the other two bridges.',
  };
}
