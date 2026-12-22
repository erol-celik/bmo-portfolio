interface Size { width: number; height: number }

/** Tall screenshots only: these are shown in drawn phones, everything else as slides. */
export const isPhoneSet = (images: Size[]): boolean =>
  images.length > 0 && images.every((i) => i.height / i.width >= 1.7);

/** The slide to go to, wrapping at both ends. */
export const stepIndex = (index: number, by: number, count: number): number => (index + by + count) % count;
