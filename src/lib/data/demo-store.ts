import fs from "node:fs";
import path from "node:path";
import { createInitialDemoDatabase, type DemoDatabase } from "./demo-seed";

const DEMO_DATA_DIR = path.join(process.cwd(), ".demo-data");
const DEMO_DB_PATH = path.join(DEMO_DATA_DIR, "db.json");

// Global singleton cache in dev/server memory so concurrent calls share state cleanly
const globalForDemo = globalThis as unknown as {
  __amplifyDemoDb?: DemoDatabase;
};

function loadFromDiskOrSeed(): DemoDatabase {
  try {
    if (fs.existsSync(DEMO_DB_PATH)) {
      const raw = fs.readFileSync(DEMO_DB_PATH, "utf8");
      const parsed = JSON.parse(raw) as DemoDatabase;
      if (parsed && Array.isArray(parsed.campaigns) && parsed.campaigns.length >= 16) {
        return parsed;
      }
    }
  } catch {
    // Fall back to fresh seed on corrupted JSON
  }

  const seeded = createInitialDemoDatabase();
  persistToDisk(seeded);
  return seeded;
}

function persistToDisk(db: DemoDatabase): void {
  try {
    fs.mkdirSync(DEMO_DATA_DIR, { recursive: true });
    const tmpPath = `${DEMO_DB_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), "utf8");
    fs.renameSync(tmpPath, DEMO_DB_PATH);
  } catch {
    // In read-only edge/serverless environments, keep in-memory copy
  }
}

export function getDemoDb(): DemoDatabase {
  if (!globalForDemo.__amplifyDemoDb) {
    globalForDemo.__amplifyDemoDb = loadFromDiskOrSeed();
  }
  return globalForDemo.__amplifyDemoDb;
}

export function mutateDemoDb<T>(fn: (db: DemoDatabase) => T): T {
  const db = getDemoDb();
  const result = fn(db);
  persistToDisk(db);
  return result;
}

export function resetDemoDb(): DemoDatabase {
  const seeded = createInitialDemoDatabase();
  globalForDemo.__amplifyDemoDb = seeded;
  persistToDisk(seeded);
  return seeded;
}
