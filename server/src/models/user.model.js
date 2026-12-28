/**
 * Serialize a MongoDB or in-memory user document for API responses.
 * Never exposes password hashes or internal secrets.
 *
 * @param {Record<string, any>} doc
 */
export function serializeUser(doc) {
  const createdAt =
    doc.created_at instanceof Date
      ? doc.created_at.toISOString()
      : doc.created_at ?? new Date().toISOString();
  const updatedAt =
    doc.updated_at instanceof Date
      ? doc.updated_at.toISOString()
      : doc.updated_at ?? createdAt;

  return {
    id: String(doc._id),
    clerkUserId: doc.clerkUserId ?? null,
    name: doc.name ?? '',
    email: doc.email ?? '',
    imageUrl: doc.imageUrl ?? null,
    created_at: createdAt,
    updated_at: updatedAt,
  };
}
