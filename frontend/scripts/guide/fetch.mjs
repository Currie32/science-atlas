// The structure files (step guide-1): fetched once into the git-ignored checks folder, never into the repo. curl, so a proxy is honoured.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { checksDir } from '../checks-dir.mjs';

export const guideDir = () => join(checksDir(), 'guide');
export const entryUrl = id => `https://www.ebi.ac.uk/pdbe/entry-files/download/${id}.cif`;

export function entryText(id) {
  if (!/^[0-9a-z]{4}$/.test(id)) throw new Error(`not a PDB id: ${id}`);
  const file = join(guideDir(), `${id}.cif`);
  if (!existsSync(file)) {
    mkdirSync(guideDir(), { recursive: true });
    execFileSync('curl', ['-sSf', '--max-time', '180', '-o', `${file}.part`, entryUrl(id)], { stdio: ['ignore', 'inherit', 'inherit'] });
    renameSync(`${file}.part`, file);
  }
  return readFileSync(file, 'utf8');
}
