import { useOptionalSession } from '@documenso/lib/client-only/providers/session';
import type { TRecipientLite } from '@documenso/lib/types/recipient';
import { createWhatsAppLink } from '@documenso/lib/utils/phone';
import { formatSigningLink } from '@documenso/lib/utils/recipients';
import { WhatsAppIcon } from '@documenso/ui/icons/whatsapp';
import { Button } from '@documenso/ui/primitives/button';
import { Trans, useLingui } from '@lingui/react/macro';

export type DocumentWhatsAppButtonProps = {
  recipient: Pick<TRecipientLite, 'name' | 'phone' | 'token'>;
  documentTitle: string;
  /** Shares the signed document instead of asking for a signature. */
  isCompleted?: boolean;
  onShare?: () => void;
};

/**
 * Opens the WhatsApp of the sender with the message written. Nothing is sent from the
 * server, so the audit log cannot state that the recipient received it.
 */
export const DocumentWhatsAppButton = ({
  recipient,
  documentTitle,
  isCompleted = false,
  onShare,
}: DocumentWhatsAppButtonProps) => {
  const { t } = useLingui();
  const { sessionData } = useOptionalSession();

  const senderName = sessionData?.user.name || 'GuinéeSign1';
  const recipientName = recipient.name.trim();
  const signingLink = formatSigningLink(recipient.token);

  const greeting = recipientName ? t`Hello ${recipientName},` : t`Hello,`;

  const body = isCompleted
    ? t`The document "${documentTitle}" has been signed by everyone. Download your copy here:`
    : t`${senderName} invites you to sign the document "${documentTitle}". Open this link to read and sign it:`;

  const link = isCompleted ? `${signingLink}/complete` : signingLink;

  const text = [greeting, body, link, t`This link is personal, please do not forward it.`].join('\n\n');

  return (
    <Button asChild variant="outline" size="sm" className="h-7 gap-1 px-2 text-xs">
      <a
        href={createWhatsAppLink({ phone: recipient.phone, text })}
        target="_blank"
        rel="noopener noreferrer"
        title={isCompleted ? t`Send the signed document by WhatsApp` : t`Send by WhatsApp`}
        onClick={onShare}
      >
        <WhatsAppIcon className="h-4 w-4 text-[#128C7E]" />
        <Trans>WhatsApp</Trans>
      </a>
    </Button>
  );
};
