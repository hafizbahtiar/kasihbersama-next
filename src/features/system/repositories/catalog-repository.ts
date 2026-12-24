import type {
  BrandChoice,
  BrandType,
  CatalogLevel,
  CatalogNames,
  CatalogPick,
  CatalogRow,
} from "../types/system.ts"

/** Checks no rights: the service does that first. There is no way to delete. */
export interface CatalogRepository {
  /** Every brand, or what is inside one brand or model. */
  list(level: CatalogLevel, parentId?: string): Promise<CatalogRow[]>
  find(
    level: CatalogLevel,
    id: string
  ): Promise<
    | { id: string; name: string; parentId: string; isActive: boolean }
    | undefined
  >
  /** False when that name is there already. `parent` is a brand's type. */
  add(level: CatalogLevel, parent: string, name: string): Promise<boolean>
  /** False when another row beside it has that name. */
  rename(level: CatalogLevel, id: string, name: string): Promise<boolean>
  setActive(level: CatalogLevel, id: string, isActive: boolean): Promise<void>
  /** Only what is switched on. */
  listChoices(): Promise<BrandChoice[]>
  /** Finds rows switched off only when in `kept`, so an old vehicle keeps its link. */
  resolve(
    type: BrandType,
    names: CatalogNames,
    kept?: string[]
  ): Promise<CatalogPick>
}
