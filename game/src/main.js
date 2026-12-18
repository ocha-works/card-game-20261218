// Lantern Duel — Three Bridges. Game state machine and input.
// Flow: title → (play → resolve) × rounds → won / lost.
// Each round the Keeper's forecast is shown first; the player commits
// cards to the three bridges, then the Keeper answers and lanes clash.

import { buildDeck, drawCards, laneScore, laneDamage, makeCard, makeRng } from './cards.js';
import { planOpponentIntent, chooseOpponentPlays } from './ai.js';
import { renderApp, spawnFloatNote } from './render.js';
import { SoundBank } from './audio.js';

const root = document.getElementById('app');
const sound = new SoundBank();
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261218);

let rng = makeRng(seed);
let state = freshState();

function freshState() {
  return {
    phase: 'title',
    round: 1,
    maxLife: 20,
    playerLife: 20,
    oppLife: 20,
    energy: 3,
    maxEnergy: 3,
    oppEnergy: 3,
    playerHand: [],
    oppHand: [],
    playerDeck: [],
    oppDeck: [],
    lanes: [0, 1, 2].map(() => ({ player: [], opp: [] })),
    intent: null,
    selectedUid: null,
    kbLane: 1,
    recentUids: new Set(),
    bridgesWon: 0,
    log: 'Click a card, then a bridge. Space ends the round.',
    soundOn: false,
  };
}

function render() {
  state.soundOn = sound.enabled;
  renderApp(root, state, handlers);
}

function startDuel() {
  rng = makeRng(seed + Math.floor(Math.random() * 100000));
  state = freshState();
  state.phase = 'play';
  state.playerDeck = buildDeck(rng);
  state.oppDeck = buildDeck(rng);
  drawCards(state, 'player', 5);
  drawCards(state, 'opp', 5);
  beginRound();
  render();
}

function beginRound() {
  state.maxEnergy = Math.min(8, 2 + state.round);
  state.energy = state.maxEnergy;
  state.oppEnergy = state.maxEnergy;
  state.selectedUid = null;
  state.recentUids.clear();
  state.intent = planOpponentIntent(state, rng);
  state.log = `Round ${state.round}: ${state.maxEnergy} lanterns. Read the forecast, then commit.`;
}

function selectedCard() {
  return state.playerHand.find((card) => card.uid === state.selectedUid) || null;
}

function onCardClick(uid) {
  if (state.phase !== 'play') return;
  const card = state.playerHand.find((c) => c.uid === uid);
  if (!card) return;
  if (card.cost > state.energy) {
    sound.invalid();
    state.log = `${card.name} costs ${card.cost} lanterns — you have ${state.energy}.`;
    render();
    return;
  }
  state.selectedUid = state.selectedUid === uid ? null : uid;
  sound.selectCard();
  state.log = state.selectedUid
    ? `${card.name} (${card.value} power) selected — click a bridge, or press Q / W / E.`
    : 'Selection cleared.';
  render();
}

function playSelectedToLane(laneIndex) {
  if (state.phase !== 'play') return;
  const card = selectedCard();
  if (!card) {
    state.kbLane = laneIndex;
    state.log = 'Select a card from your hand first (click it, or keys 1–7).';
    render();
    return;
  }
  if (card.cost > state.energy) { sound.invalid(); return; }
  state.energy -= card.cost;
  state.playerHand = state.playerHand.filter((c) => c.uid !== card.uid);
  state.lanes[laneIndex].player.push(card);
  state.selectedUid = null;
  state.kbLane = laneIndex;
  state.recentUids = new Set([card.uid]);
  sound.playCard();
  const mine = laneScore(state.lanes[laneIndex].player, state.lanes[laneIndex].opp);
  state.log = `${card.name} takes the ${['West', 'Lantern', 'East'][laneIndex]} Bridge — your total there is ${mine.total}` +
    (mine.notes.length ? ` (${mine.notes.join(', ')})` : '') + '.';
  render();
  setTimeout(() => { state.recentUids.clear(); if (state.phase === 'play') render(); }, 520);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function endRound() {
  if (state.phase !== 'play') return;
  state.phase = 'resolve';
  state.selectedUid = null;
  state.log = 'The Keeper answers your bridges…';
  render();

  // Keeper plays, honouring its forecast, one flip at a time.
  const plays = chooseOpponentPlays(state);
  for (const play of plays) {
    await sleep(620);
    state.oppHand = state.oppHand.filter((c) => c.uid !== play.card.uid);
    state.lanes[play.lane].opp.push(play.card);
    state.recentUids = new Set([play.card.uid]);
    sound.opponentCard();
    state.log = `Keeper plays ${play.card.name} (${play.card.value}) on the ${['West', 'Lantern', 'East'][play.lane]} Bridge.`;
    render();
  }
  await sleep(650);
  state.recentUids.clear();

  // Bridges clash left to right; damage lands with a shake and a float note.
  for (let lane = 0; lane < 3; lane++) {
    const mine = laneScore(state.lanes[lane].player, state.lanes[lane].opp);
    const theirs = laneScore(state.lanes[lane].opp, state.lanes[lane].player);
    if (mine.total > theirs.total) {
      const dmg = laneDamage(mine.total, theirs.total);
      state.oppLife -= dmg;
      state.bridgesWon += 1;
      sound.laneWin();
      state.log = `${['West', 'Lantern', 'East'][lane]} Bridge is yours ${mine.total}–${theirs.total}: Keeper takes ${dmg} damage!`;
      render();
      spawnFloatNote(lane, `-${dmg} ♥`, '#6fe39a');
    } else if (theirs.total > mine.total) {
      const dmg = laneDamage(theirs.total, mine.total);
      state.playerLife -= dmg;
      sound.laneLose();
      setTimeout(() => sound.hurt(), 180);
      state.log = `Keeper takes the ${['West', 'Lantern', 'East'][lane]} Bridge ${theirs.total}–${mine.total}: you take ${dmg} damage.`;
      render();
      spawnFloatNote(lane, `-${dmg} ♥`, '#ff8a70');
      const top = document.querySelector('.topbar');
      if (top) top.classList.add('shaking');
    } else {
      state.log = `${['West', 'Lantern', 'East'][lane]} Bridge is tied ${mine.total}–${theirs.total}. No damage.`;
      render();
      spawnFloatNote(lane, 'TIED', '#cdd7ff');
    }
    await sleep(950);
    if (state.playerLife <= 0 || state.oppLife <= 0) break;
  }

  if (state.oppLife <= 0 || state.playerLife <= 0) {
    state.phase = state.oppLife <= 0 && state.playerLife > 0 ? 'won' : 'lost';
    if (state.phase === 'won') sound.victory(); else sound.defeat();
    render();
    return;
  }

  // Next round: bridges clear, both draw, energy grows, new forecast.
  state.lanes = [0, 1, 2].map(() => ({ player: [], opp: [] }));
  state.round += 1;
  drawCards(state, 'player', 2);
  drawCards(state, 'opp', 2);
  state.phase = 'play';
  beginRound();
  render();
}

function toggleSound() {
  sound.toggle();
  render();
}

const handlers = {
  onStart: startDuel,
  onCardClick,
  onLaneClick: playSelectedToLane,
  onEndRound: endRound,
  onToggleSound: toggleSound,
};

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') { toggleSound(); return; }
  if (state.phase === 'title' || state.phase === 'won' || state.phase === 'lost') {
    if (key === 'enter' || key === ' ') { event.preventDefault(); startDuel(); }
    return;
  }
  if (key === 'r') { startDuel(); return; }
  if (state.phase !== 'play') return;
  if (key >= '1' && key <= '7') {
    const card = state.playerHand[Number(key) - 1];
    if (card) onCardClick(card.uid);
  } else if (key === 'q') playSelectedToLane(0);
  else if (key === 'w') playSelectedToLane(1);
  else if (key === 'e') playSelectedToLane(2);
  else if (key === 'arrowleft') { state.kbLane = Math.max(0, state.kbLane - 1); render(); }
  else if (key === 'arrowright') { state.kbLane = Math.min(2, state.kbLane + 1); render(); }
  else if (key === 'enter') playSelectedToLane(state.kbLane);
  else if (key === ' ') { event.preventDefault(); endRound(); }
  else if (key === 'escape') { state.selectedUid = null; render(); }
});

// ---- deterministic scenes for screenshots (?scene=cover|title|win|loss) ----
// These build real game states through the same card/render code; they only
// fix the deal so the cover shot always shows a readable mid-duel table.
function presetTable() {
  rng = makeRng(seed);
  state = freshState();
  state.phase = 'play';
  state.round = 4;
  state.playerLife = 14;
  state.oppLife = 11;
  state.maxEnergy = 6;
  state.energy = 3;
  state.oppEnergy = 6;
  state.playerDeck = buildDeck(rng);
  state.oppDeck = buildDeck(rng);
  state.lanes = [
    { player: [makeCard('tide', 6), makeCard('tide', 4)], opp: [makeCard('ember', 7)] },
    { player: [makeCard('grove', 5), makeCard('star', 6)], opp: [makeCard('ember', 8), makeCard('ember', 3)] },
    { player: [makeCard('ember', 5)], opp: [makeCard('grove', 6), makeCard('grove', 2)] },
  ];
  state.playerHand = [makeCard('tide', 8), makeCard('grove', 7), makeCard('star', 5), makeCard('ember', 4), makeCard('tide', 3)];
  state.oppHand = [makeCard('ember', 9), makeCard('grove', 5), makeCard('tide', 6), makeCard('star', 4)];
  state.intent = { leadSuit: 'ember', pushLane: 1, counterSuit: 'tide' };
  state.selectedUid = state.playerHand[0].uid;
  state.log = 'Storm Herald (8) selected — Tide beats Ember on the Lantern Bridge. Click a bridge!';
}

const scene = params.get('scene');
if (scene === 'cover') {
  presetTable();
} else if (scene === 'win' || scene === 'loss') {
  presetTable();
  state.selectedUid = null;
  state.round = 7;
  state.bridgesWon = scene === 'win' ? 11 : 6;
  if (scene === 'win') { state.playerLife = 9; state.oppLife = 0; state.phase = 'won'; }
  else { state.playerLife = 0; state.oppLife = 8; state.phase = 'lost'; }
}
render();

// Exposed for automated play-testing; harmless in normal play.
window.__lanternDuel = { getState: () => state, startDuel, endRound };
