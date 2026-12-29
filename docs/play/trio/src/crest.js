// 紋章以同一個 32 格畫布繪製，選角、技能和卡片共用。
const paths = {
  tank: 'M4 5h5v4h4V5h6v4h4V5h5v12q-1 7-12 12Q5 24 4 17Zm8 15v4l4 2 4-2v-4q0-5-4-5t-4 5Z',
  blade: 'M24 3l4-1-1 7-13 14-4-4ZM6 16l12 12-3 2-4-5-5 5-3-3 5-5-5-4Z',
  priest: 'M16 1l3 9 9-3-5 8 7 4-11 1-3 11-3-11-11-1 7-4-5-8 9 3Z',
  warden: 'M7 12a9 9 0 0 1 18 0v12l4 4H3l4-4Zm7-5v4h-4v3h4v7h4v-7h4v-3h-4V7Z',
  lich: 'M17 1c3 8-4 8-1 14 3-1 6-5 7-8 7 9 5 19-5 22 3-5 2-8-1-11-1 5-6 6-4 11C2 25 3 14 10 8c-1 5 0 7 2 8-1-7 5-9 5-15Z',
  hexer: 'M2 16Q16-5 30 16 16 37 2 16Zm6 0q8 12 16 0-8-12-16 0Zm8-6 4 6-4 6-4-6Z',
};
export function crest(id) {
  return `<svg class="crest" viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${paths[id]}"/></svg>`;
}
