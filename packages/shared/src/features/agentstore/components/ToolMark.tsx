import type { ReactElement } from 'react';
import React from 'react';
import classNames from 'classnames';
import { AgentMark } from '../../squads/components/checkout/AgentMark';
import type { AgentMarkData } from '../../squads/components/checkout/agentMarks';
import { agentMarks } from '../../squads/components/checkout/agentMarks';
import type { AgentstoreTool } from '../graphql';

/** Coding agents someone may use. Agents work in the first two for now. */
export type ToolChoice = AgentstoreTool | 'grok' | 'copilot' | 'other';

/** A prompt: any coding agent we have no logo for. */
const anyAgent: AgentMarkData = {
  name: 'Other',
  tile: agentMarks.copilot.tile,
  glyph: {
    kind: 'path',
    viewBox: '0 0 24 24',
    paths: [
      'M4.2 7.1 5.9 5.4l6.6 6.6-6.6 6.6-1.7-1.7L9.1 12z',
      'M12.6 16.2h7.2v2.4h-7.2z',
    ],
  },
};

export const tools: Record<ToolChoice, { name: string; mark: AgentMarkData }> =
  {
    'claude-code': { name: 'Claude Code', mark: agentMarks['claude-code'] },
    codex: { name: 'Codex', mark: agentMarks.codex },
    grok: { name: 'Grok Build', mark: agentMarks.cursor },
    copilot: { name: 'Copilot', mark: agentMarks.copilot },
    other: { name: 'Other', mark: anyAgent },
  };

export const supportedTools: AgentstoreTool[] = ['claude-code', 'codex'];

export const isSupportedTool = (tool: ToolChoice): tool is AgentstoreTool =>
  (supportedTools as ToolChoice[]).includes(tool);

const markSizes = {
  xs: { tile: 'size-5 rounded-6', glyph: 'size-3' },
  sm: { tile: 'size-7 rounded-8', glyph: 'size-4' },
  md: { tile: 'size-10 rounded-12', glyph: 'size-6' },
  lg: { tile: 'size-14 rounded-16', glyph: 'size-8' },
};

export const ToolMark = ({
  id,
  size = 'md',
}: {
  id: ToolChoice;
  size?: keyof typeof markSizes;
}): ReactElement => (
  <span title={tools[id].name} className="inline-flex">
    <AgentMark
      mark={tools[id].mark}
      className={classNames(
        markSizes[size].tile,
        'border border-border-subtlest-quaternary',
      )}
      glyphClassName={markSizes[size].glyph}
    />
  </span>
);

export const WorksWith = (): ReactElement => (
  <span className="flex items-center gap-2">
    {supportedTools.map((tool) => (
      <ToolMark key={tool} id={tool} size="sm" />
    ))}
    <span className="ml-1 text-text-tertiary typo-footnote">
      Claude Code and Codex, more coming soon
    </span>
  </span>
);
