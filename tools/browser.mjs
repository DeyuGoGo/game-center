import { createRequire } from 'node:module'; import { existsSync, readdirSync } from 'node:fs'; import { homedir } from 'node:os'; import { join } from 'node:path';
const npx = join(homedir(), '.npm/_npx');
const found = readdirSync(npx).map(d => join(npx, d, 'node_modules/playwright')).find(existsSync);
export const { chromium, devices } = createRequire(import.meta.url)(found);
export const launch = (args = [], headless = true) => chromium.launch({ channel: 'chromium', headless, args: ['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--mute-audio','--autoplay-policy=no-user-gesture-required', ...args] });
