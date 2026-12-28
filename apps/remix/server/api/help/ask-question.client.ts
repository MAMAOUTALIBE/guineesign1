import { formatPath } from '@documenso/lib/constants/app';
import { type THelpAnswer, ZHelpAnswerSchema } from '@documenso/lib/types/help-answer';

export class HelpRateLimitError extends Error {}

export const askHelpQuestion = async (question: string): Promise<THelpAnswer> => {
  const response = await fetch(formatPath('/api/help'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question }),
  });

  if (response.status === 429) {
    throw new HelpRateLimitError();
  }

  if (!response.ok) {
    throw new Error(`The help answered with status ${response.status}`);
  }

  return ZHelpAnswerSchema.parse(await response.json());
};
