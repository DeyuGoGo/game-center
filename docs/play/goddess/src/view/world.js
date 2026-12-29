// 把整個場景組起來：地面、水、樹、光線。遊戲和看圖用的頁面都用這一份。
import * as THREE from '../../vendor/three.module.min.js';
import { Stage } from './stage.js';
import { buildLand } from './land.js';
import { Water } from './water.js';
import { Grove } from './trees.js';
import { U, stepFlashes } from './light.js';
import { Cast } from './cast.js';
import { Vfx } from './vfx.js';
import { Marks } from './marks.js';
import { Props } from './props.js';
import { Goddess } from './goddess.js';
import { Grass } from './grass.js';
import { Motes } from './motes.js';
import { applyMood, moodAt } from './mood.js';

export class World {
  constructor(canvas, manager = new THREE.LoadingManager()) {
    this.stage = new Stage(canvas); this.loader = new THREE.TextureLoader(manager); this.time = 0; this.night = .4; this.gloom = 0;
    this.land = buildLand(this.stage, this.loader); this.water = new Water(this.stage, this.land); this.grass = new Grass(this.stage, this.land);
    this.cast = new Cast(this.stage, this.loader); this.marks = new Marks(this.stage); this.vfx = new Vfx(this.stage, this.loader); this.motes = new Motes(this.stage, this.land, this.vfx); this.props = new Props(this); this.grove = new Grove(this); this.goddess = new Goddess(this.stage, this.loader); this.tint = [1, 1, 1];
  }
  async load(...units) { await Promise.all([this.vfx.ready().then(() => this.motes.ready()), this.props.load(), this.grove.load(), this.goddess.load(), ...units.map(u => this.cast.load(...[u].flat()))]); }
  // night：一整晚走到哪裡（0～1）
  step(dt, night = this.night) {
    this.time += dt; this.night = night; U.uTime.value = this.time;
    this.mood = moodAt(night, this.gloom); applyMood(this.mood); stepFlashes(dt);
    this.stage.moveCamera(dt, this.time);
    U.uFogRange.value.set(this.stage.dist * .95, this.stage.dist * 1.9);
    const m = this.mood, bright = i => Math.min(1.1, m.sunColor[i] * .8 + m.sky[i] * 1.1); this.tint = [bright(0), bright(1), bright(2)]; // 沒有打光的平面圖，照當下的天色調暗
    this.cast.screens.begin(dt); this.props.step(dt); this.grove.step(); this.goddess.step(dt); this.water.step(dt);
  }
  // 這一格要畫的都放好之後呼叫
  settle(dt) { this.cast.flush(); this.marks.flush(); this.grass.flush(); this.vfx.step(dt); }
  render(dt) { this.stage.render(dt, this.mood); }
}
