let isAble: boolean | undefined;

/** Without WebGL 2 there is no film, and the page shows its list instead. */
export const canPlayFilm = (): boolean => {
  if (isAble === undefined) {
    const context = document.createElement('canvas').getContext('webgl2');
    isAble = !!context;
    context?.getExtension('WEBGL_lose_context')?.loseContext();
  }

  return isAble;
};
