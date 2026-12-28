import { getHelpSheets } from '@documenso/lib/constants/help-sheets';
import { msg } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { ChevronLeftIcon } from 'lucide-react';
import { Link } from 'react-router';

import { withFrenchSpacing } from '~/utils/french-spacing';
import { appMetaTags } from '~/utils/meta';

import type { Route } from './+types/help.$sheetId';

export function meta() {
  return appMetaTags(msg`Help`);
}

export function loader({ params }: Route.LoaderArgs) {
  const sheet = getHelpSheets().find(({ id }) => id === params.sheetId);

  if (!sheet) {
    throw new Response('Not Found', { status: 404 });
  }

  return { sheet };
}

export default function HelpSheetPage({ loaderData }: Route.ComponentProps) {
  const { sheet } = loaderData;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 md:px-8">
      <Link to="/help" className="inline-flex items-center text-documenso-700 hover:opacity-80">
        <ChevronLeftIcon className="mr-2 h-5 w-5" aria-hidden />
        <Trans>Help</Trans>
      </Link>

      <article lang="fr" className="mt-4 leading-relaxed">
        <h1 className="text-balance font-bold text-2xl leading-tight md:text-3xl">{sheet.title}</h1>

        <p className="mt-4">{withFrenchSpacing(sheet.intro)}</p>

        {sheet.steps && (
          <ol className="mt-6 list-decimal space-y-3 pl-6 marker:font-semibold">
            {sheet.steps.map((step) => (
              <li key={step} className="pl-1">
                {withFrenchSpacing(step)}
              </li>
            ))}
          </ol>
        )}

        {sheet.notes && (
          <div className="mt-8 rounded-lg border p-4 md:p-6">
            <h2 className="font-semibold">Bon à savoir</h2>

            <ul className="mt-3 list-disc space-y-2 pl-5">
              {sheet.notes.map((note) => (
                <li key={note}>{withFrenchSpacing(note)}</li>
              ))}
            </ul>
          </div>
        )}
      </article>
    </div>
  );
}
