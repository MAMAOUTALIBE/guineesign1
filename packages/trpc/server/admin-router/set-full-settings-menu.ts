import { setFullSettingsMenu } from '@documenso/lib/server-only/plans/manage-plans';

import { adminProcedure } from '../trpc';
import { ZSetFullSettingsMenuRequestSchema, ZSetFullSettingsMenuResponseSchema } from './set-full-settings-menu.types';

export const setFullSettingsMenuRoute = adminProcedure
  .input(ZSetFullSettingsMenuRequestSchema)
  .output(ZSetFullSettingsMenuResponseSchema)
  .mutation(async ({ input, ctx }) => {
    ctx.logger.info({ input });

    await setFullSettingsMenu(input);
  });
