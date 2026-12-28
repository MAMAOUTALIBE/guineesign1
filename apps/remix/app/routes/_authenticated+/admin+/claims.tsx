import { ARE_PLANS_ENABLED } from '@documenso/lib/constants/plans';
import { LicenseClient } from '@documenso/lib/server-only/license/license-client';
import { arePlansInstalled } from '@documenso/lib/server-only/plans/manage-plans';
import { Input } from '@documenso/ui/primitives/input';
import { useLingui } from '@lingui/react/macro';
import { debounce, parseAsString, useQueryState } from 'nuqs';

import { ClaimCreateDialog } from '~/components/dialogs/claim-create-dialog';
import { PlansInstallDialog } from '~/components/dialogs/plans-install-dialog';
import { SettingsHeader } from '~/components/general/settings-header';
import { AdminClaimsTable } from '~/components/tables/admin-claims-table';

import type { Route } from './+types/claims';

export async function loader() {
  const licenseData = await LicenseClient.getInstance()?.getCachedLicense();

  return {
    licenseFlags: licenseData?.license?.flags,
    canInstallPlans: ARE_PLANS_ENABLED() && !(await arePlansInstalled()),
  };
}

export default function Claims({ loaderData }: Route.ComponentProps) {
  const { licenseFlags, canInstallPlans } = loaderData;

  const { t } = useLingui();

  const [searchQuery, setSearchQuery] = useQueryState(
    'query',
    parseAsString.withDefault('').withOptions({ shallow: false, limitUrlUpdates: debounce(500) }),
  );

  return (
    <div>
      <SettingsHeader hideDivider title={t`Subscription Claims`} subtitle={t`Manage all subscription claims`}>
        {canInstallPlans && <PlansInstallDialog />}
        <ClaimCreateDialog licenseFlags={licenseFlags} />
      </SettingsHeader>

      <div className="mt-4">
        <Input
          value={searchQuery}
          onChange={(e) => void setSearchQuery(e.target.value || null)}
          placeholder={t`Search by claim ID or name`}
          className="mb-4"
        />

        <AdminClaimsTable licenseFlags={licenseFlags} />
      </div>
    </div>
  );
}
