/**
 * Messaging apps open a shared link to build its preview, before anybody reads it.
 */
const LINK_PREVIEW_USER_AGENT =
  /^WhatsApp\/|facebookexternalhit|Facebot|TelegramBot|Twitterbot|Slackbot|LinkedInBot|Discordbot|SkypeUriPreview|Viber/i;

export const isLinkPreviewUserAgent = (userAgent?: string | null) =>
  Boolean(userAgent && LINK_PREVIEW_USER_AGENT.test(userAgent));
