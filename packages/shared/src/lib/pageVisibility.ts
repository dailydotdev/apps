export const whenPageVisible = (): Promise<void> =>
  new Promise((resolve) => {
    if (document.visibilityState === 'visible') {
      resolve();
      return;
    }

    const onChange = () => {
      if (document.visibilityState !== 'visible') {
        return;
      }
      document.removeEventListener('visibilitychange', onChange);
      resolve();
    };
    document.addEventListener('visibilitychange', onChange);
  });
