import { trpc } from '@documenso/trpc/react';
import { Button } from '@documenso/ui/primitives/button';
import { Label } from '@documenso/ui/primitives/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@documenso/ui/primitives/select';
import { Switch } from '@documenso/ui/primitives/switch';
import { useToast } from '@documenso/ui/primitives/use-toast';
import { Trans, useLingui } from '@lingui/react/macro';
import { useState } from 'react';

import { SettingsHeader } from '~/components/general/settings-header';

type AdminOrganisationPlanSectionProps = {
  organisationId: string;
  currentClaimId: string | null;
  hasFullSettingsMenu: boolean;
  /** Called once the organisation has been loaded again with its new limits. */
  onChange: () => void;
};

export const AdminOrganisationPlanSection = ({
  organisationId,
  currentClaimId,
  hasFullSettingsMenu,
  onChange,
}: AdminOrganisationPlanSectionProps) => {
  const { t } = useLingui();
  const { toast } = useToast();
  const utils = trpc.useUtils();

  const [claimId, setClaimId] = useState(currentClaimId ?? '');

  const { data } = trpc.admin.claims.find.useQuery({ perPage: 100 });

  const plans = data?.data ?? [];

  const { mutate: assignPlan, isPending } = trpc.admin.organisation.assignPlan.useMutation({
    onSuccess: async () => {
      await utils.admin.organisation.get.invalidate();
      onChange();

      toast({ title: t`Plan activated`, description: t`Its limits and features now apply to this organisation.` });
    },
    onError: () => {
      toast({
        title: t`The plan could not be activated`,
        description: t`Try again in a moment.`,
        variant: 'destructive',
      });
    },
  });

  const { mutate: setFullSettingsMenu, isPending: isMenuPending } =
    trpc.admin.organisation.setFullSettingsMenu.useMutation({
      onSuccess: async (_data, { isEnabled }) => {
        await utils.admin.organisation.get.invalidate();
        onChange();

        toast({
          title: isEnabled ? t`All menus are shown` : t`Short menu restored`,
          description: t`The company sees the change when it reloads the page.`,
        });
      },
      onError: () => {
        toast({
          title: t`The menu could not be changed`,
          description: t`Try again in a moment.`,
          variant: 'destructive',
        });
      },
    });

  return (
    <div className="mt-16" data-testid="admin-organisation-plan">
      <SettingsHeader
        hideDivider
        title={t`Plan`}
        subtitle={t`Activating a plan replaces the limits and features of this organisation, including the ones changed by hand.`}
      />

      <div className="flex flex-col gap-3 sm:flex-row">
        <Select value={claimId} onValueChange={setClaimId}>
          <SelectTrigger className="sm:max-w-xs" aria-label={t`Plan`}>
            <SelectValue placeholder={t`Choose a plan`} />
          </SelectTrigger>
          <SelectContent>
            {plans.map((plan) => (
              <SelectItem key={plan.id} value={plan.id}>
                {plan.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button disabled={!claimId} loading={isPending} onClick={() => assignPlan({ organisationId, claimId })}>
          <Trans>Activate the plan</Trans>
        </Button>
      </div>

      <div className="mt-6 flex items-center justify-between gap-6 rounded-lg border p-4">
        <div>
          <Label htmlFor="full-settings-menu">
            <Trans>Show all settings menus</Trans>
          </Label>

          <p className="mt-1 text-muted-foreground text-sm">
            <Trans>
              By default, a company sees a short menu: the team settings appear with its second team, and the connection
              to other software if its plan includes it.
            </Trans>
          </p>
        </div>

        <Switch
          id="full-settings-menu"
          checked={hasFullSettingsMenu}
          disabled={isMenuPending}
          onCheckedChange={(isEnabled) => setFullSettingsMenu({ organisationId, isEnabled })}
        />
      </div>
    </div>
  );
};
