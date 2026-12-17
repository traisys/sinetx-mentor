import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync } from 'node:fs';
import path from 'node:path';

export interface DataMigrationResult {
  migratedDb: boolean;
  copiedMediaFiles: number;
  sourceDir: string | null;
}

const LEGACY_APP_DIR_NAME = 'sinetx-mentor';
const LEGACY_DB_FILENAME = 'sinetx-mentor.sqlite';
const MEDIA_DIR_NAME = 'mentor-media';

/**
 * Safely copies persisted user data (SQLite database with AI chat history,
 * Mentor Wiki, settings, safeStorage-encrypted API keys, plus `mentor-media/`
 * screenshots) from the previous `sinetx-mentor` userData directory into the
 * new `Mentorium` userData directory on first launch.
 *
 * Non-destructive: original `sinetx-mentor` files are left untouched, and an
 * existing `mentorium.sqlite` is never overwritten.
 */
export function migrateLegacyUserData(
  targetUserDataDir: string,
  targetDbFileName: string,
  legacyUserDataDirOverride?: string
): DataMigrationResult {
  const legacyDir =
    legacyUserDataDirOverride ?? path.join(path.dirname(targetUserDataDir), LEGACY_APP_DIR_NAME);

  const result: DataMigrationResult = {
    migratedDb: false,
    copiedMediaFiles: 0,
    sourceDir: null
  };

  if (!existsSync(legacyDir) && !existsSync(path.join(targetUserDataDir, LEGACY_DB_FILENAME))) {
    return result;
  }

  mkdirSync(targetUserDataDir, { recursive: true });

  const targetDbPath = path.join(targetUserDataDir, targetDbFileName);
  if (!existsSync(targetDbPath)) {
    const candidateDbPaths = [
      path.join(legacyDir, LEGACY_DB_FILENAME),
      path.join(targetUserDataDir, LEGACY_DB_FILENAME)
    ];
    const sourceDbPath = candidateDbPaths.find((p) => existsSync(p));
    if (sourceDbPath) {
      const tmpDbPath = `${targetDbPath}.migrating-${Date.now()}.tmp`;
      copyFileSync(sourceDbPath, tmpDbPath);
      renameSync(tmpDbPath, targetDbPath);
      result.migratedDb = true;
      result.sourceDir = path.dirname(sourceDbPath);
    }
  }

  const legacyMediaDir = path.join(legacyDir, MEDIA_DIR_NAME);
  if (existsSync(legacyMediaDir)) {
    const targetMediaDir = path.join(targetUserDataDir, MEDIA_DIR_NAME);
    mkdirSync(targetMediaDir, { recursive: true });
    for (const entry of readdirSync(legacyMediaDir, { withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const srcFile = path.join(legacyMediaDir, entry.name);
      const dstFile = path.join(targetMediaDir, entry.name);
      if (!existsSync(dstFile)) {
        copyFileSync(srcFile, dstFile);
        result.copiedMediaFiles += 1;
      }
    }
    if (result.copiedMediaFiles > 0 && !result.sourceDir) {
      result.sourceDir = legacyDir;
    }
  }

  return result;
}
