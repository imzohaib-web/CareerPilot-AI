import { profileService as defaultProfileService } from '../services/profile.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { NotFoundError } from '../utils/errors.js';

export function createProfileController(profileService = defaultProfileService) {
  return {
    getProfile: asyncHandler(async (req, res) => {
      const profile = await profileService.getProfile(req.authUser.id);
      if (!profile) {
        throw new NotFoundError('Career profile not found');
      }
      res.status(200).json(profile);
    }),

    createProfile: asyncHandler(async (req, res) => {
      const profile = await profileService.createProfile(req.authUser.id, req.body);
      res.status(201).json(profile);
    }),

    updateProfile: asyncHandler(async (req, res) => {
      const profile = await profileService.upsertProfile(req.authUser.id, req.body);
      res.status(200).json(profile);
    }),
  };
}
