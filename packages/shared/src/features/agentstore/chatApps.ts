import { agentMarks } from '../squads/components/checkout/agentMarks';
import type { AgentMarkData } from '../squads/components/checkout/agentMarks';

interface ChatApp {
  id: 'claude';
  name: string;
  mark: AgentMarkData;
  /** Opens a new chat with the message in it. */
  getUrl: (message: string) => string;
}

export const chatApps: ChatApp[] = [
  {
    id: 'claude',
    name: 'Claude',
    mark: { ...agentMarks['claude-code'], name: 'Claude' },
    getUrl: (message) =>
      `https://claude.ai/new?q=${encodeURIComponent(message)}`,
  },
];

/** Claude still remembers an old error for the address without v=2. */
export const getStartMessage = (invite?: string): string =>
  `Help me get started with Agentstore: https://daily.dev/agentstore.md?v=2${
    invite ? ` My invite is ${invite}.` : ''
  }`;

/** For the chat after they add Agentstore, with the Agents from the link. */
export const getSaveMessage = (agents: string, invite?: string): string =>
  `Save these Agentstore Agents for me: ${agents.split(',').join(', ')}.${
    invite ? ` My invite is ${invite}.` : ''
  }`;

/**
 * Agentstore isn't in Claude's store, so people add it themselves first. The
 * link opens Claude's own window with the name and the address filled in, and
 * signin makes Claude ask them to sign in right there.
 */
export const claudeAddUrl = `https://claude.ai/customize/connectors?${new URLSearchParams(
  {
    modal: 'add-custom-connector',
    connectorName: 'Agentstore',
    connectorUrl: 'https://api.daily.dev/mcp/agentstore?signin=1',
  },
)}`;

const getAssetUrl = (path: string): string => `/app/assets/agentstore/${path}`;

export const comingSoonApps = [
  { name: 'ChatGPT', logo: getAssetUrl('apps/chatgpt.svg') },
  { name: 'Grok', logo: getAssetUrl('apps/grok.svg') },
  { name: 'Muse', logo: getAssetUrl('apps/muse.svg') },
  { name: 'Gemini', logo: '/app/assets/agents/gemini.svg' },
];

/** The daily.dev mark, folded from the same felt as the Agents. */
export const logoPicture = getAssetUrl('logo.webp');

export const fontUrl = getAssetUrl('plus-jakarta-sans.woff2');

export const teamPicture = getAssetUrl('team.webp');

export const teamPhonePicture = getAssetUrl('team-phone.webp');

export const getAvatar = (agentId: string): string =>
  getAssetUrl(`avatars/${agentId}.webp`);
