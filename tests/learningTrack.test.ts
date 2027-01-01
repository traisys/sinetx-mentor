import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { AppDatabase } from '../src/main/database';
import {
  LEARNING_TRACK_LEVELS,
  LEARNING_TRACK_TOPICS
} from '../src/shared/learningTrackData';
import { findNetworkNodeById } from '../src/shared/networkExplorerData';
import { findArchNodeById } from '../src/shared/windowsArchitectureData';

describe('Interactive Learning Track curriculum & Mentorium deep-links (Stage H1)', () => {
  it('covers 5 difficulty levels and 17 ordered unified Windows + Networking topics with full EN/RU parity', () => {
    expect(LEARNING_TRACK_LEVELS.map((l) => l.level)).toEqual([1, 2, 3, 4, 5]);
    expect(LEARNING_TRACK_TOPICS.length).toBe(17);

    const ids = new Set<string>();
    LEARNING_TRACK_TOPICS.forEach((topic, idx) => {
      expect(ids.has(topic.id)).toBe(false);
      ids.add(topic.id);
      expect(topic.order).toBe(idx + 1);
      expect(topic.title.en.trim().length).toBeGreaterThan(3);
      expect(topic.title.ru.trim().length).toBeGreaterThan(3);
      expect(topic.summary.en.trim().length).toBeGreaterThan(15);
      expect(topic.summary.ru.trim().length).toBeGreaterThan(15);
      expect(topic.clickableTerms.length).toBeGreaterThanOrEqual(3);
      expect(topic.windowsNodeIds.length + topic.networkNodeIds.length).toBeGreaterThan(0);

      for (const term of topic.clickableTerms) {
        expect(term.label.trim().length).toBeGreaterThan(2);
        expect(term.prompt.en.trim().length).toBeGreaterThan(15);
        expect(term.prompt.ru.trim().length).toBeGreaterThan(15);
      }

      if (topic.practiceCommand) {
        expect(topic.practiceCommand.command.toLowerCase()).not.toContain('wmic');
      }
    });
  });

  it('references only valid Windows Explorer and Network Explorer node IDs', () => {
    for (const topic of LEARNING_TRACK_TOPICS) {
      for (const winId of topic.windowsNodeIds) {
        expect(findArchNodeById(winId)).toBeDefined();
      }
      for (const netId of topic.networkNodeIds) {
        expect(findNetworkNodeById(netId)).toBeDefined();
      }
    }
  });

  it('persists personal topic notes and voluntary explored flags in SQLite (Stage H2)', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mentorium-lt-db-'));
    const dbPath = path.join(tmpDir, 'test.sqlite');
    const db = await AppDatabase.open(dbPath);
    try {
      const saved = db.saveLearningTrackState({
        topicId: 'lt-3-firewall-wfp',
        noteText: 'Checked MpsSvc & BFE on BavaNET workstation — Private profile active.',
        explored: true
      });
      expect(saved.explored).toBe(true);
      expect(saved.noteText).toContain('MpsSvc');

      // Update only noteText without wiping explored flag
      const updated = db.saveLearningTrackState({
        topicId: 'lt-3-firewall-wfp',
        noteText: 'Updated note: WFP Event ID 5157.'
      });
      expect(updated.explored).toBe(true);
      expect(updated.noteText).toContain('5157');

      const all = db.listLearningTrackStates();
      expect(all.some((r) => r.topicId === 'lt-3-firewall-wfp' && r.explored)).toBe(true);
    } finally {
      db.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
