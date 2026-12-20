import type { PhotoItem } from "~/types";
import type { TagCount } from "~/types/photo";

export type { TagCount };

export type PhotoOrder = "asc" | "desc";

export interface TagFilter {
  names: string[];
  /** `any` matches photos with at least one tag; `all` requires every tag. */
  mode: "any" | "all";
}

export interface PhotoQuery {
  fromDate?: string;
  toDate?: string;
  tags: TagFilter;
  search?: string;
  order: PhotoOrder;
  limit: number;
  cursor?: string;
  through: string | null;
}

export interface PhotoPage {
  photos: PhotoItem[];
  nextCursor: string | null;
}
