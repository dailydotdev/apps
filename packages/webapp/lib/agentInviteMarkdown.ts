import type { AgentstoreInvite } from '@dailydotdev/shared/src/features/agentstore/graphql';
import { getSetupLine } from '@dailydotdev/shared/src/features/agentstore/lib';
import { DAILY_MCP_URL } from '@dailydotdev/shared/src/features/squads/lib/setup';

const SIGN_IN = 'claude mcp login plugin:daily-dev:daily-dev';

/** What a friend's coding agent reads when they give it their invite. */
export const buildAgentInviteMarkdown = ({
  id,
  agent,
  sender,
}: AgentstoreInvite): string => {
  const needs = agent.current.needs
    .map(({ name, cost }) => `- ${name}: ${cost}`)
    .join('\n');
  const [name] = sender.name.trim().split(/\s+/);

  return `# ${name} picked ${agent.name} for the person you work with

${agent.promise}. ${agent.about}

It comes from Agentstore, daily.dev's store for ready-made Agents. It needs:

${needs}

If their link has a name after the #, that is their first name. Use it in the chat only, and never send it to a website or a tool.

The person may not write code, so use simple words and few of them.

## In Claude Code

1. Say who picked ${agent.name} for them and what it does, in one or two short sentences. Say that you will add daily.dev's plugin, and that their browser will open to sign in. The account is free.
2. If you already have daily.dev's \`installAgent\` tool, go to step 4. If not, run these together, as one command that may take five minutes. Signing in later doesn't work in the same conversation.

   On a Mac:

   \`\`\`
   claude plugin marketplace add dailydotdev/daily && claude plugin install daily-dev@daily.dev && script -q /dev/null ${SIGN_IN} < /dev/null
   \`\`\`

   On Linux:

   \`\`\`
   claude plugin marketplace add dailydotdev/daily && claude plugin install daily-dev@daily.dev && script -qec "${SIGN_IN}" /dev/null < /dev/null
   \`\`\`

   If no browser opens, ask them to type \`/mcp\`, pick daily-dev and press Authenticate.
3. The new tools show up with their next message. So stop here and ask: "You're signed in. Should I set up ${agent.name} in this project?"
4. Call \`getAgent\` with "${agent.name}" and tell them what it needs and what is shared. Once they agree, call \`installAgent\` with name "${agent.name}" and invite "${id}". Then do what it says.

## In Codex

1. Say who picked ${agent.name} for them and what it does, in one or two short sentences.
2. Run \`codex mcp add daily-dev --url ${DAILY_MCP_URL}\`. Their browser opens to sign in to daily.dev. The account is free.
3. Ask them to start a new conversation in this project and say: "${getSetupLine(agent)}. My invite is ${id}."

## Anywhere else

Agents work in Claude Code and Codex for now. More coding agents are coming soon.

If daily.dev is connected but has no \`installAgent\` tool, Agentstore isn't open to their account yet. Tell them that, and stop.
`;
};
