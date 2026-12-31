// Songs live in the app's private documents folder, so they stay until the user removes them.
import { Directory, File, Paths } from 'expo-file-system';

const dir = () => {
  const d = new Directory(Paths.document, 'music');
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
};

// Only names are stored: iOS moves the documents folder when the app updates.
export const uriOf = (name) => new File(Paths.document, 'music', name).uri;

export function remove(name) {
  const f = new File(dir(), name);
  if (f.exists) f.delete();
}

export const init = async () => {};
export const canSave = () => true;
export const has = () => true;

/** Resolves to the size in bytes, or null when the download was cancelled. */
export async function download(url, name, onProgress, onTask) {
  const f = new File(dir(), name);
  if (f.exists) f.delete();
  let stopped = false;
  const task = File.createDownloadTask(url, f, {
    onProgress: ({ bytesWritten, totalBytes }) => totalBytes > 0 && onProgress?.(bytesWritten / totalBytes),
  });
  onTask?.(() => { stopped = true; task.cancel(); });
  try {
    const done = await task.downloadAsync();
    if (stopped || !done) { remove(name); return null; }
    return f.size || 0;
  } catch (e) {
    remove(name);
    if (stopped) return null;
    throw e;
  } finally {
    task.release();
  }
}
