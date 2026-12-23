declare const __WORDS__: string[];
export const words = __WORDS__;
export const randomUUID = () => crypto.randomUUID();
export const randomInt = (max: number) =>
  crypto.getRandomValues(new Uint32Array(1))[0] % max;
