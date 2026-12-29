// 十二位英雄的招式總表。每招：aim 怎麼瞄、range 多遠、cd／mp 每一級多少、hit 幾秒後生效、end 幾秒後能動、run 真的做什麼。
import { lubu, renbaling } from './bruisers.js';
import { nobunaga, zhaoyun } from './lancers.js';
import { hanzo, shangxiang } from './hunters.js';
import { mira, zhuge } from './tricksters.js';
import { luna, zeus } from './voices.js';
import { corgi, xigua } from './paws.js';

const ALL = { lubu, zhaoyun, nobunaga, hanzo, shangxiang, mira, zhuge, zeus, luna, renbaling, xigua, corgi };
export const SKILLS = Object.fromEntries(Object.entries(ALL).map(([id, kit]) => [id, { q: kit.q, w: kit.w, e: kit.e, r: kit.r }]));
export const PASSIVES = Object.fromEntries(Object.entries(ALL).map(([id, kit]) => [id, kit.p]));
