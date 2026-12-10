import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import mongoose from 'mongoose';
import { afterAll, afterEach, beforeAll } from 'vitest';

let mongodProcess = null;
let tempDbDir = null;

const getFreePort = () =>
  new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });

const findMongodExecutable = () => {
  const candidates = [
    process.env.MONGOD_PATH,
    'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe',
    'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe',
    'mongod',
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (candidate === 'mongod' || fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return 'mongod';
};

const startLocalTestMongod = async () => {
  const port = await getFreePort();
  tempDbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'findit-test-db-'));
  const mongodBin = findMongodExecutable();

  mongodProcess = spawn(
    mongodBin,
    ['--port', String(port), '--dbpath', tempDbDir, '--bind_ip', '127.0.0.1'],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error('Timed out waiting for local test mongod to start'));
    }, 20000);

    const onData = (chunk) => {
      const text = chunk.toString();
      if (text.includes('Waiting for connections')) {
        clearTimeout(timeout);
        resolve();
      }
    };

    mongodProcess.stdout.on('data', onData);
    mongodProcess.stderr.on('data', onData);

    mongodProcess.once('error', (err) => {
      clearTimeout(timeout);
      reject(err);
    });

    mongodProcess.once('exit', (code) => {
      if (code !== null && code !== 0) {
        clearTimeout(timeout);
        reject(new Error(`Test mongod exited prematurely with code ${code}`));
      }
    });
  });

  return `mongodb://127.0.0.1:${port}/findit_test`;
};

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'findit_test_jwt_secret_key_2026';
  process.env.JWT_EXPIRES_IN = '1d';
  process.env.MONGO_DB_NAME = 'findit_test';

  const uri = process.env.MONGO_URI_TEST || (await startLocalTestMongod());
  await mongoose.connect(uri, { dbName: 'findit_test' });
});

afterEach(async () => {
  if (mongoose.connection.readyState === 1) {
    const collections = mongoose.connection.collections;
    for (const key of Object.keys(collections)) {
      await collections[key].deleteMany({});
    }
  }
});

afterAll(async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
  if (mongodProcess) {
    mongodProcess.kill('SIGTERM');
    mongodProcess = null;
  }
  if (tempDbDir && fs.existsSync(tempDbDir)) {
    fs.rmSync(tempDbDir, { recursive: true, force: true });
    tempDbDir = null;
  }
});
