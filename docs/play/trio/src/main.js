import { isMuted, toggleAudio, unlockAudio } from './audio.js';
// 進入點：把選角與單局流程接到畫面上。
import { DEFAULT_TEAM, RULES } from './data.js';
import { newRun, fight, afterBattle, applyPick, battleUnits, previewUnits, isValidTeam } from './run.js';
import { renderUnits, renderStages, playLog, showPick, showEnd, showTeamSelect } from './ui.js';
import { EMPTY_STATS, battleStats, mergeStats } from './stats.js';

const params = new URLSearchParams(location.search);

const seedFromUrl = () => {
  const seed = Number(params.get('seed'));
  return Number.isInteger(seed) && seed > 0 ? seed : Math.floor(Math.random() * 1e9) + 1;
};

// 網址的 team 參數是外部輸入：不合法就改用預設隊伍，並在畫面上說明。
function teamFromUrl() {
  const raw = params.get('team');
  if (raw === null) return { team: DEFAULT_TEAM, notice: '' };
  const team = raw.split(',');
  if (isValidTeam(team)) return { team, notice: '' };
  return { team: DEFAULT_TEAM, notice: `網址的 team 參數「${raw}」不合法，已改用預設隊伍。` };
}

const fromUrl = teamFromUrl();
const view = { run: null, team: fromUrl.team, notice: fromUrl.notice, speed: 1, player: null, lastStats: EMPTY_STATS, totals: EMPTY_STATS };

function selectScreen() {
  document.getElementById('battle-notes').hidden = true;
  renderStages({ stage: 1, phase: 'battle', seed: null, team: view.team });
  renderUnits(previewUnits(view.team), null, 'VS');
  showTeamSelect(view.team, toggleHero, startRun, view.notice);
}

// 點已選的角色取消；沒選滿時點未選的加入。
function toggleHero(id) {
  const chosen = view.team.includes(id);
  if (!chosen && view.team.length >= RULES.teamSize) return;
  view.team = chosen ? view.team.filter((h) => h !== id) : [...view.team, id];
  view.notice = '';
  selectScreen();
}

function startRun() {
  if (!isValidTeam(view.team)) return;
  unlockAudio();
  view.run = newRun(seedFromUrl(), view.team);
  view.lastStats = EMPTY_STATS;
  view.totals = EMPTY_STATS;
  document.getElementById('roster').open = false;
  window.scrollTo(0, 0);
  startBattle();
}

function startBattle() {
  renderStages(view.run);
  const result = fight(view.run);
  view.player = playLog(result.log, () => view.speed, () => {
    view.run = afterBattle(view.run, result);
    view.lastStats = battleStats(result.log);
    view.totals = mergeStats(view.totals, view.lastStats);
    afterBattleScreen();
  });
}

function afterBattleScreen() {
  renderStages(view.run);
  if (view.run.phase !== 'pick') {
    showEnd(view.run, selectScreen, view.totals);
    return;
  }
  const nextUnits = battleUnits({ ...view.run, stage: view.run.stage + 1 });
  renderUnits(nextUnits, null, '整備中', null, nextUnits.filter(u => u.side === 'hero'));
  showPick(view.run, (offer) => {
    view.run = applyPick(view.run, offer);
    if (view.run.phase === 'pick') afterBattleScreen();
    else {
      window.scrollTo(0, 0);
      startBattle();
    }
  }, view.lastStats);
}

document.querySelectorAll('[data-speed]').forEach((btn) => {
  btn.addEventListener('click', () => {
    view.speed = Number(btn.dataset.speed);
    document.querySelectorAll('[data-speed]').forEach((b) => {
      b.classList.toggle('on', b === btn);
      b.setAttribute('aria-pressed', String(b === btn));
    });
  });
});
document.getElementById('skip').addEventListener('click', () => view.player?.skip());

const audioButton = document.getElementById('sound');
function syncSound() {
  audioButton.textContent = isMuted() ? '聲音 關' : '聲音 開';
  audioButton.setAttribute('aria-pressed', String(!isMuted()));
}
audioButton.addEventListener('click', () => { toggleAudio(); syncSound(); });
document.addEventListener('pointerdown', unlockAudio, { once: true });
syncSound();
selectScreen();
if (params.get('play') === '1' && !fromUrl.notice) startRun();
