import { healthService } from '../services/health.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function ping(_req, res) {
  res.status(200).json(healthService.getPingStatus());
}

export const getHealth = asyncHandler(async (_req, res) => {
  const status = await healthService.getHealthStatus();
  res.status(200).json(status);
});
