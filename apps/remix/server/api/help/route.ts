import { getSession } from '@documenso/auth/server/lib/utils/get-session';
import { AppError } from '@documenso/lib/errors/app-error';
import { answerHelpQuestion } from '@documenso/lib/server-only/ai/help/answer-question';
import { rateLimitResponse } from '@documenso/lib/server-only/rate-limit/rate-limit-middleware';
import { helpQuestionRateLimit } from '@documenso/lib/server-only/rate-limit/rate-limits';
import type { THelpAnswer } from '@documenso/lib/types/help-answer';
import { getIpAddress } from '@documenso/lib/universal/get-ip-address';
import { sValidator } from '@hono/standard-validator';
import { Hono } from 'hono';

import type { HonoEnv } from '../../router';
import { ZAskHelpQuestionRequestSchema } from './ask-question.types';

export const helpRoute = new Hono<HonoEnv>().post('/', sValidator('json', ZAskHelpQuestionRequestSchema), async (c) => {
  const logger = c.get('logger');

  try {
    const { user } = await getSession(c);

    const limited = rateLimitResponse(
      c,
      await helpQuestionRateLimit.check({ ip: getClientIp(c.req.raw), identifier: String(user.id) }),
    );

    if (limited) {
      return limited;
    }

    const startedAt = Date.now();

    const { details, ...answer } = await answerHelpQuestion(c.req.valid('json').question);

    // Never log the question or the answer: people can write personal data in them.
    logger.info({
      event: 'help.question.complete',
      userId: user.id,
      durationMs: Date.now() - startedAt,
      status: answer.status,
      sheetIds: answer.sheetIds,
      ...details,
    });

    return c.json(answer satisfies THelpAnswer);
  } catch (error) {
    const appError = AppError.parseError(error);

    logger.error({ event: 'help.question.error', code: appError.code, message: appError.message });

    const { status, body } = AppError.toRestAPIError(appError);

    return c.json({ ...body, code: appError.code }, status);
  }
});

const getClientIp = (request: Request) => {
  try {
    return getIpAddress(request);
  } catch {
    return 'unknown';
  }
};
