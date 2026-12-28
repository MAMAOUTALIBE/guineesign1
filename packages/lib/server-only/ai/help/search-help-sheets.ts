import { prisma } from '@documenso/prisma';

import { getHelpSheets, type HelpSheet } from '../../../constants/help-sheets';

const MAX_SHEETS = 4;

/** Sheets far behind the best one share only a common word with the question. */
const MIN_SHARE_OF_BEST_SCORE = 0.35;

const removeAccents = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '');

/** Words of most questions, which say nothing about the subject. */
const QUESTION_WORDS_REGEX = /\b(comment|faire|fait|puis-je|peut-on|est-ce)\b/g;

/**
 * People often leave out the accents and the apostrophes, as in « daccord ». Each spelling is indexed, as
 * they do not always have the same stem.
 */
const toSearchText = (text: string) => {
  const normalized = text.toLowerCase().replaceAll('’', "'");
  const withoutAccents = removeAccents(normalized);

  return [normalized, withoutAccents, withoutAccents.replaceAll("'", '')].join(' ');
};

/**
 * Finds the sheets which match a question, best first.
 *
 * The sheets are part of the code, so they are sent along with the query rather than kept in a table.
 * PostgreSQL reduces the words to their French stems. A word counts more when few sheets contain it,
 * and when it is in the title.
 */
export const searchHelpSheets = async (question: string): Promise<HelpSheet[]> => {
  const sheets = getHelpSheets();

  const documents = sheets.map((sheet) => ({
    id: sheet.id,
    title: toSearchText(sheet.title),
    keywords: toSearchText(sheet.keywords),
    body: toSearchText([sheet.intro, ...(sheet.steps ?? []), ...(sheet.notes ?? [])].join(' ')),
  }));

  const rows = await prisma.$queryRaw<{ id: string; score: number }[]>`
    WITH sheet_words AS (
      SELECT
        sheet.id,
        word.lexeme,
        CASE
          WHEN 'A' = ANY(word.weights) THEN 1.0
          WHEN 'B' = ANY(word.weights) THEN 0.7
          ELSE 0.3
        END AS weight
      FROM jsonb_to_recordset(${JSON.stringify(documents)}::jsonb)
        AS sheet(id text, title text, keywords text, body text)
      CROSS JOIN LATERAL unnest(
        setweight(to_tsvector('french', sheet.title), 'A') ||
        setweight(to_tsvector('french', sheet.keywords), 'B') ||
        setweight(to_tsvector('french', sheet.body), 'C')
      ) AS word
    ),
    question_words AS (
      SELECT lexeme FROM unnest(to_tsvector('french', ${toSearchText(question).replace(QUESTION_WORDS_REGEX, ' ')}))
    ),
    rarity AS (
      SELECT lexeme, ln(1 + ${sheets.length}::float / count(*)) AS value
      FROM sheet_words
      GROUP BY lexeme
    )
    SELECT sheet_words.id, sum(sheet_words.weight * rarity.value)::float AS score
    FROM sheet_words
    JOIN question_words USING (lexeme)
    JOIN rarity USING (lexeme)
    GROUP BY sheet_words.id
    ORDER BY score DESC, sheet_words.id
    LIMIT ${MAX_SHEETS}
  `;

  const bestScore = rows[0]?.score ?? 0;

  return rows
    .filter((row) => row.score >= bestScore * MIN_SHARE_OF_BEST_SCORE)
    .flatMap((row) => sheets.find((sheet) => sheet.id === row.id) ?? []);
};
