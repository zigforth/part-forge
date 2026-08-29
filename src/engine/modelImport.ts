import { parseStl } from './stlImport';
import { parse3mf, type NamedModel } from './threeMfImport';

export type ModelFormat = 'stl' | '3mf';

/** Formats the importer can actually read, for file pickers and validation. */
export const SUPPORTED_EXTENSIONS = ['.stl', '.3mf'] as const;

export function formatFor(fileName: string): ModelFormat | null {
  if (/\.stl$/i.test(fileName)) return 'stl';
  if (/\.3mf$/i.test(fileName)) return '3mf';
  return null;
}

export function isSupportedModel(fileName: string): boolean {
  return formatFor(fileName) !== null;
}

/** Human-readable reason a file was rejected, for the failures list. */
export function rejectionReason(fileName: string): string {
  if (/\.step$/i.test(fileName) || /\.stp$/i.test(fileName)) {
    return 'STEP is CAD source, not a mesh — export STL or 3MF from Bambu Studio';
  }
  return 'Unsupported file type — needs .stl or .3mf';
}

/**
 * Read a file into one or more measured models.
 *
 * STL is always a single mesh; a 3MF plate can hold many objects, so both return arrays
 * and the caller doesn't care which format it was.
 */
export async function importModelFile(file: File): Promise<NamedModel[]> {
  const format = formatFor(file.name);
  if (!format) throw new Error(rejectionReason(file.name));

  const buffer = await file.arrayBuffer();

  if (format === '3mf') {
    return parse3mf(buffer);
  }

  const baseName = file.name.replace(/\.stl$/i, '');
  return [{ name: baseName, ...parseStl(buffer) }];
}