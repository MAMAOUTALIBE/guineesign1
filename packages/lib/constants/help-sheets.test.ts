import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getHelpSheets } from './help-sheets';

const normalize = (text: string) => text.replaceAll('’', "'").replaceAll('\u00a0', ' ');

/** Labels of other programs. */
const EXTERNAL_LABELS = ['Enregistrer sous'];

describe('getHelpSheets', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_PLANS_ENABLED', 'true');
    vi.stubEnv('GROQ_API_KEY', 'test');
  });

  afterEach(() => vi.unstubAllEnvs());

  it('has a unique ID for each sheet', () => {
    const ids = getHelpSheets().map(({ id }) => id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it('only quotes labels which exist in the French interface', () => {
    const catalog = readFileSync(join(__dirname, '../translations/fr/web.po'), 'utf8');

    const labels = new Set(
      [...catalog.matchAll(/^msgstr ((?:".*"\n?)+)/gm)].map(([, value]) =>
        normalize([...value.matchAll(/"(.*)"/g)].map(([, line]) => line).join('')),
      ),
    );

    const quoted = [...JSON.stringify(getHelpSheets()).matchAll(/« (.+?) »/g)].map(([, label]) => normalize(label));

    expect(quoted.length).toBeGreaterThan(50);
    expect(quoted.filter((label) => !labels.has(label) && !EXTERNAL_LABELS.includes(label))).toEqual([]);
  });

  it('leaves out the sheets of features which are turned off', () => {
    vi.stubEnv('NEXT_PUBLIC_PLANS_ENABLED', '');
    vi.stubEnv('GROQ_API_KEY', '');

    const ids = getHelpSheets().map(({ id }) => id);

    expect(ids).not.toContain('comprendre-son-forfait');
    expect(ids).not.toContain('preparer-avec-l-assistant');
  });
});
