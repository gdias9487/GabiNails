const NAME_ALIASES: Record<string, string[]> = {
  "manutencao gel": ["manutencao do alongamento em gel"],
  "manutencao banho": ["manutencao banho gel"],
  "nail art": ["nail art a mao livre"],
  "nail art complexa": ["nail art a mao livre"],
};

export function serviceNameKey(name: string) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\bde\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function sameServiceName(left: string, right: string) {
  if (left === right) return true;
  return (NAME_ALIASES[left] ?? []).includes(right) || (NAME_ALIASES[right] ?? []).includes(left);
}

export function findServiceByName<T extends { name: string }>(list: readonly T[], name: string) {
  const key = serviceNameKey(name);
  if (!key) return undefined;
  return list.find((item) => sameServiceName(serviceNameKey(item.name), key));
}

export function isQuotedServiceName(list: readonly { name: string; priceOnRequest?: boolean }[], name: string) {
  return Boolean(findServiceByName(list, name)?.priceOnRequest);
}
