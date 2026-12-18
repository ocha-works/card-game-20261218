// DOM rendering for Lantern Duel. Every screen is rebuilt from state by
// renderApp(); small helper builders keep card/lane markup in one place so
// values, suits and costs are spelled identically everywhere they appear.

import { SUITS, LANE_NAMES, LANE_ICONS, laneScore } from './cards.js';
import { forecastText } from './ai.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// One card face. size: 'hand-card' | 'mini' | 'opp-mini'.
export function buildCardElement(card, size, extraClass = '') {
  const suit = SUITS[card.suit];
  const node = el('div', `card ${size} suit-${card.suit} ${extraClass}`.trim());
  node.dataset.uid = String(card.uid);
  node.title = `${card.name} — ${suit.name}, power ${card.value}, cost ${card.cost}`;
  node.append(el('div', 'cost', String(card.cost)));
  node.append(el('div', 'glyph', suit.glyph));
  node.append(el('div', 'value', String(card.value)));
  node.append(el('div', 'suit-name', suit.name));
  node.append(el('div', 'card-name', card.name));
  return node;
}

function buildLifeBlock(who, label, sub, life, maxLife, side) {
  const wrap = el('div', `fighter ${side}`);
  const text = el('div', 'who');
  text.append(document.createTextNode(label));
  text.append(el('small', '', sub));
  const lifeWrap = el('div', 'life-wrap');
  const bar = el('div', 'life-bar');
  const fill = el('div', `life-fill ${who}`);
  fill.style.width = `${Math.max(0, Math.min(100, (life / maxLife) * 100))}%`;
  bar.append(fill);
  lifeWrap.append(bar, el('div', 'life-num', `♥ ${life} / ${maxLife}`));
  if (side === 'right') wrap.append(lifeWrap, text);
  else wrap.append(text, lifeWrap);
  return wrap;
}

function buildLaneElement(state, laneIndex, handlers) {
  const lane = state.lanes[laneIndex];
  const oppScore = laneScore(lane.opp, lane.player);
  const playerScore = laneScore(lane.player, lane.opp);
  const isPush = state.intent && state.intent.pushLane === laneIndex && state.phase === 'play';

  const node = el('section', 'lane');
  if (isPush) node.classList.add('push-target');
  if (state.phase === 'play' && state.selectedUid !== null) node.classList.add('targetable');
  if (state.kbLane === laneIndex && state.phase === 'play') node.classList.add('kb-focus');
  node.dataset.lane = String(laneIndex);
  node.addEventListener('click', () => handlers.onLaneClick(laneIndex));

  const head = el('div', 'lane-head');
  const name = el('div', 'lane-name', `${LANE_ICONS[laneIndex]} ${LANE_NAMES[laneIndex]}`);
  if (isPush) name.append(el('span', 'push-flag', '⚠ KEEPER PUSHES HERE'));
  head.append(name, el('div', 'lane-key', `key ${'QWE'[laneIndex]}`));
  node.append(head);

  const oppZone = el('div', 'lane-zone opp-zone');
  if (lane.opp.length === 0) oppZone.append(el('div', 'zone-empty', '— keeper side —'));
  for (const card of lane.opp) {
    oppZone.append(buildCardElement(card, 'mini', state.recentUids.has(card.uid) ? 'just-revealed' : ''));
  }
  node.append(oppZone);

  const mid = el('div', 'lane-mid');
  const chip = el('div', 'score-chip');
  if (playerScore.total > oppScore.total) chip.classList.add('winning');
  if (playerScore.total < oppScore.total) chip.classList.add('losing');
  const oppSpan = el('span', 'opp-score', String(oppScore.total));
  const playerSpan = el('span', 'player-score', String(playerScore.total));
  chip.append(oppSpan, document.createTextNode('  vs  '), playerSpan);
  mid.append(chip);
  node.append(mid);

  const notes = [...oppScore.notes.map((n) => `Keeper: ${n}`), ...playerScore.notes.map((n) => `You: ${n}`)];
  node.append(el('div', 'lane-notes', notes.join('   ·   ')));

  const playerZone = el('div', 'lane-zone player-zone');
  if (lane.player.length === 0) playerZone.append(el('div', 'zone-empty', state.selectedUid !== null ? '▶ play selected card here' : '— your side —'));
  for (const card of lane.player) {
    playerZone.append(buildCardElement(card, 'mini', state.recentUids.has(card.uid) ? 'just-played' : ''));
  }
  node.append(playerZone);
  return node;
}

function buildTitleScreen(handlers) {
  const screen = el('div', 'title-screen');
  screen.append(el('div', 'lantern-row', '✦ ✦ ✦'));
  screen.append(el('h1', 'game-title', 'LANTERN DUEL'));
  screen.append(el('div', 'game-subtitle', '— THREE BRIDGES —'));
  screen.append(el('p', 'title-blurb',
    'A card duel on three river bridges. The Keeper telegraphs every push — read the forecast, ' +
    'answer with the counter-suit, and burn their lanterns down from 20 ♥ before yours go out.'));

  const triangle = el('div', 'suit-triangle');
  triangle.innerHTML =
    '<span class="e">▲ Ember</span> beats <span class="g">◆ Grove</span> beats ' +
    '<span class="t">● Tide</span> beats <span class="e">▲ Ember</span> · <span class="s">★ Star</span> is wild &amp; cheap';
  screen.append(triangle);

  const how = el('div', 'how-to');
  const cards = [
    ['1 · Read the forecast', 'Each round the Keeper announces which bridge it pushes and with which suit. The forecast never lies.'],
    ['2 · Play to bridges', 'Spend lanterns (energy) to play cards. Majority suit that beats theirs: +3. A pair: +2. Three of a suit: +4.'],
    ['3 · Win bridges, deal damage', 'Higher total takes the bridge and deals 2 + margin÷3 damage. Winning two bridges beats one blowout.'],
  ];
  for (const [title, body] of cards) {
    const card = el('div', 'how-card');
    card.append(el('h3', '', title), el('p', '', body));
    how.append(card);
  }
  screen.append(how);

  const start = el('button', 'btn', '▶  Start the duel');
  start.id = 'start-btn';
  start.addEventListener('click', handlers.onStart);
  screen.append(start);

  const controls = el('div', 'title-controls');
  controls.innerHTML =
    'Mouse: click a card, then a bridge &nbsp;·&nbsp; Keys <span class="key">1</span>–<span class="key">7</span> select, ' +
    '<span class="key">Q</span><span class="key">W</span><span class="key">E</span> play, ' +
    '<span class="key">Space</span> end round, <span class="key">M</span> sound, <span class="key">R</span> restart';
  screen.append(controls);
  return screen;
}

function buildEndOverlay(state, handlers) {
  const won = state.phase === 'won';
  const overlay = el('div', 'end-overlay');
  const panel = el('div', `end-panel${won ? '' : ' lost'}`);
  panel.append(el('div', 'end-glyph', won ? '✦ ✦ ✦' : '☾'));
  panel.append(el('div', 'end-title', won ? 'YOU WIN!' : 'YOU LOSE'));
  panel.append(el('p', 'end-sub', won
    ? 'The Keeper\'s lanterns gutter out. All three bridges glow with your light tonight.'
    : 'Your lanterns sink into the river mist. The Keeper keeps the bridges… this time.'));
  const stats = el('div', 'end-stats');
  const statData = [
    [String(Math.max(0, state.playerLife)), 'YOUR ♥ LEFT'],
    [String(Math.max(0, state.oppLife)), 'KEEPER ♥ LEFT'],
    [String(state.round), 'ROUNDS'],
    [String(state.bridgesWon), 'BRIDGES WON'],
  ];
  for (const [num, cap] of statData) {
    const stat = el('div', 'end-stat');
    stat.append(el('div', 'num', num), el('div', 'cap', cap));
    stats.append(stat);
  }
  panel.append(stats);
  const again = el('button', 'btn', '↻  Duel again');
  again.id = 'again-btn';
  again.addEventListener('click', handlers.onStart);
  panel.append(again);
  overlay.append(panel);
  return overlay;
}

function buildTable(state, handlers) {
  const frag = document.createDocumentFragment();

  const top = el('div', 'topbar');
  top.append(buildLifeBlock('player', 'YOU', 'Lantern keeper of the west bank', state.playerLife, state.maxLife, 'left'));
  const badge = el('div', 'round-badge');
  badge.append(el('div', 'round-num', `ROUND ${state.round}`));
  badge.append(el('div', 'round-sub', state.phase === 'play' ? 'your move' : state.phase === 'resolve' ? 'bridges clash…' : 'duel over'));
  top.append(badge);
  top.append(buildLifeBlock('opp', 'THE KEEPER', 'Rival of the three bridges', state.oppLife, state.maxLife, 'right'));
  frag.append(top);

  if (state.intent && (state.phase === 'play' || state.phase === 'resolve')) {
    const fc = forecastText(state);
    const banner = el('div', 'forecast');
    banner.append(el('span', 'tag', 'FORECAST'));
    banner.append(el('span', 'headline', fc.headline));
    banner.append(el('span', 'hint', fc.hint));
    frag.append(banner);
  }

  const oppRow = el('div', 'opp-hand-row');
  oppRow.append(el('div', 'row-label', 'KEEPER HAND'));
  const oppHand = el('div', 'opp-hand');
  for (const card of state.oppHand) oppHand.append(buildCardElement(card, 'opp-mini'));
  if (state.oppHand.length === 0) oppHand.append(el('div', 'zone-empty', 'hand empty'));
  oppRow.append(oppHand);
  const deck = el('div', 'deck-pile');
  deck.append(el('small', '', 'DECK'), el('div', '', String(state.oppDeck.length)));
  oppRow.append(deck);
  const soundBtn = el('button', 'btn ghost', state.soundOn ? '🔊 Sound on (M)' : '🔇 Sound off (M)');
  soundBtn.id = 'sound-btn';
  soundBtn.style.marginLeft = 'auto';
  soundBtn.addEventListener('click', handlers.onToggleSound);
  oppRow.append(soundBtn);
  frag.append(oppRow);

  const lanes = el('div', 'lanes');
  for (let i = 0; i < 3; i++) lanes.append(buildLaneElement(state, i, handlers));
  frag.append(lanes);

  const bottom = el('div', 'bottom-bar');
  const energyBox = el('div', 'energy-box');
  energyBox.append(el('div', 'energy-label', 'LANTERNS'));
  const pips = el('div', 'energy-pips');
  for (let i = 0; i < state.maxEnergy; i++) {
    const pip = el('span', i < state.energy ? '' : 'spent', '✦');
    pips.append(pip);
  }
  energyBox.append(pips);
  energyBox.append(el('div', 'energy-num', `${state.energy} / ${state.maxEnergy} energy`));
  bottom.append(energyBox);

  const hand = el('div', 'player-hand');
  state.playerHand.forEach((card, index) => {
    const classes = [];
    if (state.selectedUid === card.uid) classes.push('selected');
    if (card.cost > state.energy || state.phase !== 'play') classes.push('unaffordable');
    const node = buildCardElement(card, 'hand-card', classes.join(' '));
    node.append(el('div', 'hotkey', String(index + 1)));
    node.addEventListener('click', () => handlers.onCardClick(card.uid));
    hand.append(node);
  });
  if (state.playerHand.length === 0) hand.append(el('div', 'zone-empty', 'hand empty — end the round to draw'));
  bottom.append(hand);

  const actions = el('div', 'action-box');
  const endBtn = el('button', 'btn', state.phase === 'resolve' ? 'Clashing…' : 'End round ▶');
  endBtn.id = 'end-btn';
  endBtn.disabled = state.phase !== 'play';
  endBtn.addEventListener('click', handlers.onEndRound);
  actions.append(endBtn);
  actions.append(el('div', 'log-line', state.log));
  bottom.append(actions);
  frag.append(bottom);

  return frag;
}

export function renderApp(root, state, handlers) {
  root.replaceChildren();
  if (state.phase === 'title') {
    root.append(buildTitleScreen(handlers));
    return;
  }
  root.append(buildTable(state, handlers));
  if (state.phase === 'won' || state.phase === 'lost') {
    root.append(buildEndOverlay(state, handlers));
  }
}

// Floating damage / bonus text over a lane (purely cosmetic).
export function spawnFloatNote(laneIndex, text, color) {
  const lane = document.querySelector(`.lane[data-lane="${laneIndex}"]`);
  if (!lane) return;
  const note = el('div', 'float-note', text);
  note.style.color = color;
  note.style.left = '50%';
  note.style.top = '38%';
  note.style.transform = 'translateX(-50%)';
  lane.append(note);
  setTimeout(() => note.remove(), 1600);
}
