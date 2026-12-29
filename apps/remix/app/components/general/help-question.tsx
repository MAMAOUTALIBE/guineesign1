import { IS_AI_ASSISTANT_CONFIGURED, SUPPORT_EMAIL } from '@documenso/lib/constants/app';
import { getHelpSheets, HELP_QUESTION_MAX_LENGTH } from '@documenso/lib/constants/help-sheets';
import type { THelpAnswer } from '@documenso/lib/types/help-answer';
import { Alert, AlertDescription } from '@documenso/ui/primitives/alert';
import { Button } from '@documenso/ui/primitives/button';
import { Label } from '@documenso/ui/primitives/label';
import { Textarea } from '@documenso/ui/primitives/textarea';
import { Trans } from '@lingui/react/macro';
import { FileTextIcon } from 'lucide-react';
import { type FormEvent, type KeyboardEvent, useState } from 'react';
import { Link } from 'react-router';

import { withFrenchSpacing } from '~/utils/french-spacing';

import { askHelpQuestion, HelpRateLimitError } from '../../../server/api/help/ask-question.client';

type HelpQuestionState =
  | { step: 'IDLE' }
  | { step: 'WORKING' }
  | { step: 'DONE'; result: THelpAnswer }
  | { step: 'FAILED'; isRateLimited: boolean };

export const HelpQuestion = () => {
  const [question, setQuestion] = useState('');
  const [state, setState] = useState<HelpQuestionState>({ step: 'IDLE' });

  const isWorking = state.step === 'WORKING';

  const ask = async () => {
    if (isWorking || !question.trim()) {
      return;
    }

    setState({ step: 'WORKING' });

    try {
      setState({ step: 'DONE', result: await askHelpQuestion(question.trim()) });
    } catch (err) {
      setState({ step: 'FAILED', isRateLimited: err instanceof HelpRateLimitError });
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void ask();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void ask();
    }
  };

  return (
    <section>
      <form onSubmit={onSubmit}>
        <Label htmlFor="help-question">
          <Trans>Your question</Trans>
        </Label>

        <Textarea
          id="help-question"
          className="mt-2 resize-none"
          rows={2}
          maxLength={HELP_QUESTION_MAX_LENGTH}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={onKeyDown}
          aria-describedby={IS_AI_ASSISTANT_CONFIGURED() ? 'help-question-notice' : undefined}
        />

        {IS_AI_ASSISTANT_CONFIGURED() && (
          <p id="help-question-notice" className="mt-2 text-muted-foreground text-sm">
            <Trans>
              An AI writes the answer from our help articles. Your question is sent to Groq, in the United States: leave
              out names, phone numbers and passwords.
            </Trans>
          </p>
        )}

        <Button type="submit" className="mt-4" loading={isWorking}>
          <Trans>Find an answer</Trans>
        </Button>
      </form>

      <div aria-live="polite">
        {state.step === 'DONE' && <HelpResult result={state.result} />}

        {state.step === 'FAILED' && (
          <Alert variant="warning" className="mt-6">
            <AlertDescription>
              {state.isRateLimited ? (
                <Trans>You have asked many questions in a short time. Wait a minute, then try again.</Trans>
              ) : (
                <Trans>The help could not answer. Try again, or choose an article below.</Trans>
              )}
            </AlertDescription>
          </Alert>
        )}
      </div>
    </section>
  );
};

/** The model writes other spaces, hyphens and apostrophes than the sheets. */
const toComparable = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ');

const HelpResult = ({ result }: { result: THelpAnswer }) => {
  const sheets = getHelpSheets().filter((sheet) => result.sheetIds.includes(sheet.id));
  const answer = toComparable(result.answer ?? '');

  // The model sometimes copies a note in its answer.
  const notes =
    result.status === 'ANSWERED'
      ? sheets.flatMap((sheet) => sheet.notes ?? []).filter((note) => !answer.includes(toComparable(note)))
      : [];

  return (
    <div className="mt-6 rounded-lg border p-4 md:p-6" data-testid="help-result">
      {result.answer && (
        <p lang="fr" className="whitespace-pre-line leading-relaxed">
          {withFrenchSpacing(result.answer)}
        </p>
      )}

      {/* Copied from the sheets, as the model can forget a warning or make one up. */}
      {notes.length > 0 && (
        <div lang="fr" className="mt-4 rounded-md bg-muted p-4" data-testid="help-notes">
          <p className="font-medium text-sm">Bon à savoir</p>

          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed">
            {notes.map((note) => (
              <li key={note}>{withFrenchSpacing(note)}</li>
            ))}
          </ul>
        </div>
      )}

      {result.status === 'NOT_FOUND' && (
        <p>
          <Trans>Our help does not answer this question.</Trans>
        </p>
      )}

      {sheets.length > 0 && (
        <div className="mt-4 first:mt-0">
          <p className="font-medium text-sm">
            {result.status === 'ANSWERED' && <Trans>This answer comes from:</Trans>}
            {result.status === 'NOT_FOUND' && <Trans>These articles are the closest:</Trans>}
            {result.status === 'SHEETS_ONLY' && <Trans>These articles should help you:</Trans>}
          </p>

          <ul lang="fr" className="mt-1">
            {sheets.map((sheet) => (
              <li key={sheet.id}>
                <Link
                  to={`/help/${sheet.id}`}
                  className="flex items-start gap-2 rounded-md py-2 underline underline-offset-4 hover:opacity-80"
                >
                  <FileTextIcon className="mt-0.5 h-5 w-5 flex-shrink-0 text-muted-foreground" aria-hidden />
                  {sheet.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="mt-4 text-muted-foreground text-sm">
        <Trans>
          Still need help? Write to{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="underline">
            {SUPPORT_EMAIL}
          </a>
          .
        </Trans>
      </p>
    </div>
  );
};
