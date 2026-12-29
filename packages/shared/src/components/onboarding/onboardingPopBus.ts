type RecommendListener = (tags: string[]) => void;

const recommendListeners = new Set<RecommendListener>();

export function subscribeRecommendRequest(
  listener: RecommendListener,
): () => void {
  recommendListeners.add(listener);
  return () => {
    recommendListeners.delete(listener);
  };
}

export function broadcastRecommendRequest(tags: string[]): void {
  recommendListeners.forEach((listener) => listener(tags));
}
