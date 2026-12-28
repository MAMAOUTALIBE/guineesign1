import { getHelpSheets, HELP_CATEGORIES } from '@documenso/lib/constants/help-sheets';
import { msg } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { Link } from 'react-router';

import { HelpQuestion } from '~/components/general/help-question';
import { appMetaTags } from '~/utils/meta';

export function meta() {
  return appMetaTags(msg`Help`);
}

export default function HelpPage() {
  const sheets = getHelpSheets();

  return (
    <div className="mx-auto w-full max-w-3xl px-4 md:px-8">
      <h1 className="font-bold text-3xl">
        <Trans>Help</Trans>
      </h1>

      <p className="mt-1 mb-8 text-muted-foreground">
        <Trans>Ask a question about GuinéeSign1, or choose an article.</Trans>
      </p>

      <HelpQuestion />

      <div lang="fr" className="mt-10 space-y-8">
        {HELP_CATEGORIES.map((category) => (
          <section key={category}>
            <h2 className="font-semibold text-lg">{category}</h2>

            <ul className="mt-2 divide-y rounded-lg border">
              {sheets
                .filter((sheet) => sheet.category === category)
                .map((sheet) => (
                  <li key={sheet.id}>
                    <Link to={`/help/${sheet.id}`} className="block px-4 py-3 hover:bg-muted/50">
                      {sheet.title}
                    </Link>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
