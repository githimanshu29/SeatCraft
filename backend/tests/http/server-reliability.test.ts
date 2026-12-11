import net from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as dbClient from '../../src/db/client.js';
import { startServer } from '../../src/server.js';
import { createTestEnv } from '../helpers/test-env.js';

describe('Server startup cleanup reliability (Section 9)', () => {
  let blocker: net.Server | null = null;

  afterEach(async () => {
    vi.restoreAllMocks();
    if (blocker) {
      await new Promise<void>((resolve) => blocker?.close(() => resolve()));
      blocker = null;
    }
  });

  it('closes its internally created pg pool when app.listen fails on EADDRINUSE', async () => {
    blocker = net.createServer();
    await new Promise<void>((resolve) => blocker!.listen({ port: 0, exclusive: true }, resolve));
    const addr = blocker.address();
    const busyPort = typeof addr === 'object' && addr !== null ? addr.port : 0;
    expect(busyPort).toBeGreaterThan(0);

    const closeSpy = vi.spyOn(dbClient, 'closeDbPool');
    const env = createTestEnv('postgresql://seatcraft:seatcraft@127.0.0.1:5432/unused', {
      PORT: busyPort,
    });

    await expect(startServer({ env })).rejects.toThrow();
    expect(closeSpy).toHaveBeenCalledTimes(1);
  });
});
