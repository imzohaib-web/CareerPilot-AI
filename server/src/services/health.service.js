import { aiServiceClient as defaultAiClient } from '../clients/aiServiceClient.js';
import { dbManager as defaultDbManager } from '../config/database.js';

/**
 * Create health service with injectable database manager and AI client.
 */
export function createHealthService(
  dbManager = defaultDbManager,
  aiClient = defaultAiClient
) {
  return {
    getPingStatus() {
      aiClient.wakeUpPing?.();
      return { ok: true };
    },

    async getHealthStatus() {
      await dbManager.connectDb();
      if (dbManager.isConnected()) {
        await dbManager.pingDb();
      }
      const dbStatus = dbManager.getConnectionStatus();
      const aiHealth = await aiClient.checkHealth();
      return {
        ...dbStatus,
        ai_service: aiHealth.reachable ? 'reachable' : 'unreachable',
      };
    },
  };
}

export const healthService = createHealthService();
