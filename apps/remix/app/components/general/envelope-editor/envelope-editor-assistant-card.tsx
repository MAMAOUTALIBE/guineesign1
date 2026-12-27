import { useCurrentEnvelopeEditor } from '@documenso/lib/client-only/providers/envelope-editor-provider';
import { IS_AI_ASSISTANT_CONFIGURED } from '@documenso/lib/constants/app';
import { Button } from '@documenso/ui/primitives/button';
import { Card } from '@documenso/ui/primitives/card';
import { Trans } from '@lingui/react/macro';
import { DocumentStatus } from '@prisma/client';
import { SparklesIcon } from 'lucide-react';
import { useState } from 'react';
import { useRevalidator } from 'react-router';

import { AiFeaturesEnableDialog } from '~/components/dialogs/ai-features-enable-dialog';
import { EnvelopeAssistantDialog } from '~/components/dialogs/envelope-assistant-dialog';
import { useCurrentTeam } from '~/providers/team';

export const EnvelopeEditorAssistantCard = () => {
  const { envelope, isEmbedded, isDocument } = useCurrentEnvelopeEditor();

  const isAvailable =
    IS_AI_ASSISTANT_CONFIGURED() &&
    !isEmbedded &&
    isDocument &&
    envelope.status === DocumentStatus.DRAFT &&
    envelope.envelopeItems.length > 0;

  return isAvailable ? <AssistantCard /> : null;
};

const AssistantCard = () => {
  const team = useCurrentTeam();
  const { revalidate } = useRevalidator();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEnableDialogOpen, setIsEnableDialogOpen] = useState(false);

  const onPrepareClick = () => {
    if (team.preferences.aiFeaturesEnabled) {
      setIsDialogOpen(true);
    } else {
      setIsEnableDialogOpen(true);
    }
  };

  const onEnabled = () => {
    void revalidate().then(() => setIsDialogOpen(true));
  };

  return (
    <Card backdropBlur={false} className="flex flex-wrap items-center justify-between gap-4 border p-6">
      <div className="min-w-0 flex-1 basis-64">
        <h3 className="font-semibold">
          <Trans>Assistant</Trans>
        </h3>
        <p className="mt-1.5 text-muted-foreground text-sm">
          <Trans>It reads the document and suggests the recipients, the fields and the message. You decide.</Trans>
        </p>
      </div>

      <Button type="button" onClick={onPrepareClick} data-testid="assistant-open-button">
        <SparklesIcon className="mr-2 -ml-1 h-4 w-4" />
        <Trans>Prepare the document</Trans>
      </Button>

      {isDialogOpen && <EnvelopeAssistantDialog onClose={() => setIsDialogOpen(false)} />}

      <AiFeaturesEnableDialog
        isAssistant
        open={isEnableDialogOpen}
        onOpenChange={setIsEnableDialogOpen}
        onEnabled={onEnabled}
      />
    </Card>
  );
};
