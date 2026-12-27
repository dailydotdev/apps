import { agentMarks } from '../squads/components/checkout/agentMarks';
import type { AgentMarkData } from '../squads/components/checkout/agentMarks';

type ChatAppId = 'chatgpt' | 'claude';

export interface ChatApp {
  id: ChatAppId;
  name: string;
  mark: AgentMarkData;
  /** Where the app sends people back to after they connect. */
  hosts: string[];
  /** Opens a new chat with the message in it. */
  getUrl: (message: string) => string;
}

export const chatApps: Record<ChatAppId, ChatApp> = {
  chatgpt: {
    id: 'chatgpt',
    name: 'ChatGPT',
    mark: agentMarks.chatgpt,
    hosts: ['chatgpt.com'],
    getUrl: (message) =>
      `https://chatgpt.com/?q=${encodeURIComponent(message)}`,
  },
  claude: {
    id: 'claude',
    name: 'Claude',
    mark: { ...agentMarks['claude-code'], name: 'Claude' },
    hosts: ['claude.ai', 'claude.com'],
    getUrl: (message) =>
      `https://claude.ai/new?q=${encodeURIComponent(message)}`,
  },
};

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
