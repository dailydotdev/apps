import { DAILY_MCP_URL } from '../squads/lib/setup';
import type { AgentstoreTool } from './graphql';

// A coding agent reaches Agentstore through daily.dev's MCP server. Each one
// adds a server its own way, so each one gets its own steps.

export interface ConnectWay {
  id: 'terminal' | 'app';
  label: string;
  /** Lines to run in a terminal. */
  commands?: string[];
  /** What to press in the app. The address goes after the `paste` step. */
  steps?: string[];
  paste?: number;
  /** How the sign-in starts. */
  then?: string;
}

export interface ToolSetup {
  ways: ConnectWay[];
  /** Where to get the coding agent itself. */
  installUrl: string;
  /** Opens it with the words already typed. */
  getOpenUrl: (text: string) => string;
}

const browserOpens = 'Your browser opens. Sign in to daily.dev.';

export const toolSetup: Record<AgentstoreTool, ToolSetup> = {
  'claude-code': {
    ways: [
      {
        id: 'terminal',
        label: 'Terminal',
        commands: [
          `claude mcp add --scope user --transport http daily-dev ${DAILY_MCP_URL}`,
          'claude mcp login daily-dev',
        ],
        then: browserOpens,
      },
      {
        id: 'app',
        label: 'App',
        steps: [
          'In the Claude app, open Customize, then Connectors',
          'Press Add, then Add custom connector',
          'Paste this address and press Add',
          'Press Connect and sign in to daily.dev',
        ],
        paste: 2,
      },
    ],
    installUrl: 'https://claude.com/download',
    getOpenUrl: (text) => `claude://code/new?q=${encodeURIComponent(text)}`,
  },
  codex: {
    ways: [
      {
        id: 'terminal',
        label: 'Terminal',
        commands: [`codex mcp add daily-dev --url ${DAILY_MCP_URL}`],
        then: browserOpens,
      },
      {
        id: 'app',
        label: 'App',
        steps: [
          'In the ChatGPT app, open Settings, then MCP servers',
          'Press Add server and pick Streamable HTTP',
          'Name it daily-dev and paste this address',
          'Save, restart, then press Authenticate',
        ],
        paste: 2,
      },
    ],
    installUrl: 'https://openai.com/codex/',
    getOpenUrl: (text) => `codex://new?prompt=${encodeURIComponent(text)}`,
  },
};
