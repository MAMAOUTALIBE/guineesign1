import { NEXT_PUBLIC_WEBAPP_URL } from '@documenso/lib/constants/app';
import { i18n, type MessageDescriptor } from '@lingui/core';

export const appMetaTags = (title?: MessageDescriptor) => {
  const description =
    'GuinéeSign1 : préparez, envoyez et signez vos documents en ligne. Plateforme libre basée sur Documenso.';

  return [
    {
      title: title ? `${i18n._(title)} - GuinéeSign1` : 'GuinéeSign1',
    },
    {
      name: 'description',
      content: description,
    },
    {
      name: 'keywords',
      content: 'GuinéeSign1, signature électronique, signer un PDF, document en ligne, Guinée, logiciel libre',
    },
    {
      name: 'author',
      content: 'GuinéeSign1',
    },
    {
      name: 'robots',
      content: 'index, follow',
    },
    {
      property: 'og:title',
      content: 'GuinéeSign1 - Signature électronique de documents',
    },
    {
      property: 'og:description',
      content: description,
    },
    {
      property: 'og:image',
      content: `${NEXT_PUBLIC_WEBAPP_URL()}/opengraph-image.jpg`,
    },
    {
      property: 'og:type',
      content: 'website',
    },
    {
      name: 'twitter:card',
      content: 'summary_large_image',
    },
    {
      name: 'twitter:description',
      content: description,
    },
    {
      name: 'twitter:image',
      content: `${NEXT_PUBLIC_WEBAPP_URL()}/opengraph-image.jpg`,
    },
  ];
};
