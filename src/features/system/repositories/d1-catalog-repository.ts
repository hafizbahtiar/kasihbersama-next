import { and, asc, eq, inArray, or, sql } from "drizzle-orm"
import type { AnySQLiteColumn } from "drizzle-orm/sqlite-core"

import type { Database } from "../../../infrastructure/database/client.ts"
import {
  vehicleBrands,
  vehicleModels,
  vehicleVariants,
} from "../../../infrastructure/database/schema/index.ts"
import type {
  BrandChoice,
  BrandType,
  CatalogLevel,
  CatalogNames,
  CatalogPick,
  CatalogRow,
} from "../types/system.ts"
import type { CatalogRepository } from "./catalog-repository.ts"

const TABLES = {
  brand: { table: vehicleBrands, parent: vehicleBrands.type },
  model: { table: vehicleModels, parent: vehicleModels.brandId },
  variant: { table: vehicleVariants, parent: vehicleVariants.modelId },
}

const CHILDREN = {
  brand: sql<number>`(select count(*) from vehicle_models c where c.brand_id = "vehicle_brands"."id")`,
  model: sql<number>`(select count(*) from vehicle_variants c where c.model_id = "vehicle_models"."id")`,
  variant: sql<null>`null`,
}

const isNamed = (column: AnySQLiteColumn, name: string) =>
  sql`lower(${column}) = lower(${name})`

export class D1CatalogRepository implements CatalogRepository {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  async list(level: CatalogLevel, parentId?: string): Promise<CatalogRow[]> {
    const { table, parent } = TABLES[level]
    return this.db
      .select({
        id: table.id,
        name: table.name,
        isActive: table.isActive,
        type:
          level === "brand" ? vehicleBrands.type : sql<BrandType | null>`null`,
        children: CHILDREN[level],
      })
      .from(table)
      .where(parentId === undefined ? undefined : eq(parent, parentId))
      .orderBy(sql`lower(${table.name})`)
  }

  async find(level: CatalogLevel, id: string) {
    const { table, parent } = TABLES[level]
    return this.db
      .select({
        id: table.id,
        name: table.name,
        parentId: sql<string>`${parent}`,
        isActive: table.isActive,
      })
      .from(table)
      .where(eq(table.id, id))
      .get()
  }

  async add(level: CatalogLevel, parent: string, name: string) {
    const added =
      level === "brand"
        ? await this.db
            .insert(vehicleBrands)
            .values({ type: parent as BrandType, name })
            .onConflictDoNothing()
            .returning({ id: vehicleBrands.id })
        : level === "model"
          ? await this.db
              .insert(vehicleModels)
              .values({ brandId: parent, name })
              .onConflictDoNothing()
              .returning({ id: vehicleModels.id })
          : await this.db
              .insert(vehicleVariants)
              .values({ modelId: parent, name })
              .onConflictDoNothing()
              .returning({ id: vehicleVariants.id })
    return added.length > 0
  }

  async rename(level: CatalogLevel, id: string, name: string) {
    const { table, parent } = TABLES[level]
    const taken = await this.db
      .select({ id: table.id })
      .from(table)
      .where(
        and(
          isNamed(table.name, name),
          sql`${table.id} <> ${id}`,
          sql`${parent} = (select ${parent} from ${table} where ${table.id} = ${id})`
        )
      )
      .get()
    if (taken) {
      return false
    }
    await this.db.update(table).set({ name }).where(eq(table.id, id))
    return true
  }

  async setActive(level: CatalogLevel, id: string, isActive: boolean) {
    const { table } = TABLES[level]
    await this.db.update(table).set({ isActive }).where(eq(table.id, id))
  }

  async listChoices() {
    const [brands, models, variants] = await this.db.batch([
      this.db
        .select()
        .from(vehicleBrands)
        .where(eq(vehicleBrands.isActive, true))
        .orderBy(sql`lower(${vehicleBrands.name})`),
      this.db
        .select()
        .from(vehicleModels)
        .where(eq(vehicleModels.isActive, true))
        .orderBy(sql`lower(${vehicleModels.name})`),
      this.db
        .select()
        .from(vehicleVariants)
        .where(eq(vehicleVariants.isActive, true))
        .orderBy(asc(vehicleVariants.name)),
    ])
    const variantsOf = Map.groupBy(variants, ({ modelId }) => modelId)
    const modelsOf = Map.groupBy(models, ({ brandId }) => brandId)
    return brands.map(({ id, type, name }): BrandChoice => ({
      type,
      name,
      models: (modelsOf.get(id) ?? []).map((model) => ({
        name: model.name,
        variants: (variantsOf.get(model.id) ?? []).map(
          (variant) => variant.name
        ),
      })),
    }))
  }

  async resolve(
    type: BrandType,
    names: CatalogNames,
    kept: string[] = []
  ): Promise<CatalogPick> {
    const brandId = await this.findByName("brand", type, names.brand, kept)
    const modelId = await this.findByName("model", brandId, names.model, kept)
    const variantId = await this.findByName(
      "variant",
      modelId,
      names.variant,
      kept
    )
    return {
      brandId,
      modelId,
      variantId,
      brand: brandId ? null : names.brand,
      model: modelId ? null : names.model,
      variant: variantId ? null : names.variant,
    }
  }

  private async findByName(
    level: CatalogLevel,
    parentId: string | null,
    name: string | null,
    kept: string[]
  ) {
    if (!parentId || !name) {
      return null
    }
    const { table, parent } = TABLES[level]
    const row = await this.db
      .select({ id: table.id })
      .from(table)
      .where(
        and(
          eq(parent, parentId),
          isNamed(table.name, name),
          or(eq(table.isActive, true), inArray(table.id, kept))
        )
      )
      .get()
    return row?.id ?? null
  }
}
