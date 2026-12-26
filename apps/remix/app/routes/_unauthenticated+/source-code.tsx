import { NEXT_PUBLIC_SOURCE_CODE_URL, SUPPORT_EMAIL } from '@documenso/lib/constants/app';
import { Button } from '@documenso/ui/primitives/button';
import { msg } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';

import { appMetaTags } from '~/utils/meta';

export function meta() {
  return appMetaTags(msg`Source code and license`);
}

export default function SourceCode() {
  const sourceCodeUrl = NEXT_PUBLIC_SOURCE_CODE_URL();

  return (
    <div className="w-screen max-w-lg px-4">
      <div className="rounded-xl border border-border bg-neutral-100 p-6 dark:bg-background">
        <h1 className="font-semibold text-2xl">
          <Trans>Source code and license</Trans>
        </h1>

        <div className="mt-4 flex flex-col gap-y-4 text-muted-foreground text-sm">
          <p>
            <Trans>
              GuinéeSign1 is a modified version of{' '}
              <a
                className="text-documenso-700 underline"
                href="https://github.com/documenso/documenso"
                target="_blank"
                rel="noopener noreferrer"
              >
                Documenso
              </a>
              , © Documenso, Inc. and contributors. It is not affiliated with or endorsed by Documenso, Inc.
            </Trans>
          </p>

          <p>
            <Trans>
              This program is free software: you can use, study, share and modify it under the terms of the{' '}
              <a
                className="text-documenso-700 underline"
                href="https://www.gnu.org/licenses/agpl-3.0.html"
                target="_blank"
                rel="noopener noreferrer"
              >
                GNU Affero General Public License, version 3
              </a>
              .
            </Trans>
          </p>

          <p>
            <Trans>It is provided without any warranty, to the extent permitted by law.</Trans>
          </p>

          {sourceCodeUrl ? (
            <Button asChild className="w-full">
              <a href={sourceCodeUrl} target="_blank" rel="noopener noreferrer">
                <Trans>View the source code of this version</Trans>
              </a>
            </Button>
          ) : (
            <p>
              <Trans>
                To receive the source code of this version free of charge, write to{' '}
                <a className="text-documenso-700 underline" href={`mailto:${SUPPORT_EMAIL}`}>
                  {SUPPORT_EMAIL}
                </a>
                .
              </Trans>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
