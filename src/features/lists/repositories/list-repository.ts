import type {
  FamilyList,
  ItemInput,
  ListInput,
  NewItem,
} from "../types/list.ts"

/**
 * The lists of one circle, or of one person. A change answers false when what
 * it is about is gone, the limit is reached, or the person may no longer.
 */
export interface ListRepository {
  list(): Promise<FamilyList[]>
  create(id: string, input: ListInput, limit: number): Promise<boolean>
  rename(list: FamilyList, title: string): Promise<boolean>
  remove(list: FamilyList): Promise<boolean>

  /** All of them, or none. False too when they were all there already. */
  addItems(listId: string, items: NewItem[], limit: number): Promise<boolean>
  editItem(itemId: string, item: ItemInput): Promise<boolean>
  /** True as well when it already was: two people may tick the same one. */
  setItemDone(itemId: string, isDone: boolean): Promise<boolean>
  removeItem(itemId: string): Promise<boolean>
  removeDoneItems(listId: string): Promise<void>
  /** To use the list again. */
  resetItems(listId: string): Promise<void>
}
