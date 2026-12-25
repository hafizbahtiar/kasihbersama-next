export interface PhotoRepository {
  /** Those of `photoIds` that a payment still has. */
  used(photoIds: string[]): Promise<string[]>
  /** Whether this person's own payment, or one in their circle, has it. */
  canSee(viewerId: string, photoId: string): Promise<boolean>
}
