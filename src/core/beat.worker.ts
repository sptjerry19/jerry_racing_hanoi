/**
 * Answers once, after as many milliseconds as it is asked for. Browsers slow the timers of a page out of sight down to one a second or less,
 * but not those of its workers. One beat for one question: beats of their own accord would pile up behind slow work and choke the page.
 */
let timer = 0;
onmessage = ({ data }: MessageEvent<number>) => { clearTimeout(timer); timer = setTimeout(() => postMessage(0), data) as unknown as number; };
export {};
