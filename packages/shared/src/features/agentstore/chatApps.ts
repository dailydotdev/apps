import { agentMarks } from '../squads/components/checkout/agentMarks';
import type { AgentMarkData } from '../squads/components/checkout/agentMarks';

interface ChatApp {
  id: 'chatgpt' | 'claude';
  name: string;
  mark: AgentMarkData;
  /** Opens a new chat with the message in it. */
  getUrl: (message: string) => string;
}

export const chatApps: ChatApp[] = [
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    mark: agentMarks.chatgpt,
    getUrl: (message) =>
      `https://chatgpt.com/?q=${encodeURIComponent(message)}`,
  },
  {
    id: 'claude',
    name: 'Claude',
    mark: { ...agentMarks['claude-code'], name: 'Claude' },
    getUrl: (message) =>
      `https://claude.ai/new?q=${encodeURIComponent(message)}`,
  },
];

export const getStartMessage = (invite?: string): string =>
  `Help me get started with Agentstore: https://daily.dev/agentstore.md${
    invite ? ` My invite is ${invite}.` : ''
  }`;

const getAssetUrl = (path: string): string => `/app/assets/agentstore/${path}`;

export const comingSoonApps = [
  { name: 'Grok', logo: getAssetUrl('apps/grok.svg') },
  { name: 'Muse', logo: getAssetUrl('apps/muse.svg') },
  { name: 'Gemini', logo: '/app/assets/agents/gemini.svg' },
];

export const getTeamPicture = (name: string): string =>
  getAssetUrl(`team/${name}.webp`);
