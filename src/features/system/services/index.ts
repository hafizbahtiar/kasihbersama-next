import "server-only"

import { getDatabase } from "@/infrastructure/database"

import { D1CatalogRepository } from "../repositories/d1-catalog-repository"
import { D1PostcodeRepository } from "../repositories/d1-postcode-repository"
import { CatalogService } from "./catalog-service"
import { PostcodeService } from "./postcode-service"

/** The only file in this feature that names concrete classes. */
export const getCatalogService = () =>
  new CatalogService(new D1CatalogRepository(getDatabase()))

export const getPostcodeService = () =>
  new PostcodeService(new D1PostcodeRepository(getDatabase()))
