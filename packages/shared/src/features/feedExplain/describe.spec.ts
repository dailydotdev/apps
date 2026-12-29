import post from '../../../__tests__/fixture/post';
import type { Post } from '../../graphql/posts';
import type { FeedItemExplain, RankedExplain } from './types';
import {
  ExplainFollowKind,
  ExplainOrigin,
  ExplainRole,
  ExplainStrength,
  FollowControl,
} from './types';
import {
  ExplainSignalKind,
  getExplainSignals,
  getReason,
  getScoreBreakdown,
} from './describe';

const ranked = (overrides: Partial<RankedExplain> = {}): RankedExplain => ({
  lane: 'chal',
  v: 1,
  score: 0.81,
  base: { value: 1.2, viewers: 1200 },
  follow: { factor: 1 },
  age: { days: 2.1, factor: 0.81 },
  seen: { shows: 0, factor: 1 },
  ...overrides,
});

const match = (
  overrides: Partial<NonNullable<RankedExplain['match']>> = {},
): RankedExplain['match'] => ({
  tag: 'webdev',
  origin: ExplainOrigin.Declared,
  role: ExplainRole.Central,
  role_weight: 1,
  weight: 0.62,
  computed_weight: 0.62,
  factor: 1.62,
  ...overrides,
});

const sentence = (explain: FeedItemExplain | null): string => {
  const { lead, name = '', tail } = getReason(post as Post, explain);
  return `${lead}${name}${tail}`;
};

describe('getReason', () => {
  it.each<[string, FeedItemExplain | null, string]>([
    [
      'a fill-in lane',
      { lane: 'po', fill_in: true },
      "Popular this week. Your topics didn't have enough new posts, so we added it.",
    ],
    [
      'a challenger card cached before explanations',
      { lane: 'chal' },
      'Picked for you.',
    ],
    [
      'a card from a lane the feed did not mark as a fill-in',
      { lane: 'po' },
      'Picked for you.',
    ],
    ['no explanation', null, 'Picked for you.'],
    [
      'a followed source',
      ranked({
        follow: { kind: ExplainFollowKind.Source, factor: 1.7 },
        match: match(),
      }),
      `You follow ${post.source?.name}. It's also about #webdev.`,
    ],
    [
      'a followed topic read often',
      ranked({ match: match({ strength: ExplainStrength.Strong }) }),
      'You follow #webdev and read about it often.',
    ],
    [
      'a side topic learned from reading',
      ranked({
        match: match({
          origin: ExplainOrigin.Inferred,
          role: ExplainRole.Side,
        }),
      }),
      "Partly about #webdev. You've read a few posts on it.",
    ],
    [
      'a source the reader set to Show more, with no topic match',
      ranked({ follow: { factor: 1.3, source_control: FollowControl.Boost } }),
      `You asked for more from ${post.source?.name}.`,
    ],
    [
      'a topic the reader only gave a weight',
      ranked({ match: match({ origin: ExplainOrigin.Set, weight: 0.3 }) }),
      'You gave #webdev a ×1.30 boost.',
    ],
  ])('should explain %s', (_, explain, expected) => {
    expect(sentence(explain)).toEqual(expected);
  });
});

describe('getExplainSignals', () => {
  it('should list the matched topic first and the source last', () => {
    const signals = getExplainSignals(
      post as Post,
      ranked({ match: match({ tag: 'javascript' }) }),
      3,
    );

    expect(signals.map(({ kind, id }) => `${kind}:${id}`)).toEqual([
      'topic:javascript',
      'topic:webdev',
      `source:${post.source?.id}`,
    ]);
  });

  it('should lead with the source a follow brought the card in from', () => {
    const signals = getExplainSignals(
      post as Post,
      ranked({ follow: { kind: ExplainFollowKind.Source, factor: 1.7 } }),
      3,
    );

    expect(signals[0]).toEqual({
      kind: ExplainSignalKind.Source,
      id: post.source?.id,
      label: post.source?.name,
    });
    expect(signals).toHaveLength(3);
  });

  it('should lead with the author a follow brought the card in from', () => {
    const signals = getExplainSignals(
      post as Post,
      ranked({ follow: { kind: ExplainFollowKind.Author, factor: 1.6 } }),
      3,
    );

    expect(signals.map(({ kind }) => kind)).toEqual([
      ExplainSignalKind.Author,
      ExplainSignalKind.Topic,
      ExplainSignalKind.Source,
    ]);
    expect(signals[0].id).toEqual(post.author?.id);
  });
});

describe('getScoreBreakdown', () => {
  it('should list the boosts, then the drops, then what had no effect', () => {
    const { factors, unchanged, score } = getScoreBreakdown(
      ranked({
        match: match(),
        slot: {
          source_repeat: 1,
          topic_repeat: 0.85,
          same_headline: 1,
          waiting: 1.4,
          pick_score: 1.874,
        },
      }),
    );

    expect(factors.map(({ label }) => label)).toEqual([
      'Engagement',
      'Topic match',
      "Topic's turn",
      'Freshness',
      'Topic variety',
    ]);
    expect(factors[1].multiplier).toEqual(1.62);
    expect(unchanged.map(({ label }) => label)).toEqual([
      'Follow',
      'Seen before',
      'Source variety',
      'Same story',
    ]);
    expect(score).toEqual(1.874);
  });

  it("should lead with the predictor's score and keep only the shortlist factors on a feed it orders", () => {
    const { factors, unchanged, score, shortlisted } = getScoreBreakdown(
      ranked({
        score: 1.575,
        match: match(),
        slot: {
          source_repeat: 0.7,
          topic_repeat: 0.85,
          same_headline: 1,
          waiting: 1.4,
          pick_score: 0.9,
        },
        qhat: { fit: 412, rank: 3 },
      }),
    );

    expect(score).toEqual(412);
    expect(shortlisted).toEqual({ exposure: false });
    expect(factors.map(({ label }) => label)).toEqual([
      'Engagement',
      'Topic match',
      'Freshness',
    ]);
    expect(unchanged.map(({ label }) => label)).toEqual([
      'Follow',
      'Seen before',
    ]);
  });

  it('should say when the card was shown so a new post gets a look', () => {
    const { score, shortlisted } = getScoreBreakdown(
      ranked({ qhat: { fit: 37, exposure: true, tail: 14 } }),
    );

    expect(score).toEqual(37);
    expect(shortlisted).toEqual({ exposure: true });
    expect(getScoreBreakdown(ranked()).shortlisted).toBeUndefined();
  });

  it('should show what the factors leave out of the recorded score', () => {
    const { factors, score } = getScoreBreakdown(ranked({ score: 0.5 }));

    expect(factors[factors.length - 1].label).toEqual('Other adjustments');
    expect(factors[factors.length - 1].multiplier).toBeCloseTo(0.514);
    expect(score).toEqual(0.5);
  });

  it("should split a new post's lift out of its engagement", () => {
    const { factors } = getScoreBreakdown(
      ranked({
        score: 4.374,
        base: {
          value: 5.4,
          viewers: 12,
          cautious: 1.2,
          upper: 15.2,
          optimism: 0.3,
        },
      }),
    );

    expect(factors.map(({ label }) => label)).toEqual([
      'Engagement',
      'New post',
      'Freshness',
    ]);
    expect(factors[0].multiplier).toEqual(1.2);
    expect(factors[1].multiplier).toBeCloseTo(4.5);
  });

  it('should say when a tab nobody looked at counts as seen', () => {
    const { factors } = getScoreBreakdown(
      ranked({
        score: 0.476,
        seen: { shows: 0, passive_shows: 2, factor: 0.49 },
      }),
    );

    expect(factors.find(({ label }) => label === 'Seen before')?.hint).toEqual(
      "Moves the post down if it was already in your feed, including times it loaded in a tab you didn't look at.",
    );
  });

  it('should name the random nudge and the spot saved for a new post', () => {
    const { factors } = getScoreBreakdown(
      ranked({
        score: 1.069,
        explore: 1.1,
        slot: {
          source_repeat: 1,
          topic_repeat: 1,
          same_headline: 1,
          waiting: 1,
          fresh: true,
          pick_score: 5.346,
        },
      }),
    );

    expect(factors.map(({ label }) => label)).toEqual([
      'Engagement',
      'Random nudge',
      'Spot for new posts',
      'Freshness',
    ]);
    expect(factors[2].multiplier).toBeCloseTo(5);
  });

  it('should leave out a factor an older record does not carry', () => {
    const { factors, unchanged } = getScoreBreakdown(
      ranked({ seen: { shows: 0, factor: 0 } }),
    );

    expect([...factors, ...unchanged].map(({ label }) => label)).not.toContain(
      'Seen before',
    );
  });
});
