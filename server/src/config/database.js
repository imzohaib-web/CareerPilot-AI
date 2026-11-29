import { MongoClient } from 'mongodb';
import { env } from './env.js';
import { ServiceUnavailableError } from '../utils/errors.js';

const RETRY_INTERVAL_MS = 10_000;
const SERVER_SELECTION_TIMEOUT_MS = 5_000;

/**
 * Classify MongoDB errors into credential-free categories safe for logs and health responses.
 *
 * @param {unknown} err
 * @returns {string}
 */
function classifyError(err) {
  const name = err?.name || 'Error';
  const code = err?.code;

  if (name === 'MongoServerSelectionError') {
    return 'server_selection_timeout';
  }
  if (name === 'MongoServerError') {
    if (code === 18 || code === 33) return `authentication_failed (code=${code})`;
    if (code === 13) return `permission_denied (code=${code})`;
    return `server_error (code=${code ?? 'unknown'})`;
  }
  if (name === 'MongoParseError' || name === 'MongoInvalidArgumentError') {
    return 'invalid_uri_or_configuration';
  }
  return name;
}

/**
 * Create a reusable MongoDB connection manager.
 *
 * @param {object} [options]
 * @param {string} [options.uri]
 * @param {string} [options.dbName]
 * @param {(uri: string, opts: object) => MongoClient} [options.clientFactory]
 */
export function createDatabaseManager(options = {}) {
  const uri = options.uri ?? env.mongodbUri;
  const dbName = options.dbName ?? env.mongodbName;
  const clientFactory =
    options.clientFactory ?? ((connUri, opts) => new MongoClient(connUri, opts));

  let client = null;
  let connectPromise = null;
  let lastAttemptAt = 0;
  let lastErrorCategory = null;

  function isConnected() {
    return client !== null;
  }

  function getDb() {
    if (!client) {
      throw new ServiceUnavailableError('Database connection is not available');
    }
    return client.db(dbName);
  }

  async function connectDb() {
    if (client) {
      lastErrorCategory = null;
      return true;
    }

    if (!uri) {
      lastErrorCategory = 'uri_missing';
      return false;
    }

    const now = Date.now();
    if (lastAttemptAt && now - lastAttemptAt < RETRY_INTERVAL_MS) {
      return false;
    }

    if (connectPromise) {
      return connectPromise;
    }

    lastAttemptAt = now;
    connectPromise = (async () => {
      const candidate = clientFactory(uri, {
        serverSelectionTimeoutMS: SERVER_SELECTION_TIMEOUT_MS,
        maxPoolSize: 10,
      });

      try {
        await candidate.connect();
        const db = candidate.db(dbName);
        await db.command({ ping: 1 });
        // Idempotently ensure Clerk identity index on users collection
        try {
          await db.collection('users').createIndex(
            { clerkUserId: 1 },
            { unique: true, sparse: true }
          );
        } catch {
          // Best-effort index creation; must not block connection
        }
        client = candidate;
        lastErrorCategory = null;
        return true;
      } catch (err) {
        lastErrorCategory = classifyError(err);
        try {
          await candidate.close();
        } catch {
          // ignore close errors on failed connection
        }
        return false;
      } finally {
        lastAttemptAt = Date.now();
        connectPromise = null;
      }
    })();

    return connectPromise;
  }

  async function pingDb() {
    if (!client) {
      return false;
    }
    try {
      await client.db(dbName).command({ ping: 1 });
      lastErrorCategory = null;
      return true;
    } catch (err) {
      lastErrorCategory = classifyError(err);
      return false;
    }
  }

  function getConnectionStatus() {
    const connected = client !== null;
    return {
      status: 'ok',
      database: connected ? 'connected' : 'disconnected',
      storage_mode: connected ? 'mongodb' : 'memory',
      ...(lastErrorCategory && !connected ? { error_category: lastErrorCategory } : {}),
    };
  }

  async function closeDb() {
    if (client) {
      const active = client;
      client = null;
      await active.close();
    }
  }

  return {
    connectDb,
    getDb,
    isConnected,
    pingDb,
    getConnectionStatus,
    closeDb,
  };
}

export const dbManager = createDatabaseManager();
export const {
  connectDb,
  getDb,
  isConnected,
  pingDb,
  getConnectionStatus,
  closeDb,
} = dbManager;
