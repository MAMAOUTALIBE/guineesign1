import { useCurrentEnvelopeEditor } from '@documenso/lib/client-only/providers/envelope-editor-provider';
import { RECIPIENT_ROLES_DESCRIPTION } from '@documenso/lib/constants/recipient-roles';
import { AppErrorCode } from '@documenso/lib/errors/app-error';
import {
  ASSISTANT_INSTRUCTION_MAX_LENGTH,
  type TAssistantNotice,
  type TAssistantProposal,
} from '@documenso/lib/types/assistant-proposal';
import { ZRecipientAuthOptionsSchema } from '@documenso/lib/types/document-auth';
import { FIELD_META_DEFAULT_VALUES, ZEnvelopeFieldAndMetaSchema } from '@documenso/lib/types/field-meta';
import { formatPhoneNumber } from '@documenso/lib/utils/phone';
import { trpc } from '@documenso/trpc/react';
import { Alert, AlertDescription } from '@documenso/ui/primitives/alert';
import { Button } from '@documenso/ui/primitives/button';
import { Checkbox } from '@documenso/ui/primitives/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@documenso/ui/primitives/dialog';
import { Label } from '@documenso/ui/primitives/label';
import { Textarea } from '@documenso/ui/primitives/textarea';
import { useToast } from '@documenso/ui/primitives/use-toast';
import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import { Plural, Trans, useLingui } from '@lingui/react/macro';
import { FieldType } from '@prisma/client';
import { Loader2Icon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { PrepareDocumentError, requestDocumentPreparation } from '../../../server/api/ai/prepare-document.client';

const NOTICE_MESSAGES: Record<TAssistantNotice, MessageDescriptor> = {
  PARTIALLY_READ: msg`The document is long, so the assistant only read part of it.`,
  UNREADABLE_PAGES: msg`Some pages could not be read, such as scanned or rotated pages. Check them yourself.`,
  UNVERIFIED_DETAILS_REMOVED: msg`A name or a contact that is not written in your document or your request was removed.`,
  SIGNER_WITHOUT_SIGNATURE: msg`A signer has no signature field. Add one in the next step.`,
  FIELDS_NOT_PLACED: msg`Some fields could not be placed. Add them in the next step.`,
  FIELD_POSITIONS_TO_CHECK: msg`There is little room for some fields. Check their position in the next step.`,
};

const getErrorMessage = (error: unknown): MessageDescriptor => {
  const code = error instanceof PrepareDocumentError ? error.code : AppErrorCode.UNKNOWN_ERROR;

  switch (code) {
    case AppErrorCode.TOO_MANY_REQUESTS:
      return msg`The assistant has reached its limit. Wait a minute, then try again.`;
    case AppErrorCode.INVALID_BODY:
      return msg`This document has no text to read. It may be a scan: add the recipients and the fields yourself.`;
    case AppErrorCode.NOT_SETUP:
      return msg`The assistant is not set up correctly. Contact the person who manages the platform.`;
    default:
      return msg`The assistant could not prepare this document. Try again, or add the recipients and the fields yourself.`;
  }
};

type DialogState =
  | { step: 'REQUEST'; error?: MessageDescriptor }
  | { step: 'WORKING' }
  | { step: 'REVIEW'; proposal: TAssistantProposal; error?: MessageDescriptor };

type EnvelopeAssistantDialogProps = {
  onClose: () => void;
};

/**
 * Mounted when opened, so each use starts from an empty request.
 */
export const EnvelopeAssistantDialog = ({ onClose }: EnvelopeAssistantDialogProps) => {
  const { t, i18n } = useLingui();
  const { toast } = useToast();
  const { envelope, flushAutosave, syncEnvelope } = useCurrentEnvelopeEditor();

  const [state, setState] = useState<DialogState>({ step: 'REQUEST' });
  const [instruction, setInstruction] = useState('');
  const [excludedKeys, setExcludedKeys] = useState<string[]>([]);
  const [isMessageIncluded, setIsMessageIncluded] = useState(true);
  const [isApplying, setIsApplying] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  const { mutateAsync: setRecipients } = trpc.envelope.recipient.set.useMutation();
  const { mutateAsync: createFields } = trpc.envelope.field.createMany.useMutation();
  const { mutateAsync: updateEnvelope } = trpc.envelope.update.useMutation();

  useEffect(() => () => abortControllerRef.current?.abort(), []);

  const onPrepareClick = async () => {
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    setState({ step: 'WORKING' });

    try {
      // The server reads the saved document, so save what was just typed.
      await flushAutosave();

      const proposal = await requestDocumentPreparation(
        { envelopeId: envelope.id, teamId: envelope.teamId, instruction: instruction.trim() },
        abortController.signal,
      );

      setExcludedKeys([]);
      setState({ step: 'REVIEW', proposal });
    } catch (err) {
      if (!abortController.signal.aborted) {
        console.error(err);
        setState({ step: 'REQUEST', error: getErrorMessage(err) });
      }
    }
  };

  const onApplyClick = async (proposal: TAssistantProposal) => {
    setIsApplying(true);

    try {
      const currentEnvelope = await flushAutosave();

      const addedRecipients = proposal.recipients.filter(
        (recipient) => recipient.id === null && !excludedKeys.includes(recipient.key),
      );

      const recipientIds = new Map(proposal.recipients.map((recipient) => [recipient.key, recipient.id]));

      if (addedRecipients.length > 0) {
        // The empty recipient of a new document would block the sending.
        const keptRecipients = currentEnvelope.recipients.filter(
          (recipient) =>
            recipient.name ||
            recipient.email ||
            recipient.phone ||
            currentEnvelope.fields.some((field) => field.recipientId === recipient.id),
        );

        const lastSigningOrder = Math.max(0, ...keptRecipients.map((recipient) => recipient.signingOrder ?? 0));

        const { data: savedRecipients } = await setRecipients({
          envelopeId: currentEnvelope.id,
          envelopeType: currentEnvelope.type,
          recipients: [
            ...keptRecipients.map((recipient) => ({
              id: recipient.id,
              name: recipient.name,
              email: recipient.email,
              phone: recipient.phone ?? '',
              role: recipient.role,
              signingOrder: recipient.signingOrder ?? undefined,
              actionAuth: ZRecipientAuthOptionsSchema.parse(recipient.authOptions)?.actionAuth ?? [],
            })),
            ...addedRecipients.map((recipient, index) => ({
              clientId: recipient.key,
              name: recipient.name,
              email: recipient.email,
              phone: recipient.phone,
              role: recipient.role,
              signingOrder: lastSigningOrder + index + 1,
            })),
          ],
        });

        for (const recipient of savedRecipients) {
          if (recipient.clientId) {
            recipientIds.set(recipient.clientId, recipient.id);
          }
        }
      }

      const fields = proposal.fields.flatMap(({ recipientKey, type, ...position }) => {
        const recipientId = excludedKeys.includes(recipientKey) ? null : recipientIds.get(recipientKey);

        if (!recipientId) {
          return [];
        }

        const fieldAndMeta = ZEnvelopeFieldAndMetaSchema.parse({
          type,
          fieldMeta: structuredClone(FIELD_META_DEFAULT_VALUES[type]),
        });

        return [{ ...fieldAndMeta, ...position, recipientId }];
      });

      if (fields.length > 0) {
        await createFields({ envelopeId: currentEnvelope.id, data: fields });
      }

      if (isMessageIncluded && (proposal.subject || proposal.message)) {
        await updateEnvelope({
          envelopeId: currentEnvelope.id,
          meta: { subject: proposal.subject, message: proposal.message },
        });
      }

      await syncEnvelope();

      toast({
        title: t`Document prepared`,
        description: t`Check the fields in the next step before sending.`,
      });

      onClose();
    } catch (err) {
      console.error(err);

      // Some of it may be saved already, so show the real state of the document.
      await syncEnvelope().catch(() => null);

      setState({
        step: 'REVIEW',
        proposal,
        error: msg`Not everything could be added. Close this window and check the document.`,
      });
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && !isApplying && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {state.step === 'REVIEW' ? <Trans>Check the suggestions</Trans> : <Trans>Prepare the document</Trans>}
          </DialogTitle>
          <DialogDescription>
            {state.step === 'REVIEW' ? (
              <Trans>Nothing is saved until you add them, and nothing is sent.</Trans>
            ) : (
              <Trans>The assistant suggests the recipients, the fields and the message.</Trans>
            )}
          </DialogDescription>
        </DialogHeader>

        {state.step === 'REQUEST' && (
          <>
            {state.error && (
              <Alert variant="destructive">
                <AlertDescription>{i18n._(state.error)}</AlertDescription>
              </Alert>
            )}

            <div>
              <Label htmlFor="assistant-instruction">
                <Trans>Your request (optional)</Trans>
              </Label>
              <Textarea
                id="assistant-instruction"
                className="mt-2 min-h-24"
                maxLength={ASSISTANT_INSTRUCTION_MAX_LENGTH}
                placeholder={t`Example: Mamadou Diallo signs first, his WhatsApp number is 622 12 34 56`}
                value={instruction}
                onChange={(event) => setInstruction(event.target.value)}
              />
            </div>

            <p className="text-muted-foreground text-xs">
              <Trans>
                The text of the document is sent to Groq, in the United States. Avoid confidential documents.
              </Trans>
            </p>

            <DialogFooter>
              <Button type="button" variant="secondary" onClick={onClose}>
                <Trans>Cancel</Trans>
              </Button>
              <Button type="button" onClick={() => void onPrepareClick()}>
                <Trans>Get suggestions</Trans>
              </Button>
            </DialogFooter>
          </>
        )}

        {state.step === 'WORKING' && (
          <>
            <div className="flex items-center gap-3 py-8" role="status">
              <Loader2Icon className="h-5 w-5 animate-spin text-muted-foreground" />
              <p className="text-muted-foreground text-sm">
                <Trans>The assistant is reading the document…</Trans>
              </p>
            </div>

            <DialogFooter>
              <Button type="button" variant="secondary" onClick={onClose}>
                <Trans>Cancel</Trans>
              </Button>
            </DialogFooter>
          </>
        )}

        {state.step === 'REVIEW' && (
          <>
            {state.error && (
              <Alert variant="destructive">
                <AlertDescription>{i18n._(state.error)}</AlertDescription>
              </Alert>
            )}

            <AssistantProposalReview
              proposal={state.proposal}
              excludedKeys={excludedKeys}
              onExcludedKeysChange={setExcludedKeys}
              isMessageIncluded={isMessageIncluded}
              onMessageIncludedChange={setIsMessageIncluded}
            />

            <DialogFooter>
              <Button type="button" variant="secondary" disabled={isApplying} onClick={onClose}>
                <Trans>Close</Trans>
              </Button>
              {!state.error && (
                <Button type="button" loading={isApplying} onClick={() => void onApplyClick(state.proposal)}>
                  <Trans>Add to the document</Trans>
                </Button>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

type AssistantProposalReviewProps = {
  proposal: TAssistantProposal;
  excludedKeys: string[];
  onExcludedKeysChange: (keys: string[]) => void;
  isMessageIncluded: boolean;
  onMessageIncludedChange: (isIncluded: boolean) => void;
};

const AssistantProposalReview = ({
  proposal,
  excludedKeys,
  onExcludedKeysChange,
  isMessageIncluded,
  onMessageIncludedChange,
}: AssistantProposalReviewProps) => {
  const { i18n } = useLingui();

  const pointsToCheck = [...proposal.notices.map((notice) => i18n._(NOTICE_MESSAGES[notice])), ...proposal.remarks];

  return (
    <div className="space-y-5 text-sm">
      <section>
        <h4 className="font-medium">
          <Trans>Recipients and fields</Trans>
        </h4>

        {proposal.recipients.length === 0 && (
          <p className="mt-2 text-muted-foreground">
            <Trans>No recipient was found.</Trans>
          </p>
        )}

        <ul className="mt-2 divide-y rounded-lg border">
          {proposal.recipients.map((recipient) => {
            const fields = proposal.fields.filter((field) => field.recipientKey === recipient.key);
            const signatureCount = fields.filter((field) => field.type === FieldType.SIGNATURE).length;
            const otherFieldCount = fields.length - signatureCount;
            const contact = recipient.email || (recipient.phone && formatPhoneNumber(recipient.phone));
            const checkboxId = `assistant-recipient-${recipient.key}`;

            return (
              <li key={recipient.key} className="flex items-start gap-3 p-3" data-testid="assistant-recipient">
                <Checkbox
                  id={checkboxId}
                  className="mt-0.5"
                  checked={!excludedKeys.includes(recipient.key)}
                  onCheckedChange={(checked) =>
                    onExcludedKeysChange(
                      checked === true
                        ? excludedKeys.filter((key) => key !== recipient.key)
                        : [...excludedKeys, recipient.key],
                    )
                  }
                />

                <label htmlFor={checkboxId} className="min-w-0 flex-1">
                  <span className="block break-words font-medium">
                    {recipient.name || <Trans>Name to complete</Trans>}
                    <span className="font-normal text-muted-foreground">
                      {' · '}
                      {i18n._(RECIPIENT_ROLES_DESCRIPTION[recipient.role].roleName)}
                    </span>
                  </span>
                  <span className="block break-words text-muted-foreground">
                    {contact || <Trans>Email or WhatsApp number to complete</Trans>}
                  </span>
                  <span className="block text-muted-foreground">
                    <Plural value={signatureCount} _0="No signature" one="# signature" other="# signatures" />
                    {otherFieldCount > 0 && (
                      <>
                        {', '}
                        <Plural value={otherFieldCount} one="# other field" other="# other fields" />
                      </>
                    )}
                    {recipient.id !== null && (
                      <>
                        {' · '}
                        <Trans>already on the document</Trans>
                      </>
                    )}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      {(proposal.subject || proposal.message) && (
        <section>
          <div className="flex items-center gap-3">
            <Checkbox
              id="assistant-message"
              checked={isMessageIncluded}
              onCheckedChange={(checked) => onMessageIncludedChange(checked === true)}
            />
            <Label htmlFor="assistant-message">
              <Trans>Use this message in the email</Trans>
            </Label>
          </div>

          <div className="mt-2 rounded-lg border p-3">
            <p className="break-words font-medium">{proposal.subject}</p>
            <p className="mt-1 whitespace-pre-wrap break-words text-muted-foreground">{proposal.message}</p>
          </div>
        </section>
      )}

      {pointsToCheck.length > 0 && (
        <section>
          <h4 className="font-medium">
            <Trans>To check</Trans>
          </h4>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground" data-testid="assistant-points">
            {pointsToCheck.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
