// The app's own result, prediction and win-check code, bundled for the push sender (tools/push.mjs)
export { loadDraws, loadResult, drawOn, readResult } from '../src/data/results.js';
export { finalResult, predDay } from '../src/data/predictions.js';
export { setHistory } from '../src/data/hist.js';
export { winsFor } from '../src/data/sysnotes.js';
export { PUSH_TEXT } from '../src/data/notify.js';
export { istNow, dmy, istMinutes, fmtShort } from '../src/data/games.js';
export { winCard } from './win-data.js';
