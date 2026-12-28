import { useOptionalCurrentOrganisation } from '@documenso/lib/client-only/providers/organisation';
import { ARE_PLANS_ENABLED, isPlanFeatureEnabled } from '@documenso/lib/constants/plans';
import type { ClaimFlagKey } from '@documenso/lib/types/subscription';
import { canExecuteOrganisationAction } from '@documenso/lib/utils/organisations';
import { Alert, AlertDescription, AlertTitle } from '@documenso/ui/primitives/alert';
import { Button } from '@documenso/ui/primitives/button';
import { Trans } from '@lingui/react/macro';
import { Link } from 'react-router';

/** Whether the plan of the current organisation includes the feature. The server checks it again. */
export const useHasPlanFeature = (flag: ClaimFlagKey) => {
  const organisation = useOptionalCurrentOrganisation();

  return !organisation || isPlanFeatureEnabled(organisation.organisationClaim.flags, flag);
};

type PlanFeatureNoticeProps = {
  flag: ClaimFlagKey;
  className?: string;
};

/** Tells that the plan does not include the feature. Renders nothing when it does. */
export const PlanFeatureNotice = ({ flag, className }: PlanFeatureNoticeProps) => {
  const organisation = useOptionalCurrentOrganisation();

  if (!organisation || !ARE_PLANS_ENABLED() || isPlanFeatureEnabled(organisation.organisationClaim.flags, flag)) {
    return null;
  }

  const canManage = canExecuteOrganisationAction('MANAGE_ORGANISATION', organisation.currentOrganisationRole);

  return (
    <Alert variant="neutral" className={className} data-testid={`plan-feature-notice-${flag}`}>
      <AlertTitle>
        <Trans>Not included in your plan</Trans>
      </AlertTitle>

      <AlertDescription>
        {canManage ? (
          <Trans>Choose a higher plan to use this feature.</Trans>
        ) : (
          <Trans>Ask the person who manages your organisation to choose a higher plan.</Trans>
        )}
      </AlertDescription>

      {canManage && (
        <Button asChild variant="outline" size="sm" className="mt-4">
          <Link to={`/o/${organisation.url}/settings/plan`}>
            <Trans>See my plan</Trans>
          </Link>
        </Button>
      )}
    </Alert>
  );
};
