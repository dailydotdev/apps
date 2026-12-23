import type { NextApiRequest, NextApiResponse } from 'next';
import type { ClientError } from 'graphql-request';
import { ApiError } from '@dailydotdev/shared/src/graphql/common';
import { getAgentstoreInvite } from '@dailydotdev/shared/src/features/agentstore/graphql';
import { getFirstQueryParam } from '@dailydotdev/shared/src/lib/func';
import { buildAgentInviteMarkdown } from '../../../../lib/agentInviteMarkdown';

const handler = async (
  req: NextApiRequest,
  res: NextApiResponse,
): Promise<void> => {
  if (req.method !== 'GET') {
    res.status(405).send('Method not allowed');
    return;
  }

  res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  res.setHeader('Vary', 'Accept, User-Agent');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Cache-Control', 'private, no-store');

  try {
    const invite = await getAgentstoreInvite(
      getFirstQueryParam(req.query.id) ?? '',
    );
    res.status(200).send(buildAgentInviteMarkdown(invite));
  } catch (err) {
    const isUnknown =
      (err as ClientError).response?.errors?.[0]?.extensions?.code ===
      ApiError.NotFound;
    res
      .status(isUnknown ? 404 : 502)
      .send(
        isUnknown
          ? 'This invite does not exist. Ask the person who sent it for a new one.\n'
          : 'The invite could not be loaded. Try again in a minute.\n',
      );
  }
};

export default handler;
