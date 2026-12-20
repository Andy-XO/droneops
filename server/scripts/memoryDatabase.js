import { mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

// MongoDB and its data stay beside the project rather than in the user's home or
// temp folder, which may be on a different, fuller drive.
const cachePath = (name) =>
  fileURLToPath(new URL(`../node_modules/.cache/${name}`, import.meta.url));

/**
 * Starts a temporary MongoDB with an empty data folder. It is a replica set
 * because a standalone MongoDB does not support transactions.
 */
export const startMemoryDatabase = async (name) => {
  const dbPath = cachePath(name);
  await rm(dbPath, { recursive: true, force: true });
  await mkdir(dbPath, { recursive: true });

  return MongoMemoryReplSet.create({
    replSet: { count: 1 },
    instanceOpts: [{ dbPath }],
    binary: { downloadDir: cachePath('mongodb-memory-server') },
  });
};
