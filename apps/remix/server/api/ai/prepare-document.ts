import { getSession } from '@documenso/auth/server/lib/utils/get-session';
import { IS_AI_ASSISTANT_CONFIGURED } from '@documenso/lib/constants/app';
import { AppError, AppErrorCode } from '@documenso/lib/errors/app-error';
import { prepareDocument } from '@documenso/lib/server-only/ai/assistant/prepare-document';
import { getTeamById } from '@documenso/lib/server-only/team/get-team';
import { sValidator } from '@hono/standard-validator';
import { Hono } from 'hono';

import type { HonoEnv } from '../../router';
import { type TPrepareDocumentResponse, ZPrepareDocumentRequestSchema } from './prepare-document.types';

export const prepareDocumentRoute = new Hono<HonoEnv>().post(
  '/',
  sValidator('json', ZPrepareDocumentRequestSchema),
  async (c) => {
    const logger = c.get('logger');

    try {
      const { envelopeId, teamId, instruction } = c.req.valid('json');

      const session = await getSession(c);

      if (!session.user) {
        throw new AppError(AppErrorCode.UNAUTHORIZED, {
          message: 'You must be logged in to use the assistant',
        });
      }

      const team = await getTeamById({ userId: session.user.id, teamId }).catch(() => null);

      if (!team) {
        throw new AppError(AppErrorCode.UNAUTHORIZED, {
          message: 'You do not have access to this team',
        });
      }

      if (!IS_AI_ASSISTANT_CONFIGURED()) {
        throw new AppError(AppErrorCode.NOT_SETUP, {
          message: 'The assistant is not configured',
        });
      }

      if (!team.derivedSettings.aiFeaturesEnabled) {
        throw new AppError(AppErrorCode.FORBIDDEN, {
          message: 'AI features are not enabled for this team',
        });
      }

      const startedAt = Date.now();

      const { proposal, usage } = await prepareDocument({
        envelopeId,
        userId: session.user.id,
        teamId: team.id,
        instruction,
      });

      // Never log the document, the request of the user or the proposal: they hold personal data.
      logger.info({
        event: 'ai.prepare-document.complete',
        envelopeId,
        userId: session.user.id,
        teamId: team.id,
        durationMs: Date.now() - startedAt,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        recipientCount: proposal.recipients.length,
        fieldCount: proposal.fields.length,
        notices: proposal.notices,
      });

      return c.json({ proposal } satisfies TPrepareDocumentResponse);
    } catch (error) {
      const appError = AppError.parseError(error);

      logger.error({
        event: 'ai.prepare-document.error',
        code: appError.code,
        message: appError.message,
      });

      const { status, body } = AppError.toRestAPIError(appError);

      return c.json({ ...body, code: appError.code }, status);
    }
  },
);
