import { findServiceByName } from "@/lib/service-price";

export type CatalogSectionItem = {
  title: string;
  fallbackGroup: string;
  fallbackSort: number;
};

export type CatalogCategory = {
  id: string;
  name: string;
  sortOrder: number;
};

export function groupCatalogByCategory<T extends CatalogSectionItem>(
  items: readonly T[],
  categories: readonly CatalogCategory[],
  services: readonly { name: string; categoryId?: string | null }[],
) {
  const buckets = new Map<string, { id: string; name: string; sort: number; items: T[] }>();
  for (const item of items) {
    const match = findServiceByName(services, item.title);
    const category = match?.categoryId ? categories.find((entry) => entry.id === match.categoryId) : undefined;
    const key = category ? category.id : `fallback:${item.fallbackGroup}`;
    const bucket = buckets.get(key) ?? {
      id: key,
      name: category?.name ?? item.fallbackGroup,
      sort: category?.sortOrder ?? item.fallbackSort,
      items: [],
    };
    bucket.items.push(item);
    buckets.set(key, bucket);
  }
  return [...buckets.values()].sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, "pt"));
}
