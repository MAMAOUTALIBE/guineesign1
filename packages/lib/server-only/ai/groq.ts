import { createGroq } from '@ai-sdk/groq';

import { env } from '../../utils/env';

const DEFAULT_ASSISTANT_MODEL = 'openai/gpt-oss-120b';

/**
 * The model is read on each call, so a retired one can be replaced with an environment variable.
 */
export const getAssistantModel = () =>
  createGroq({
    apiKey: env('GROQ_API_KEY'),
    baseURL: env('GROQ_BASE_URL') || undefined,
  })(env('GROQ_ASSISTANT_MODEL') || DEFAULT_ASSISTANT_MODEL);
