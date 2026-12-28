/**
 * Return the authenticated, MongoDB-synchronized user profile.
 */
export function getMe(req, res) {
  res.status(200).json(req.authUser);
}
