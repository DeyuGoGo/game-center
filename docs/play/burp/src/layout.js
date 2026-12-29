// 三種版面：寬（桌機、平板橫拿）、直（手機直拿）、矮（手機橫拿）。界線和 style.css 的 @media 一致。
const tall = matchMedia('(max-width: 820px) and (min-height: 561px), (max-aspect-ratio: 4/5)');
const short = matchMedia('(max-height: 560px) and (min-aspect-ratio: 4/5)');
export const layout = () => (tall.matches ? 'tall' : short.matches ? 'short' : 'wide');
