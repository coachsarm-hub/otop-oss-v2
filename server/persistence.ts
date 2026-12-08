import fs from 'fs';
import path from 'path';
import type {
  AuditLogEntry,
  Enterprise,
  KnowledgeDocument,
  ServiceRequest,
  UserAccount,
} from '../src/types/otop.ts';

export interface PersistedStoreSnapshot {
  version: 1;
  savedAt: string;
  users: UserAccount[];
  enterprises: Enterprise[];
  requests: ServiceRequest[];
  knowledge: KnowledgeDocument[];
  auditLogs: AuditLogEntry[];
}

const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
const STORE_FILE = path.join(DATA_DIR, 'store.json');

let persistTimer: NodeJS.Timeout | null = null;
let snapshotProvider: (() => PersistedStoreSnapshot) | null = null;

export function registerSnapshotProvider(provider: () => PersistedStoreSnapshot): void {
  snapshotProvider = provider;
}

export function loadPersistedStore(targets: {
  usersStore: UserAccount[];
  enterprisesStore: Enterprise[];
  requestsStore: ServiceRequest[];
  knowledgeStore: KnowledgeDocument[];
  auditLogsStore: AuditLogEntry[];
}): boolean {
  try {
    if (!fs.existsSync(STORE_FILE)) {
      return false;
    }
    const raw = fs.readFileSync(STORE_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<PersistedStoreSnapshot>;

    if (Array.isArray(parsed.users) && parsed.users.length > 0) {
      targets.usersStore.splice(0, targets.usersStore.length, ...parsed.users);
    }
    if (Array.isArray(parsed.enterprises) && parsed.enterprises.length > 0) {
      targets.enterprisesStore.splice(0, targets.enterprisesStore.length, ...parsed.enterprises);
    }
    if (Array.isArray(parsed.requests)) {
      targets.requestsStore.splice(0, targets.requestsStore.length, ...parsed.requests);
    }
    if (Array.isArray(parsed.knowledge) && parsed.knowledge.length > 0) {
      targets.knowledgeStore.splice(0, targets.knowledgeStore.length, ...parsed.knowledge);
    }
    if (Array.isArray(parsed.auditLogs)) {
      targets.auditLogsStore.splice(0, targets.auditLogsStore.length, ...parsed.auditLogs);
    }
    return true;
  } catch (err) {
    console.warn('[persistence] Failed to load persisted store, using seed data:', err);
    return false;
  }
}

export function flushPersistedStoreSync(): void {
  if (!snapshotProvider) return;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${STORE_FILE}.tmp`;
    const payload = JSON.stringify(snapshotProvider(), null, 2);
    fs.writeFileSync(tmpFile, payload, 'utf-8');
    fs.renameSync(tmpFile, STORE_FILE);
  } catch (err) {
    console.error('[persistence] Failed to write store snapshot:', err);
  }
}

export function schedulePersistStore(): void {
  if (persistTimer) {
    clearTimeout(persistTimer);
  }
  persistTimer = setTimeout(() => {
    persistTimer = null;
    flushPersistedStoreSync();
  }, 250);
}
