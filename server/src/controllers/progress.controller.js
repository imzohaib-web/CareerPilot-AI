import { progressService as defaultProgressService } from '../services/progress.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createProgressController(progressService = defaultProgressService) {
  return {
    getDashboard: asyncHandler(async (req, res) => {
      const dashboard = await progressService.getDashboard(req.authUser.id);
      res.status(200).json(dashboard);
    }),
  };
}
