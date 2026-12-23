import type { Post } from '../../graphql/posts';
import { isPostAboutAgent } from './lib';

const agent = { id: 'game-art', name: 'Game Art' };
const isAbout = (post: Partial<Post>) => isPostAboutAgent(post as Post, agent);

it('knows a post about an Agent by its name or its link', () => {
  expect(isAbout({ title: 'I built this with Game Art' })).toBe(true);
  expect(isAbout({ content: 'Try https://daily.dev/agents/game-art.' })).toBe(
    true,
  );
});

it('does not take similar words for the Agent', () => {
  expect(isAbout({ title: 'The history of game art' })).toBe(false);
  expect(isAbout({ title: 'Game Artists wanted' })).toBe(false);
  expect(isAbout({ content: 'https://daily.dev/agents/game-art-2' })).toBe(
    false,
  );
});
