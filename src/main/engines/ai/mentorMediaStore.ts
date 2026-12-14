import { app, nativeImage } from 'electron';
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const MEDIA_PREFIX = 'media://';
const SAFE_MEDIA_FILE_RE = /^img-[a-zA-Z0-9_-]+\.(jpg|png)$/;

/**
 * Lightweight local media store for AI Mentor screenshots.
 * Keeps `sinetx-mentor.sqlite` tiny and fast by storing compressed JPEG files
 * inside `<userData>/mentor-media/` and saving only a short `media://...`
 * reference inside SQLite.
 */
export class MentorMediaStore {
  private readonly dirPath: string;

  constructor(baseDir?: string) {
    const root = baseDir ?? (app ? app.getPath('userData') : process.cwd());
    this.dirPath = path.join(root, 'mentor-media');
  }

  private ensureDir(): void {
    if (!existsSync(this.dirPath)) {
      mkdirSync(this.dirPath, { recursive: true });
    }
  }

  /**
   * Converts a `data:image/...;base64,...` URL into a compressed `.jpg` file
   * on disk and returns a compact `media://img-...jpg` reference.
   * Already-stored `media://` references are returned unchanged.
   */
  externalizeDataUrl(raw?: string): string {
    if (!raw) return '';
    if (raw.startsWith(MEDIA_PREFIX)) return raw;
    const match = /^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i.exec(raw);
    if (!match) return '';

    const rawBuf = Buffer.from(match[2], 'base64');
    if (rawBuf.length === 0) return '';

    this.ensureDir();
    const id = `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    let outBuf: Buffer = rawBuf;
    let ext: 'jpg' | 'png' = match[1].toLowerCase() === 'png' ? 'png' : 'jpg';

    try {
      if (nativeImage && typeof nativeImage.createFromBuffer === 'function') {
        let img = nativeImage.createFromBuffer(rawBuf);
        if (!img.isEmpty()) {
          const size = img.getSize();
          if (size.width > 1200) {
            img = img.resize({ width: 1200, quality: 'good' });
          }
          const jpeg = img.toJPEG(82);
          if (jpeg && jpeg.length > 0) {
            outBuf = jpeg;
            ext = 'jpg';
          }
        }
      }
    } catch {
      // Fall back to original buffer in headless / non-Electron test environments
    }

    const fileName = `${id}.${ext}`;
    writeFileSync(path.join(this.dirPath, fileName), outBuf);
    return `${MEDIA_PREFIX}${fileName}`;
  }

  /**
   * Hydrates a stored `media://img-...jpg` reference back into a `data:image/...` URL
   * for rendering in the sandboxed Electron Renderer. Legacy `data:image/...` strings
   * are passed through unchanged for backward compatibility.
   */
  hydrateToDataUrl(ref?: string): string | undefined {
    if (!ref) return undefined;
    if (ref.startsWith('data:image/')) return ref;
    if (!ref.startsWith(MEDIA_PREFIX)) return undefined;

    const fileName = ref.slice(MEDIA_PREFIX.length);
    if (!SAFE_MEDIA_FILE_RE.test(fileName)) return undefined;

    const fullPath = path.join(this.dirPath, fileName);
    if (!existsSync(fullPath)) return undefined;

    try {
      const buf = readFileSync(fullPath);
      const mime = fileName.endsWith('.png') ? 'image/png' : 'image/jpeg';
      return `data:${mime};base64,${buf.toString('base64')}`;
    } catch {
      return undefined;
    }
  }

  deleteRef(ref?: string): void {
    if (!ref || !ref.startsWith(MEDIA_PREFIX)) return;
    const fileName = ref.slice(MEDIA_PREFIX.length);
    if (!SAFE_MEDIA_FILE_RE.test(fileName)) return;
    const fullPath = path.join(this.dirPath, fileName);
    try {
      if (existsSync(fullPath)) unlinkSync(fullPath);
    } catch {
      // ignore
    }
  }
}
