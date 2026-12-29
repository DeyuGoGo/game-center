// 兩種玩法、同一個接口。LocalLink：自己玩，房間就在這台電腦裡。RemoteLink：連到伺服器。
// 會送出的事件：room 房間變了、start 開打、turn 收到一拍、say 有人說話、err 出錯、pause 暫停、lost 斷線、back 接回來、gone 房間沒了、drift 算出來不一樣
import { Room, Turns, tidy } from './room.js';

const RETRY = 1500, TRIES = 40, SEAT = 'await-goddess-seat';
class Link {
  constructor() { this.on = {}; this.room = null; this.me = null; }
  emit(name, data) { this.on[name]?.(data); }
}

export class LocalLink extends Link {
  constructor(name) { super(); this.local = true; this.me = 'me'; this.home = new Room(); this.home.join(this.me, name); this.home.fill(this.me); }
  show() { this.room = this.home.view(); this.emit('room', this.room); }
  open() { this.show(); }
  edit(name, ...args) { this.home[name](this.me, ...args); this.show(); }
  pick(hero, style) { this.edit('pick', hero, style); }
  ready(on) { this.edit('ready', on); }
  hard(v) { this.edit('setHard', v); }
  bot() { this.edit('addBot'); }
  kick(i) { this.edit('remove', i); }
  go() { const info = this.home.start(this.me); if (!info) return; this.turns = new Turns(); this.show(); this.emit('start', { ...info, seat: this.home.playerOf(this.me) }); this.seat = this.home.playerOf(this.me); }
  order(c) { const t = tidy(c); if (t) this.turns?.put(this.seat, t); }
  next() { return this.turns.next(); }
  mark() {}
  say(text) { const s = this.home.seats[0]; this.emit('say', { name: s.name, hero: s.hero, text }); }
  pause(on) { this.paused = on; this.emit('pause', { by: on ? '你' : null }); }
  over() {}
  end() { this.paused = false; this.home.reset(); this.show(); }
  leave() { this.turns = null; }
}

export class RemoteLink extends Link {
  constructor(name, { code = '', make = false, again = null } = {}) { super(); this.name = name; this.first = again ? { t: 'again', ...again } : make ? { t: 'make', name } : { t: 'join', name, code }; this.tries = 0; }
  open() {
    const ws = this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    ws.onopen = () => { this.tries = 0; this.send(this.me ? { t: 'again', id: this.me, code: this.code } : this.first); };
    ws.onmessage = e => this.take(JSON.parse(e.data));
    ws.onclose = () => this.dropped(ws);
  }
  dropped(ws) {
    if (this.left || ws !== this.ws) return;
    if (!this.me && !this.tries) { this.left = true; this.emit('err', '連不上伺服器。'); return; }
    if (this.tries++ > TRIES) { this.emit('gone'); return; }
    this.emit('lost', this.tries); this.timer = setTimeout(() => this.open(), RETRY);
  }
  send(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  take(m) {
    if (m.t === 'f') this.emit('turn', m);
    else if (m.t === 'you') { this.me = m.id; this.code = m.code; sessionStorage.setItem(SEAT, JSON.stringify({ id: m.id, code: m.code })); this.emit('back'); }
    else if (m.t === 'room') { this.room = m; this.emit('room', m); }
    else if (m.t === 'gone') { forget(); this.left = true; this.emit('gone', !!m.out); }
    else if (m.t === 'err') { if (!this.me) { this.left = true; this.ws.close(); } this.emit('err', m.text); }
    else this.emit(m.t, m);
  }
  pick(hero, style) { this.send({ t: 'pick', hero, style }); }
  ready(on) { this.send({ t: 'ready', on }); }
  hard(v) { this.send({ t: 'hard', v }); }
  bot() { this.send({ t: 'bot' }); }
  kick(i) { this.send({ t: 'kick', i }); }
  go() { this.send({ t: 'go' }); }
  order(c) { const t = tidy(c); if (t) this.send({ t: 'c', c: t }); }
  mark(n, h) { this.send({ t: 'd', n, h }); }
  say(text) { this.send({ t: 'say', text }); }
  pause(on) { this.send({ t: 'pause', on }); }
  over() { this.send({ t: 'over' }); }
  end() { this.send({ t: 'end' }); }
  leave() { this.left = true; clearTimeout(this.timer); forget(); this.send({ t: 'leave' }); this.ws?.close(); }
}
const forget = () => sessionStorage.removeItem(SEAT);
// 重新整理網頁之後，還在同一局裡就接回去
export const lastSeat = () => { try { const s = JSON.parse(sessionStorage.getItem(SEAT)); return s?.id && s.code ? { id: s.id, code: s.code } : null; } catch { return null; } };
