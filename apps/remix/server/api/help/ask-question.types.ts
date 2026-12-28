import { HELP_QUESTION_MAX_LENGTH } from '@documenso/lib/constants/help-sheets';
import { z } from 'zod';

export const ZAskHelpQuestionRequestSchema = z.object({
  question: z.string().trim().min(1).max(HELP_QUESTION_MAX_LENGTH),
});
