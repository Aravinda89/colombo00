import * as ui from './ui.js';
import * as snd from './audio.js';
import { PLACES, PHRASES } from './content.js';
import { route, progress } from './nav.js';
import { nearestRoad, MAP, findFree } from './world.js';
const place = id => PLACES.find(p => p.id === id), DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const compass = (dx, dz) => DIRS[Math.round(Math.atan2(dx, -dz) / (Math.PI / 4) + 8) % 8];
export class Missions {
  constructor(S, crowd) {
    this.S = S; this.heard = {}; this.t = 0; this.clean = 0;
    const [nx, nz] = findFree(-57, -71, .6), [dx, dz] = findFree(S.tuk.x - 3.2, S.tuk.z + 2.5, 1); this.vendor = crowd.stand(nx, nz, 1.7, { shirt: '#f4f4f0', low: '#7a2e2e', skirt: true, long: false, wave: true }); this.friend = crowd.stand(dx, dz, -1.6, { shirt: '#e77fa3', low: '#2d3440', skirt: true, long: true }); this.crowd = crowd;
  }
  learn(...k) { k.forEach(i => this.S.phrases.add(i)); this.S.save(); }
  begin() { const s = this.S.step; if (s === 'taxi' || s === 'temple') this.S.step = 'meet'; if (!s) this.S.step = 'snack'; if (['find', 'free', 'hunt'].includes(this.S.step)) { this.hideFriend(); if (this.S.step === 'hunt') this.S.step = 'free'; } else if (this.S.step === 'snack') ui.toast('Welcome to Galle Face Green', 'The sea is to the west and Fort is to the north. Dilini is waiting to show you around, but first, get something to eat.', '', 8000); this.enter(); }
  hideFriend() { const i = this.crowd.fixed.indexOf(this.friend); if (i >= 0) this.crowd.fixed.splice(i, 1); }
  enter() {
    const S = this.S, s = S.step; S.mark = null; S.route = null; this.t = 0; S.save(); this.vendor.wave = s === 'snack'; this.friend.wave = s === 'meet';
    if (s === 'snack') { S.mark = { x: this.vendor.x, z: this.vendor.z, n: 'Isso vadai stall' }; ui.task('Your first isso vadai', 'Walk to the prawn-fritter stall by the sea wall and ask the price in Sinhala.', 'Follow the yellow marker'); }
    if (s === 'meet') { S.mark = { x: this.friend.x, z: this.friend.z, n: 'Dilini' }; ui.task('Meet Dilini', 'Dilini is beside your tuk-tuk on the road. Go and say hello.', 'Follow the yellow marker'); }
    if (s === 'taxi') { const g = place('ganga'); this.goal = g; this.plan(); S.mark = { x: S.route.end.x, z: S.route.end.z, n: 'Gangaramaya' }; ui.task('Drive to Gangaramaya', 'Dilini calls the turns in Sinhala. Listen for wamata and dakunata, and keep left.', 'The route is on your map too'); }
    if (s === 'find') ui.task('Find the old lighthouse', 'No marker this time. Go back to Galle Face Green, keep the sea on your left and head north. Pass the Old Parliament with its stone columns, then carry on straight. The tower stands in the middle of the road, with a clock on each side.', 'You can check the map with <kbd>M</kbd>, but it will not show a route');
    if (s === 'free') ui.task('Explore Colombo', `You have found ${S.found.size} of ${PLACES.length} places. Wander, or test yourself.`, '<kbd>F</kbd> gives you a place to find from directions alone');
  }
  plan() { const S = this.S, g = this.goal; S.route = route(S.x, S.z, g.x, g.z); this.prog = 0; this.said = {}; }
  hunt() {
    const S = this.S; if (!['free', 'hunt'].includes(S.step)) return; const far = PLACES.filter(p => { const d = Math.hypot(p.x - S.x, p.z - S.z); return d > 260 && d < 1700 && p !== this.target; }), un = far.filter(p => !S.found.has(p.id)), l = un.length ? un : far, p = this.target = l[Math.random() * l.length | 0], d = Math.hypot(p.x - S.x, p.z - S.z), n = nearestRoad(p.x, p.z, r => r.nd && r.n >= 0, 200); S.step = 'hunt'; this.t = 0; S.mark = null;
    ui.task('Find ' + p.n, `It is about ${Math.round(d / 50) * 50} m ${compass(p.x - S.x, p.z - S.z)} of here${n ? `, near ${MAP.names[n.r.n]}` : ''}.`, 'Use street signs and landmarks. <kbd>F</kbd> picks another place'); snd.soft();
  }
  // things the player can press E on
  use() {
    const S = this.S, near = (p, r) => Math.hypot(p.x - S.x, p.z - S.z) < r; if (S.drive) return null;
    if (near(this.vendor, 3.2)) return { h: '<kbd>E</kbd> Talk to Nihal aiya', f: () => this.snack() };
    if (this.crowd.fixed.includes(this.friend) && near(this.friend, 3)) return { h: '<kbd>E</kbd> Talk to Dilini', f: () => this.meet() }; return null;
  }
  snack() {
    const P = PHRASES, who = 'Nihal aiya'; if (this.S.step !== 'snack') return ui.talk(who, 'Ah, you again! Isso vadai is best while it is hot.', [['Istuti!', null]]);
    const ask = msg => ui.talk(who, msg, [[P.left.siR + '?', () => ask('Wamata? That means "to the left"! To ask the price, say "keeyada".')], [P.howmuch.siR, () => { this.learn('howmuch'); snd.good(); thank('You asked in Sinhala, very good! Here you are, with chilli and onion on top. What do you say?'); }], [P.straight.siR, () => ask('Go straight? Into the sea? To ask the price, say "keeyada".')]]);
    const thank = msg => ui.talk(who, msg, [[P.howmuch.siR, () => thank('You already asked the price! Now say thank you: "istuti".')], [P.thanks.siR, () => { this.learn('thanks'); snd.good(); ui.toast('Two phrases learnt', 'Keeyada means how much, and istuti means thank you. In Tamil: evvalavu and nandri.', 'Press J to see them in both scripts.'); this.S.step = 'meet'; this.enter(); }]]);
    ui.talk(who, 'Ayubowan! Welcome. This is isso vadai: a crisp lentil cake with prawns on top. Do you want one?', [[P.hello.siR + '! Yes please', () => { this.learn('hello'); ask('Good. First ask me how much it costs.'); }]]);
  }
  meet() {
    const S = this.S; if (S.step === 'snack') return ui.talk('Dilini', 'Get an isso vadai first! The stall is by the sea wall. I will wait here.', [['Hari!', () => this.learn('ok')]]); if (S.step !== 'meet') return;
    ui.talk('Dilini', 'Hi! Let us go to Gangaramaya temple. You drive and I will tell you where to turn. Wamata means left. Dakunata means right.', [['Wamata left, dakunata right. Got it', () => this.ride()], ['Which side of the road do we drive on?', () => ui.talk('Dilini', 'The left, always. And watch the arrows painted on the road: many streets here are one-way.', [['Hari, let us go', () => { this.learn('ok'); this.ride(); }]])]]);
  }
  ride() { this.learn('left', 'right'); this.hideFriend(); this.S.enterTuk(true); this.S.step = 'taxi'; this.enter(); snd.good(); }
  say(k) { const n = this.heard[k] = (this.heard[k] || 0) + 1; ui.call(k, n <= 2); snd.soft(); this.learn(k); }
  update(dt) {
    const S = this.S, s = S.step; this.t += dt; if (!s) return;
    if (s === 'taxi' && S.route) {
      const p = progress(S.route, S.x, S.z, this.prog); if (p.off > 38 && this.t > 2) { this.t = 0; this.plan(); S.mark = { x: S.route.end.x, z: S.route.end.z, n: 'Gangaramaya' }; return; } if (p.off < 30) this.prog = p.d; const t = S.route.turns.find(q => q.d > this.prog + 2), left = S.route.len - this.prog;
      if (S.drive && !ui.talking()) { if (t) { const d = t.d - this.prog, id = Math.round(t.d); if (d < 62 && !this.said[id]) { this.said[id] = 1; this.say(t.k); } else if (d < 17 && this.said[id] === 1) { this.said[id] = 2; this.say(t.k); } else if (d > 190 && !this.said['s' + id]) { this.said['s' + id] = 1; this.say('straight'); } } if (left < 32 && !this.said.stop) { this.said.stop = 1; this.say('stop'); } }
      if (left < 16 && S.drive && Math.abs(S.tuk.v) < 1.2 && !ui.talking()) { S.step = 'temple'; S.route = null; S.mark = null; snd.good(); this.temple('We are here. Gangaramaya is one of the busiest temples in the city. What do we do before we go in?'); }
    }
    if (s === 'find') { const p = place('clock'); if (Math.hypot(p.x - S.x, p.z - S.z) < p.r) { snd.good(); S.step = 'free'; S.found.add('clock'); ui.toast('You found it from directions alone', p.f, 'That is how most people here give directions: by landmark, not by street name.', 12000); this.enter(); } else if (this.t > 150 && !this.hinted) { this.hinted = 1; ui.toast('Dilini', `The tower is ${compass(p.x - S.x, p.z - S.z)} of you now, about ${Math.round(Math.hypot(p.x - S.x, p.z - S.z) / 50) * 50} m away.`, 'The minimap always shows north with an N.'); } }
    if (s === 'hunt' && Math.hypot(this.target.x - S.x, this.target.z - S.z) < this.target.r) { snd.good(); S.found.add(this.target.id); ui.toast('Found: ' + this.target.n, this.target.f, this.target.t); S.step = 'free'; this.enter(); }
  }
  temple(msg) { ui.talk('Dilini', msg, [['Keep our shoes on and buy a ticket first', () => this.temple('No, never shoes inside a temple. Try again.')], ['Take off shoes and hats, and cover shoulders and knees', () => { this.S.found.add('ganga'); const g = place('ganga'); ui.toast(g.n, g.f, g.t); this.S.step = 'find'; ui.talk('Dilini', 'Exactly. I am staying here for a while, so you take the tuk-tuk. Meet me later at the old clock tower that used to be a lighthouse. You will find it!', [['Istuti, see you there', () => this.enter()]]); }], ['Turn our backs to the statue for a photo', () => this.temple('Please do not! Posing with your back to a Buddha statue is disrespectful. Try again.')]]); }
}
