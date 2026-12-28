import { z } from 'zod';

export const ZSetFullSettingsMenuRequestSchema = z.object({
  organisationId: z.string(),
  isEnabled: z.boolean(),
});

export const ZSetFullSettingsMenuResponseSchema = z.void();
