export const agentstorePath = '/agents';

/** The page of a live Agent, for everyone. */
export const getAgentPath = (id: string): string => `${agentstorePath}/${id}`;

/** Where its creator sees how the review of an Agent goes. */
export const submissionsPath = `${agentstorePath}/submissions`;

export const getSubmissionPath = (id: string): string =>
  `${submissionsPath}/${id}`;
