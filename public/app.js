import { board, guess } from './controls.js';

const screen = document.querySelector('#screen');
const connection = document.querySelector('#connection');
const notice = document.querySelector('#notice');
const phone = location.pathname === '/join';
const selectedGame = new URLSearchParams(location.search).get('game') ?? undefined;
const [room, key] = location.hash.slice(1).split('.');
const storageKey = 'gameportal.controller';
let brush;
let session, socket, retry, watchdog, view, controller, received, feedbackTimer, lostAt;
const display = '<img class="brand" src="/wordmark.png" alt="Gameportal">';

function viewport() {
  const v = window.visualViewport;
  screen.style.height = (v?.height ?? innerHeight) + 'px';
  screen.style.top = (v?.offsetTop ?? 0) + 'px';
}
window.visualViewport?.addEventListener('resize', viewport);
window.visualViewport?.addEventListener('scroll', viewport);
window.addEventListener('resize', viewport);
viewport();
// iOS can rubber-band a fixed root even when there is no scrollable content.
document.addEventListener('touchmove', event => {
  if (event.cancelable && !event.target.closest('input')) event.preventDefault();
}, {passive:false});


function reset() {
  controller?.destroy?.();
  controller = null;
  view = null;
  notice.textContent = '';
  connection.hidden = true;
  screen.replaceChildren();
}

function catalog() {
  reset();
  screen.append(document.querySelector('#catalog').content.cloneNode(true));
  const cards = [...screen.querySelectorAll('.card')];
  for (const [index, card] of cards.entries()) {
    card.onclick = () => gameOptions(card);
    card.onkeydown = event => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      cards[(index + (event.key === 'ArrowRight' ? 1 : -1) + cards.length) % cards.length].focus();
    };
  }
  cards[0].focus({preventScroll:true});
}

function gameOptions(card) {
  const game = card.dataset.game;
  reset();
  screen.innerHTML = `<section class="center options">
    <h1></h1>
    <button class="primary">Host game</button>
    <a class="join-link" href="/join?game=${encodeURIComponent(game)}">Join with code</a>
    <button class="back">Back to catalog</button></section>`;
  screen.querySelector('h1').textContent = card.querySelector('strong').textContent;
  screen.querySelector('h1').before(card.querySelector('img').cloneNode());
  const host = screen.querySelector('.primary');
  host.onclick = () => connect({type:'create', game});
  host.focus({preventScroll:true});
  const choices = [...screen.querySelectorAll('button, a')];
  for (const [index, choice] of choices.entries()) choice.onkeydown = event => {
    if (event.key === 'Escape') return catalog();
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    choices[(index + (event.key === 'ArrowDown' ? 1 : -1) + choices.length) % choices.length].focus();
  };
  screen.querySelector('.back').onclick = catalog;
}

function join(message = '', name = '', code = '') {
  reset();
  const manual = !room || !key;
  const card = [...document.querySelector('#catalog').content.querySelectorAll('.card')]
    .find(card => card.dataset.game === selectedGame);
  if (manual && selectedGame && !card) return ended('Game unavailable');
  screen.innerHTML = `<section class="center">${display}<h1>${manual ? 'Join game' : 'Draw &amp; Guess'}</h1>
    <form>${manual ? `<label for="code">Game code</label>
    <input id="code" required inputmode="numeric" autocomplete="off" enterkeyhint="next"
      pattern="[0-9]{3} ?[0-9]{3}" title="Enter the six digits shown on the TV" placeholder="6-digit code">` : ''}
    <label for="nickname">Your name</label>
    <input id="nickname" required maxlength="16" autocomplete="nickname" autocorrect="off" placeholder="Nickname">
    <small role="alert"></small><button class="primary">Join</button>
    <a class="back" href="/">Back to catalog</a></form></section>`;
  if (card) screen.querySelector('h1').textContent = card.querySelector('strong').textContent;
  const input = screen.querySelector('#nickname');
  const digits = screen.querySelector('#code');
  if (digits) {
    digits.value = code;
    digits.onkeydown = event => {
      if (event.key === 'Enter' && digits.validity.valid) {
        event.preventDefault();
        input.focus({preventScroll:true});
      }
    };
    if (message !== 'Name taken') digits.focus({preventScroll:true});
  }
  if (message === 'Name taken') input.focus({preventScroll:true});
  input.value = name;
  screen.querySelector('small').textContent = message;
  screen.querySelector('form').onsubmit = event => {
    event.preventDefault();
    const name = input.value.trim();
    if (!name) {
      screen.querySelector('small').textContent = 'Enter your name.';
      return input.focus({preventScroll:true});
    }
    connect(digits ? {type:'joinCode', code:digits.value.replace(' ', ''), game:selectedGame, name}
      : {type:'join', room, key, name});
  };
}

function ended(reason) {
  reset();
  session = null;
  if (phone) sessionStorage.removeItem(storageKey);
  screen.innerHTML = `<section class="center">${display}<h1></h1>${phone
    ? '<a class="join-link primary" href="/join">Join with code</a><a class="back" href="/">Back to catalog</a>'
    : '<button class="primary">Back to catalog</button>'}</section>`;
  screen.querySelector('h1').textContent = reason;
  if (!phone) screen.querySelector('button').onclick = catalog;
}

function send(data) {
  if (socket?.readyState === WebSocket.OPEN && socket.bufferedAmount < 65536) socket.send(JSON.stringify(data));
  else if (socket) lost(socket);
}

function lost(ws, reason) {
  if (socket !== ws) return;
  socket = null;
  ws.close();
  clearTimeout(watchdog);
  reset();
  if (session) {
    if (reason) return ended(reason);
    lostAt ??= Date.now();
    if (Date.now() - lostAt > 65000) return ended('Connection lost');
    connection.hidden = false;
    if (phone && document.hidden) return;
    retry = setTimeout(() => connect({type:'resume', ...session}), 900);
  } else if (phone) {
    if (!ws.joinCode && reason && !['Name taken','Check your name or invitation'].includes(reason)) return ended(reason);
    join(reason || 'Unable to connect. Try again.', ws.nickname, ws.joinCode);
  } else {
    screen.innerHTML = '<section class="center"><h1></h1><button class="primary">Retry</button><button>Catalog</button></section>';
    screen.querySelector('h1').textContent = reason || 'Unable to open the room';
    screen.querySelector('.primary').onclick = () => connect({type:'create',game:'draw-and-guess'});
    screen.querySelector('button:last-child').onclick = catalog;
  }
}

function connect(first) {
  reset();
  clearTimeout(retry);
  if (first.type === 'resume') connection.hidden = false;
  else screen.innerHTML = '<section class="center">Connecting…</section>';
  const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/socket');
  ws.nickname = first.name;
  ws.joinCode = first.code;
  socket = ws;
  function arm(ms) {
    clearTimeout(watchdog);
    watchdog = setTimeout(() => lost(ws), ms);
  }
  arm(10000);
  ws.onopen = () => { if (socket === ws) send(first); };
  ws.onclose = event => lost(ws, event.code === 4001 ? event.reason : undefined);
  ws.onmessage = event => {
    if (ws !== socket) return;
    arm(16000);
    const packet = JSON.parse(event.data);
    if (packet.type === 'session') {
      session = {room:packet.room, key:packet.key};
      if (phone) {
        sessionStorage.setItem(storageKey, JSON.stringify(session));
        history.replaceState(null, '', '/join');
      }
    }
    if (packet.type === 'view') {
      lostAt = null;
      connection.hidden = true;
      render(packet);
    }
    if (packet.type === 'ink' && packet.round === view?.round) controller?.receive?.(packet);
    if (packet.type === 'feedback') controller?.feedback?.(packet);
    if (packet.type === 'notice') {
      notice.textContent = packet.message;
      clearTimeout(feedbackTimer);
      feedbackTimer = setTimeout(() => { notice.textContent = ''; }, 1700);
    }
  };
}

function suspend() {
  if (socket && session) lost(socket);
}
window.addEventListener('offline', suspend);
window.addEventListener('pagehide', suspend);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (phone) suspend();
  }
  else if (session && (!socket || performance.now() - received > 10000)) {
    if (socket) lost(socket);
    connect({type:'resume', ...session});
  }
});

const button = (action, text, primary = false, disabled = false) =>
  `<button data-action="${action}" class="${primary ? 'primary' : ''}" ${disabled ? 'disabled' : ''}>${text}</button>`;
function start(v) { return button('start', v.phase === 'scores' ? 'Play again' : 'Start', true, !v.canStart); }
const exit = button('exit', 'Exit to catalog');
const lobbyButton = button('lobby', 'Lobby');

function lobby(v) {
  return `<section class="lobby">
    <div class="invite">${v.qr ? `<a target="_blank" rel="noopener" href="${v.link}" aria-label="Join by phone"><img alt="Scan to join" src="${v.qr}"></a>
      <p>Scan or enter this code at<br>${location.host}</p>
      <b class="game-code">${v.code.slice(0,3)} ${v.code.slice(3)}</b>`
      : '<h2>Room full</h2>'}</div>
    <div class="roster"><h1>Draw &amp; Guess</h1><p>One person draws. Everyone else guesses.</p>
    <h2>${v.count} player${v.count === 1 ? '' : 's'} connected</h2>
    <ul>${v.players.map(p => `<li class="${p.online ? '' : 'away'}">${p.name}${p.online ? '' : ' · away'}</li>`).join('')}</ul>
    ${v.canStart ? '' : `<small>Waiting for ${v.count === 1 ? 'one more' : 'players'}</small>`}
    <nav>${start(v)}${exit}</nav></div></section>`;
}

function scores(v) {
  const two = v.total === 2;
  return `<section class="center scores"><h2 class="eyebrow">Match complete</h2>
    <h1>${two ? 'You solved ' + v.solved + ' of 2' : 'Final scores'}</h1>
    <ol>${v.ranking.map(p => `<li><span>${two ? '' : p.rank + '. '}${p.name}</span><b>${p.score}</b></li>`).join('')}</ol>
    ${phone ? '<p>Watch the TV</p>' : `<nav>${start(v)}${lobbyButton}${exit}</nav>`}</section>`;
}

const canvas = '<canvas aria-label="Drawing board"></canvas>';
const tools = `<div class="tools">
  <div>${['black','red','blue','green'].map(c => `<button aria-label="${c}" data-color="${c}"></button>`).join('')}
  <button aria-label="Medium" data-size="6">●</button><button aria-label="Thick" data-size="14">●</button></div>
  <div><button data-color="white">Eraser</button><button data-op="undo">Undo</button><button data-op="clear">Clear</button></div>
  </div>`;

function round(v) {
  const result = v.phase === 'result';
  const title = result ? (v.winner ? v.winner + ' got it!' : 'Time’s up!') : v.artist + ' is drawing';
  const next = v.next ? 'Next artist · ' + v.next : 'Scores coming up';
  const time = '<time></time>';
  if (v.pause) return `<section class="center"><h2 class="eyebrow">Game paused</h2>
    <h1>Waiting for reconnection</h1>${time}${phone ? '' : lobbyButton}</section>`;
  if (v.phase === 'countdown') return `<section class="center countdown"><h2 class="eyebrow">Round ${v.turn} of ${v.total}</h2>
    <h1>${v.role === 'artist' ? 'You draw next' : title}</h1>${time}</section>`;
  if (!phone) return `<section class="tv"><header><h1>${title}</h1>${time}</header>
    ${canvas}<footer>${lobbyButton}<div>${result ? v.answer : '_ '.repeat(v.length).trim()}
    ${result ? '<small>'+next+'</small>' : ''}</div><small>${v.turn} / ${v.total}</small></footer></section>`;
  if (result) return `<section class="center"><h2>${title}</h2><h1>${v.answer}</h1><p>${next}</p>${time}</section>`;
  if (v.role === 'artist') return `<section class="artist"><header><h1>Draw <b>${v.answer}</b></h1>${time}</header>
    <p>No letters or numbers</p>${canvas}${tools}</section>`;
  return `<section class="center guess"><header><h1>Guess the word</h1>${time}</header>
    <label class="entry"><span class="slots" aria-hidden="true">${'<span></span>'.repeat(v.length)}</span>
    <input id="guess" aria-label="Guess the word" inputmode="text" autocomplete="off" autocapitalize="characters"
      autocorrect="off" spellcheck="false"><small>Tap to type</small></label>
    <p id="feedback" role="status"></p></section>`;
}

function clock() {
  const target = screen.querySelector('time');
  if (!view || !target) return;
  const n = Math.max(0, Math.ceil(((view.pause || view.remaining) - (performance.now() - received))/1000));
  const text = view.phase === 'countdown' && !view.pause ? String(n || 'Go!') :
    String(Math.floor(n/60)).padStart(2,'0') + ':' + String(n%60).padStart(2,'0');
  if (target.textContent !== text) target.textContent = text;
}
setInterval(clock, 100);

function render(v) {
  const keepInput = view?.phase === 'play' && v.phase === 'play' && v.role === 'guesser' &&
    view.round === v.round && !view.pause && !v.pause;
  if (view?.round !== v.round) brush = {color:'black', size:6};
  received = performance.now();
  view = v;
  if (keepInput) return clock();
  controller?.destroy?.();
  controller = null;
  if (v.phase === 'lobby') screen.innerHTML = phone ? `<section class="center">${display}
    <h1>${v.name}</h1><h2 class="eyebrow">Watch the TV</h2></section>` : lobby(v);
  else if (v.phase === 'scores') screen.innerHTML = scores(v);
  else screen.innerHTML = round(v);

  for (const el of screen.querySelectorAll('[data-action]')) el.onclick = () => {
    const type = el.dataset.action;
    if (type === 'exit' && !confirm('Close this room for everyone?')) return;
    if (type === 'lobby' && v.phase !== 'scores' && !confirm('End the match and return to the lobby?')) return;
    send({type});
    if (type === 'exit') {
      socket.close();
      socket = null;
      session = null;
      clearTimeout(watchdog);
      catalog();
    }
  };
  const surface = screen.querySelector('canvas');
  if (surface) controller = board(surface, v.board, phone ? data => send({...data, round:v.round}) : null, brush);
  if (screen.querySelector('#guess')) controller = guess(v, send);
  screen.querySelector('.primary:enabled')?.focus({preventScroll:true});
  clock();
}

if (!phone) catalog();
else if (room && key) join();
else if (sessionStorage.getItem(storageKey)) {
  session = JSON.parse(sessionStorage.getItem(storageKey));
  connect({type:'resume', ...session});
} else join();
