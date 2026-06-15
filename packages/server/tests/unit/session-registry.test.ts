import { describe, it, expect, beforeAll, beforeEach, afterEach, afterAll } from 'vitest';
import { SessionRegistry } from '../../src/service/session-registry.js';

describe('SessionRegistry', () => {
  let registry: SessionRegistry;
  const testId = Date.now(); // 使用时间戳确保唯一性

  beforeAll(() => {
    registry = SessionRegistry.getInstance();
  });

  afterAll(async () => {
    await registry.shutdown();
  });

  describe('create', () => {
    it('should create a new session', async () => {
      const session = await registry.create({
        name: `test-create-${testId}`,
        cols: 80,
        rows: 24,
      });

      expect(session).toBeDefined();
      expect(session.name).toBe(`test-create-${testId}`);
      expect(session.cols).toBe(80);
      expect(session.rows).toBe(24);
    });

    it('should reject duplicate session names', async () => {
      const name = `test-dup-${testId}`;
      await registry.create({
        name,
        cols: 80,
        rows: 24,
      });

      await expect(
        registry.create({
          name,
          cols: 80,
          rows: 24,
        })
      ).rejects.toThrow('already exists');
    });
  });

  describe('get', () => {
    it('should retrieve session by id', async () => {
      const created = await registry.create({
        name: `test-get-${testId}`,
        cols: 80,
        rows: 24,
      });

      const retrieved = registry.get(created.id);
      expect(retrieved).toBeDefined();
      expect(retrieved?.id).toBe(created.id);
    });

    it('should return undefined for non-existent id', () => {
      const retrieved = registry.get('non-existent-id');
      expect(retrieved).toBeUndefined();
    });
  });

  describe('getByName', () => {
    it('should retrieve session by name', async () => {
      const name = `test-name-${testId}`;
      await registry.create({
        name,
        cols: 80,
        rows: 24,
      });

      const retrieved = registry.getByName(name);
      expect(retrieved).toBeDefined();
      expect(retrieved?.name).toBe(name);
    });

    it('should return undefined for non-existent name', () => {
      const retrieved = registry.getByName('non-existent-name');
      expect(retrieved).toBeUndefined();
    });
  });

  describe('list', () => {
    it('should list all sessions', async () => {
      const name1 = `test-list1-${testId}`;
      const name2 = `test-list2-${testId}`;

      await registry.create({ name: name1, cols: 80, rows: 24 });
      await registry.create({ name: name2, cols: 100, rows: 30 });

      const sessions = registry.list();
      expect(sessions.length).toBeGreaterThanOrEqual(2);
      expect(sessions.map((s) => s.name)).toContain(name1);
      expect(sessions.map((s) => s.name)).toContain(name2);
    });

    it('should return empty array when no sessions', async () => {
      // 清空所有会话
      const sessions = registry.list();
      for (const session of sessions) {
        registry.remove(session.id);
      }

      const emptyList = registry.list();
      expect(emptyList).toEqual([]);
    });
  });

  describe('remove', () => {
    it('should remove session by id', async () => {
      const name = `test-remove-${testId}`;
      const session = await registry.create({
        name,
        cols: 80,
        rows: 24,
      });

      registry.remove(session.id);

      const retrieved = registry.get(session.id);
      expect(retrieved).toBeUndefined();
    });
  });
});
