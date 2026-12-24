import type {
  Profile,
  ShareableField,
  SharedProfile,
} from "../types/profile.ts"

export interface ProfileRepository {
  find(userId: string): Promise<Omit<Profile, "displayName">>
  save(userId: string, profile: Profile): Promise<void>
  /** What `userId` shows each circle. A circle left out sees nothing. */
  listShares(
    userId: string
  ): Promise<({ circleId: string } & Record<ShareableField, boolean>)[]>
  /** Fails when they are not a member. */
  share(
    userId: string,
    circleId: string,
    field: ShareableField,
    isShared: boolean
  ): Promise<void>
  /** Only what its members chose to show this circle. */
  listShared(circleId: string): Promise<(SharedProfile & { userId: string })[]>
}
