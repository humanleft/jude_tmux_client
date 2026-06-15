import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createServer } from '../../src/transport/http.js';

describe('HTTP Endpoints', () => {
  const server = createServer();
  let port: number;

  beforeAll(async () => {
    await new Promise<void>((resolve) => {
      server.listen(0, () => {
        const address = server.address();
        if (address && typeof address === 'object') {
          port = address.port;
        }
        resolve();
      });
    });
  });

  afterAll(() => {
    server.close();
  });

  it('GET /health should return 200', async () => {
    const res = await fetch(`http://localhost:${port}/health`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe('ok');
    expect(data.timestamp).toBeDefined();
  });

  it('GET /version should return 200', async () => {
    const res = await fetch(`http://localhost:${port}/version`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.version).toBeDefined();
  });

  it('GET /memory should return memory usage', async () => {
    const res = await fetch(`http://localhost:${port}/memory`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.rss).toBeDefined();
    expect(data.heapTotal).toBeDefined();
    expect(data.heapUsed).toBeDefined();
    expect(data.unit).toBe('MB');
  });

  it('GET /unknown should return 404', async () => {
    const res = await fetch(`http://localhost:${port}/unknown`);
    expect(res.status).toBe(404);
  });
});
