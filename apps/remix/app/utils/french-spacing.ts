/** Keeps the French quotes and punctuation on the same line as the word next to them. */
export const withFrenchSpacing = (text: string) => text.replace(/« /g, '«\u00a0').replace(/ ([»:;?!])/g, '\u00a0$1');
