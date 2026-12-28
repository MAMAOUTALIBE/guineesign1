import { APICallError, generateObject, NoObjectGeneratedError, RetryError } from 'ai';
import type { z } from 'zod';

import { AppError, AppErrorCode } from '../../errors/app-error';
import { getAssistantModel } from './groq';

const TIMEOUT_MS = 45_000;

type AskAssistantModelOptions<T> = {
  /** Every property must be required, as strict structured outputs demand. */
  schema: z.ZodType<T>;
  system: string;
  prompt: string;
  maxOutputTokens: number;
};

export const askAssistantModel = async <T>({
  schema,
  system,
  prompt,
  maxOutputTokens,
}: AskAssistantModelOptions<T>) => {
  try {
    const result = await generateObject({
      model: getAssistantModel(),
      schema,
      system,
      prompt,
      temperature: 0.2,
      maxOutputTokens,
      // The limits are per minute, so an immediate retry would only use up another request.
      maxRetries: 0,
      abortSignal: AbortSignal.timeout(TIMEOUT_MS),
      providerOptions: {
        groq: {
          reasoningEffort: 'low',
          strictJsonSchema: true,
        },
      },
    });

    return { answer: result.object, usage: result.usage };
  } catch (err) {
    throw toAppError(err);
  }
};

/**
 * The message of the provider can quote the request, so it is not passed on.
 */
const toAppError = (err: unknown) => {
  const error = RetryError.isInstance(err) ? err.lastError : err;

  if (APICallError.isInstance(error)) {
    // Groq answers 413 when a single request is over the limit of tokens per minute.
    if (error.statusCode === 429 || error.statusCode === 413) {
      return new AppError(AppErrorCode.TOO_MANY_REQUESTS, { message: 'The limit of the AI provider is reached' });
    }

    if (error.statusCode === 401 || error.statusCode === 403) {
      return new AppError(AppErrorCode.NOT_SETUP, { message: 'The AI provider refused the API key' });
    }

    return new AppError(AppErrorCode.UNKNOWN_ERROR, {
      message: `The AI provider answered with status ${error.statusCode ?? 'unknown'}`,
    });
  }

  if (NoObjectGeneratedError.isInstance(error)) {
    return new AppError(AppErrorCode.UNKNOWN_ERROR, { message: 'The answer of the AI provider was not usable' });
  }

  return new AppError(AppErrorCode.UNKNOWN_ERROR, { message: 'The AI provider did not answer' });
};
