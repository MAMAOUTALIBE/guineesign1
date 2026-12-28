import { useCurrentOrganisation } from '@documenso/lib/client-only/providers/organisation';
import { SUPPORT_EMAIL } from '@documenso/lib/constants/app';
import { ARE_PLANS_ENABLED } from '@documenso/lib/constants/plans';
import { getQuotaUsagePercent } from '@documenso/lib/universal/quota-usage';
import { trpc } from '@documenso/trpc/react';
import type { TGetOrganisationPlanResponse } from '@documenso/trpc/server/organisation-router/get-organisation-plan.types';
import { Button } from '@documenso/ui/primitives/button';
import { Progress } from '@documenso/ui/primitives/progress';
import { msg } from '@lingui/core/macro';
import { Trans, useLingui } from '@lingui/react/macro';
import { CheckIcon, Loader, MinusIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { redirect } from 'react-router';

import { GenericErrorLayout } from '~/components/general/generic-error-layout';
import { SettingsHeader } from '~/components/general/settings-header';
import { appMetaTags } from '~/utils/meta';

export function meta() {
  return appMetaTags(msg`Plan`);
}

export function loader({ params }: { params: { orgUrl: string } }) {
  if (!ARE_PLANS_ENABLED()) {
    throw redirect(`/o/${params.orgUrl}/settings/general`);
  }

  return null;
}

type UsageLineProps = {
  label: ReactNode;
  usage: TGetOrganisationPlanResponse['documents'];
};

const UsageLine = ({ label, usage: { used, limit } }: UsageLineProps) => (
  <li className="px-4 py-3">
    <div className="flex items-baseline justify-between gap-4 text-sm">
      <span className="font-medium">{label}</span>
      <span className="text-muted-foreground tabular-nums">
        {limit === null ? (
          <Trans>{used} used, unlimited</Trans>
        ) : (
          <Trans>
            {used} of {limit}
          </Trans>
        )}
      </span>
    </div>

    {limit !== null && <Progress className="mt-2 h-2" value={getQuotaUsagePercent(used, limit)} />}
  </li>
);

type FeatureLineProps = {
  label: ReactNode;
  included: boolean;
};

const FeatureLine = ({ label, included }: FeatureLineProps) => (
  <li className="flex items-center gap-3 px-4 py-3 text-sm">
    {included ? (
      <CheckIcon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
    ) : (
      <MinusIcon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    )}
    <span className="flex-1">{label}</span>
    <span className="text-muted-foreground">{included ? <Trans>Included</Trans> : <Trans>Not included</Trans>}</span>
  </li>
);

export default function OrganisationSettingsPlanPage() {
  const organisation = useCurrentOrganisation();

  const { t } = useLingui();

  const { data: plan, isError } = trpc.organisation.getPlan.useQuery({ organisationId: organisation.id });

  if (isError) {
    return <GenericErrorLayout errorCode={500} />;
  }

  if (!plan) {
    return (
      <div className="flex items-center justify-center rounded-lg py-32">
        <Loader className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const planName = plan.name ?? t`Custom`;
  const mailSubject = encodeURIComponent(t`Change of plan for ${organisation.name}`);

  return (
    <div>
      <SettingsHeader title={t`Plan`} subtitle={t`What your plan includes and what you used this month.`} />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-muted-foreground text-sm">
            <Trans>Current plan</Trans>
          </p>
          <p className="font-semibold text-2xl" data-testid="plan-name">
            {planName}
          </p>
        </div>

        <Button asChild>
          <a href={`mailto:${SUPPORT_EMAIL}?subject=${mailSubject}`}>
            <Trans>Ask for another plan</Trans>
          </a>
        </Button>
      </div>

      <h3 className="mt-8 mb-3 font-semibold text-base">
        <Trans>Usage</Trans>
      </h3>
      <ul className="divide-y rounded-lg border" data-testid="plan-usage">
        <UsageLine label={<Trans>Documents created this month</Trans>} usage={plan.documents} />
        <UsageLine label={<Trans>Members</Trans>} usage={plan.members} />
        <UsageLine label={<Trans>Teams</Trans>} usage={plan.teams} />
        <UsageLine label={<Trans>Templates</Trans>} usage={plan.templates} />
      </ul>
      <p className="mt-2 text-muted-foreground text-sm">
        <Trans>
          The documents already sent can always be signed and downloaded, even when the limit is reached. A deleted
          document still counts for the month.
        </Trans>
      </p>

      <h3 className="mt-8 mb-3 font-semibold text-base">
        <Trans>Features</Trans>
      </h3>
      <ul className="divide-y rounded-lg border">
        <FeatureLine label={<Trans>Sending by email and WhatsApp</Trans>} included />
        <FeatureLine label={<Trans>Sealed document and proof of signature</Trans>} included />
        <FeatureLine label={<Trans>Automatic reminders</Trans>} included={plan.flags.signingReminders === true} />
        <FeatureLine label={<Trans>Your logo</Trans>} included={plan.flags.allowCustomBranding === true} />
        <FeatureLine
          label={<Trans>Connection to other software (API and webhooks)</Trans>}
          included={plan.flags.allowApi === true}
        />
      </ul>
    </div>
  );
}
