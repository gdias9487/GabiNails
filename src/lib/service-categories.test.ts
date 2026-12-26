import { describe, expect, it } from "vitest";
import { groupCatalogByCategory } from "@/lib/service-categories";

const catalog = [
  { id: "aplicacao", title: "Aplicação em gel", fallbackGroup: "Gel", fallbackSort: 0 },
  { id: "banho", title: "Banho de gel", fallbackGroup: "Gel", fallbackSort: 0 },
  { id: "manutencao-gel", title: "Manutenção gel", fallbackGroup: "Manutenção", fallbackSort: 1 },
  { id: "art", title: "Nail art à mão livre", fallbackGroup: "Nail art", fallbackSort: 2 },
];

describe("groupCatalogByCategory", () => {
  it("mantém Gel, Manutenção e Nail art quando ainda não há categoria", () => {
    const groups = groupCatalogByCategory(catalog, [], []);
    expect(groups.map((group) => group.name)).toEqual(["Gel", "Manutenção", "Nail art"]);
    expect(groups[0]?.items.map((item) => item.id)).toEqual(["aplicacao", "banho"]);
  });

  it("usa o nome e a ordem da categoria cadastrada", () => {
    const groups = groupCatalogByCategory(
      catalog,
      [
        { id: "cat_art", name: "Arte", sortOrder: 0 },
        { id: "cat_gel", name: "Alongamento", sortOrder: 1 },
        { id: "cat_manutencao", name: "Manutenção", sortOrder: 2 },
      ],
      [
        { name: "Aplicação em gel", categoryId: "cat_gel" },
        { name: "Banho de gel", categoryId: "cat_gel" },
        { name: "Manutenção do alongamento em gel", categoryId: "cat_manutencao" },
        { name: "Nail art à mão livre", categoryId: "cat_art" },
      ],
    );
    expect(groups.map((group) => group.name)).toEqual(["Arte", "Alongamento", "Manutenção"]);
    expect(groups[1]?.items.map((item) => item.id)).toEqual(["aplicacao", "banho"]);
  });
});
