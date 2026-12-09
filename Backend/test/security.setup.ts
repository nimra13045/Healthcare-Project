import { beforeEach, vi } from 'vitest';
import { Socket } from 'node:net';
import tls from 'node:tls';
import { DataSource } from 'typeorm';

// Fail closed if an isolated test accidentally attempts real I/O.
beforeEach(() => {
  const blocked = (): never => { throw new Error('External I/O is forbidden in security tests.'); };
  vi.spyOn(Socket.prototype, 'connect').mockImplementation(blocked);
  vi.spyOn(tls, 'connect').mockImplementation(blocked);
  vi.spyOn(globalThis, 'fetch').mockImplementation(blocked);
  vi.spyOn(DataSource.prototype, 'initialize').mockImplementation(blocked);
});
