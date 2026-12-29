// 做畫面元素的小工具。text／css／flag 只在值真的變了才動到畫面，一秒更新好幾次也不會卡。
export function el(tag, props = {}, ...kids) {
  const [name, ...cls] = tag.split('.'), e = document.createElement(name || 'div');
  if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined) continue;
    if (k === 'style') for (const [n, x] of Object.entries(v)) e.style.setProperty(n, x);
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v);
  }
  e.append(...kids.flat(3).filter(x => x !== null && x !== undefined && x !== false));
  return e;
}
const seen = new WeakMap(), memo = (node, key, v) => { let m = seen.get(node); if (!m) seen.set(node, m = {}); if (m[key] === v) return false; m[key] = v; return true; };
export const text = (node, v) => { if (memo(node, 'text', v)) node.textContent = v; };
export const css = (node, name, v) => { if (memo(node, name, v)) node.style.setProperty(name, v); };
export const flag = (node, name, on) => { if (memo(node, '.' + name, !!on)) node.classList.toggle(name, !!on); };
export const num = n => Math.round(n).toLocaleString('en-US');
export const mmss = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
export const replay = (node, name) => { node.classList.remove(name); void node.offsetWidth; node.classList.add(name); }; // 重播一次動畫
