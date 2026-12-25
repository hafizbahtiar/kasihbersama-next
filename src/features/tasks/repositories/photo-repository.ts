/** Whose payment a picture belongs to. */
export type PhotoOwner = { circleId: string } | { userId: string }

export interface PhotoRepository {
  /** Those of `photoIds` that a payment still has. */
  used(photoIds: string[]): Promise<string[]>
  /** Undefined unless it is this person's own, or of a circle they are in. */
  ownerFor(viewerId: string, photoId: string): Promise<PhotoOwner | undefined>
}
