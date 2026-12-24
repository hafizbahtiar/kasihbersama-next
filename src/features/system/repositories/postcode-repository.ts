import type { Place, PostcodeInput, PostcodeRow } from "../types/system.ts"

/** Checks no rights: the service does that first. There is no way to delete. */
export interface PostcodeRepository {
  list(): Promise<PostcodeRow[]>
  /** Only what is switched on. Two towns may share a postcode. */
  findPlaces(postcode: string): Promise<Place[]>
  /** False when it is there already. */
  add(place: PostcodeInput): Promise<boolean>
  update(
    id: string,
    place: PostcodeInput
  ): Promise<"saved" | "taken" | "missing">
  /** False when there is no such row. */
  setActive(id: string, isActive: boolean): Promise<boolean>
}
