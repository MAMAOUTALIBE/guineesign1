import { z } from 'zod';

export const ZHelpAnswerSchema = z.object({
  /**
   * - `ANSWERED`: the answer comes from the sheets listed.
   * - `NOT_FOUND`: the sheets do not answer the question. The ones listed are only close to it.
   * - `SHEETS_ONLY`: the assistant is not available, so the closest sheets are listed.
   */
  status: z.enum(['ANSWERED', 'NOT_FOUND', 'SHEETS_ONLY']),
  answer: z.string().nullable(),
  sheetIds: z.array(z.string()),
});

export type THelpAnswer = z.infer<typeof ZHelpAnswerSchema>;
