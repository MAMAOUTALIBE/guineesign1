import { trpc } from '@documenso/trpc/react';
import { Button } from '@documenso/ui/primitives/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@documenso/ui/primitives/dialog';
import { useToast } from '@documenso/ui/primitives/use-toast';
import { Trans, useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { useRevalidator } from 'react-router';

export const PlansInstallDialog = () => {
  const { t } = useLingui();
  const { toast } = useToast();
  const { revalidate } = useRevalidator();

  const [open, setOpen] = useState(false);

  const { mutate: installPlans, isPending } = trpc.admin.claims.installPlans.useMutation({
    onSuccess: async () => {
      setOpen(false);
      toast({ title: t`Plans installed` });

      await revalidate();
    },
    onError: () => {
      toast({
        title: t`The plans could not be installed`,
        description: t`Try again in a moment.`,
        variant: 'destructive',
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={(value) => !isPending && setOpen(value)}>
      <DialogTrigger asChild>
        <Button>
          <Trans>Install the plans</Trans>
        </Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            <Trans>Install the plans</Trans>
          </DialogTitle>
          <DialogDescription>
            <Trans>
              The plans Gratuit, Pro, Entreprise and Institution replace four existing claims. The organisations on the
              free claim get the limits of Gratuit straight away. The ones owned by an administrator get Institution,
              which has no limits.
            </Trans>
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button variant="secondary" disabled={isPending} onClick={() => setOpen(false)}>
            <Trans>Cancel</Trans>
          </Button>
          <Button loading={isPending} onClick={() => installPlans()}>
            <Trans>Install the plans</Trans>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
