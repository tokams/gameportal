import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Deck, validateWords, words } from '../games/draw-and-guess/server/words.ts';
import { Match } from '../games/draw-and-guess/server/match.ts';
import { Room, action, type Peer } from '../server/room.ts';
import { createPortal } from '../server/main.ts';
import WebSocket from 'ws';

function game(size = 2) {
  const players = Array.from({length:size}, (_, i) =>
    ({id:String(i), name:'P'+i, online:true, score:0}));
  return new Match(players, {draw: () => 'TABLE'}, 1, 0);
}

test('the deck validates and draws each prompt once before reshuffling', () => {
  assert.equal(words.length, 100);
  for (const invalid of ['ab','Bat','snow man','abcdefghijkl','cat']) {
    assert.throws(() => validateWords(['cat',invalid]));
  }
  const deck = new Deck();
  let last;
  for (let i = 0; i < 4; i++) {
    const batch = words.map(() => deck.draw());
    assert.notEqual(batch[0], last);
    assert.equal(new Set(batch).size, 100);
    last = batch.at(-1);
  }
});

test('TABLE stays private and a three-way race closes once at the server', () => {
  const match = game(3);
  const [artist, leo, mia] = match.order;
  assert.equal(match.view(artist.id, 2999).answer, undefined);
  match.advance(3000, true);
  assert.equal(match.view(artist.id, 3000).answer, 'TABLE');
  for (const id of ['display', leo.id, mia.id]) {
    const snapshot = match.view(id, 3200);
    assert.equal(snapshot.length, 5);
    assert.ok(!JSON.stringify(snapshot).includes('TABLE'));
  }
  assert.equal(match.guess(artist, 1, 1, 'TABLE', 3100), undefined);
  assert.equal(match.guess(leo, 1, 1, 'chair', 3200), 'wrong');
  for (let attempt = 1; attempt <= 5; attempt++) {
    assert.equal(match.guess(mia, 1, attempt, 'zzzzz', 3200 + attempt), 'wrong');
  }
  assert.equal(match.guess(mia, 1, 6, 'table', 3210), 'slow');
  assert.equal(match.guess(leo, 1, 2, 'tables', 3400), 'invalid');
  assert.equal(match.guess(leo, 1, 2, 'table', 3600), undefined);
  assert.equal(match.guess(leo, 1, 3, ' Table ', 3800), 'won');
  assert.equal(match.guess(mia, 1, 1, 'TABLE', 3800), undefined);
  assert.equal(match.view('display', 3800).answer, 'TABLE');
  assert.deepEqual(match.order.map(p => p.score), [1,1,0]);
  leo.online = false;
  match.advance(9800, true);
  assert.equal(match.artist, mia);
  match.advance(12800, true);
  assert.equal(match.guess(artist, 1, 4, 'TABLE', 12810), undefined);
  assert.equal(match.guess(artist, 2, 1, 'TABLE', 102800), undefined);
  match.advance(102800, true);
  assert.equal(match.view('display', 102800).winner, undefined);
  match.advance(108800, true);
  assert.deepEqual(match.view('display', 108800).ranking?.map(p => p.rank), [1,1,3]);
});

test('extra guesser loss does not pause, required losses freeze time for at most 60 seconds', () => {
  const m = game(3);
  m.advance(3000, true);
  m.order[1].online = false;
  assert.equal(m.advance(4000, true), undefined);
  m.order[2].online = false;
  m.advance(5000, true);
  assert.equal(m.playing, false);
  assert.equal(m.view('display', 20000).remaining, 88000);
  m.order[2].online = true;
  m.advance(20000, true);
  assert.equal(m.deadline, 108000);
  m.artist.online = false;
  m.advance(30000, true);
  assert.equal(m.advance(90000, true), 'expired');
});

function inbox() {
  const packets: object[] = [];
  const peer: Peer = {send(data) { packets.push(structuredClone(data)); },
    end(reason) { packets.push({type:'closed', reason}); }};
  return {peer, packets, latest: () => packets.at(-1) as Record<string, any>,
    key: () => (packets[0] as {key:string}).key};
}

test('lobby isolation, roster cap, invitation rotation, snapshots and disconnect expiry', () => {
  const host = inbox(), other = inbox();
  const room = new Room('https://example.org', host.peer, 0);
  const second = new Room('https://example.org', other.peer, 0);
  const expired = host.latest().link.split('.')[2];
  room.tick(120001);
  const invite = host.latest().link.split('.').at(-1);
  const phones = Array.from({length:9}, inbox);
  assert.ok(room.join(expired, 'No', phones[0].peer, 120002));
  assert.ok(second.join(invite, 'No', phones[0].peer, 120003));
  for (let i = 0; i < 8; i++) {
    assert.equal(room.join(invite, 'P'+i, phones[i].peer, 120010+i), undefined);
    if (i === 0) {
      room.dispatch(host.peer, {type:'start'}, 120010);
      assert.equal(host.latest().phase, 'lobby');
    }
  }
  assert.equal(other.latest().count, 0);
  assert.ok(room.join(invite, 'P8', phones[8].peer, 120060));
  room.dispatch(phones[0].peer, {type:'start'}, 120070);
  assert.equal(host.latest().phase, 'lobby');
  room.dispatch(host.peer, {type:'start'}, 120100);
  assert.ok(room.join(invite, 'P8', phones[8].peer, 120110));
  room.tick(123100);
  const artist = phones.find(p => p.latest()?.role === 'artist')!;
  const guesser = phones.find(p => p.latest()?.role === 'guesser')!;
  const prompt = artist.latest().answer;
  const stroke = action.parse({type:'ink', round:1, seq:1, delta:{op:'stroke',color:'black',size:6,points:[[0,0],[1,1]]}});
  const before = host.packets.length;
  room.dispatch(guesser.peer, stroke, 123120);
  room.dispatch(artist.peer, stroke, 123125);
  room.dispatch(artist.peer, stroke, 123130);
  assert.equal(host.packets.length, before+1);
  assert.equal(host.latest().type, 'ink');
  for (const delta of [{op:'more',points:[[1.1,0]]},{op:'stroke',color:'pink',size:6,points:[[0,0]]}]) {
    assert.equal(action.safeParse({...stroke, delta}).success, false);
  }
  room.disconnect(artist.peer, 123200);
  assert.ok(host.latest().pause);
  const resumed = inbox();
  assert.equal(room.resume(artist.key(), resumed.peer, 123400), undefined);
  assert.equal(resumed.latest().answer, prompt);
  assert.equal(host.latest().answer, undefined);
  assert.equal(guesser.latest().answer, undefined);
  assert.equal(resumed.latest().board.strokes.length, 1);
  assert.equal(guesser.latest().board, undefined);
  room.disconnect(resumed.peer, 124000);
  room.tick(184001);
  assert.equal(host.latest().phase, 'lobby');
  room.disconnect(host.peer, 184002);
  room.tick(244002);
  assert.ok(room.closed);
  second.tick(900001);
  assert.ok(second.closed);
});

test('socket refuses foreign origins and never serves the word list', async t => {
  const server = createPortal('https://gameportal.hereme.no','test').listen(0,'127.0.0.1');
  t.after(() => { server.close(); });
  await new Promise(resolve => server.once('listening', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const host = '127.0.0.1:'+address.port;
  const ws = new WebSocket('ws://'+host+'/socket',{origin:'https://hereme.no'});
  await new Promise<void>(resolve => ws.on('error', error => {
    assert.match(error.message,/403/);
    resolve();
  }));
  const res = await fetch('http://'+host+'/games/draw-and-guess/server/words/en.json');
  assert.equal(res.status,404);
});
