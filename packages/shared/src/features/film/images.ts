type Loaded = HTMLImageElement | 'failed' | undefined;

const images = new Map<string, Loaded>();
/** Decoded photos are large, so only the last ones stay. */
const mostImages = 16;
/** Nobody waits longer than this for a photo. */
const patience = 6000;

/** The image, or nothing while it's on its way. */
export const getImage = (src: string): Loaded => {
  const known = images.has(src);
  const current = images.get(src);
  images.delete(src);
  images.set(src, current);

  if (!known) {
    const settle = (loaded: Loaded) => {
      if (images.has(src) && !images.get(src)) {
        images.set(src, loaded);
      }
    };
    const image = new Image();
    // Its pixels are read, so its server has to agree.
    image.crossOrigin = 'anonymous';
    image.onload = () => settle(image);
    image.onerror = () => settle('failed');
    image.src = src;
    window.setTimeout(() => settle('failed'), patience);

    if (images.size > mostImages) {
      images.delete(images.keys().next().value as string);
    }
  }

  return current;
};

/** Whether an image can be read, once it's here. Undefined if there is none. */
export const checkImage = (
  src: string,
): Promise<'readable' | 'plain' | undefined> =>
  new Promise((resolve) => {
    const readable = new Image();
    readable.crossOrigin = 'anonymous';
    readable.onload = () => resolve('readable');
    readable.onerror = () => {
      const plain = new Image();
      plain.onload = () => resolve('plain');
      plain.onerror = () => resolve(undefined);
      plain.src = src;
    };
    readable.src = src;
  });
