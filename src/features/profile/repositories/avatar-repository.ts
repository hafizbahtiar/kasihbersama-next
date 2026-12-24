export interface AvatarRepository {
  /** False when it was no longer `from`, so someone else's file is not lost. */
  replace(
    userId: string,
    from: string | null,
    to: string | null
  ): Promise<boolean>
  /** Their own, or that of someone in a circle with them. */
  canSee(viewerId: string, avatarId: string): Promise<boolean>
}
