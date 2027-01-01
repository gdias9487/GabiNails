import { findServiceByName, isQuotedServiceName } from "@/lib/service-price";

export const PUBLIC_CATALOG = [
  { id: "aplicacao", title: "Aplicação em gel", detail: "Extensor tips, no tamanho que você quiser.", price: 170, fallbackGroup: "Gel", fallbackSort: 0 },
  { id: "banho", title: "Banho de gel", detail: "Brilho e resistência, no seu tamanho.", price: 125, fallbackGroup: "Gel", fallbackSort: 0 },
  { id: "esmaltacao", title: "Esmaltação em gel", detail: "Cor em gel, com acabamento duradouro.", price: 80, fallbackGroup: "Gel", fallbackSort: 0 },
  { id: "manutencao-gel", title: "Manutenção gel", detail: "O alongamento em dia.", price: 115, fallbackGroup: "Manutenção", fallbackSort: 1 },
  { id: "manutencao-banho", title: "Manutenção banho", detail: "O banho de gel renovado.", price: 105, fallbackGroup: "Manutenção", fallbackSort: 1 },
  { id: "art", title: "Nail art", detail: "Desenho à mão livre, do traço fino ao detalhe.", price: 0, quote: true, mark: "art", fallbackGroup: "Nail art", fallbackSort: 2 },
  { id: "art-complex", title: "Nail art complexa", detail: "Mais camadas, volume e desenho elaborado.", price: 0, quote: true, mark: "complex", fallbackGroup: "Nail art", fallbackSort: 2 },
] as const;

export type PublicCatalogItem = (typeof PUBLIC_CATALOG)[number];

export function publicCatalogAmount(
  item: PublicCatalogItem,
  services: readonly { name: string; price?: number; priceOnRequest?: boolean }[],
) {
  if ("quote" in item && item.quote) return { quote: true, amount: 0 };
  if (isQuotedServiceName(services, item.title)) return { quote: true, amount: 0 };
  if (item.id === "art") {
    const saved = findServiceByName(services, item.title);
    if (saved && Number(saved.price) > 0) return { quote: false, amount: Number(saved.price) };
  }
  return { quote: false, amount: item.price };
}

export function publicCatalogPriceLabel(
  item: PublicCatalogItem,
  services: readonly { name: string; price?: number; priceOnRequest?: boolean }[],
) {
  const amount = publicCatalogAmount(item, services);
  return amount.quote ? "A combinar" : `R$ ${amount.amount}`;
}
