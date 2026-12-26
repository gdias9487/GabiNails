import { describe, expect, it } from "vitest";
import { findServiceByName, isQuotedServiceName, serviceNameKey } from "@/lib/service-price";

describe("serviceNameKey", () => {
  it("ignora acento e a palavra de", () => {
    expect(serviceNameKey("Manutenção de gel")).toBe(serviceNameKey("Manutenção gel"));
    expect(serviceNameKey("Nail art à mão livre")).toBe("nail art a mao livre");
  });

  it("não confunde esmaltação comum com esmaltação em gel", () => {
    expect(serviceNameKey("Esmaltação comum")).not.toBe(serviceNameKey("Esmaltação em gel"));
  });
});

describe("isQuotedServiceName", () => {
  const services = [
    { name: "Aplicação em gel", priceOnRequest: true },
    { name: "Banho de gel", priceOnRequest: false },
  ];

  it("acha o serviço a combinar pelo nome do site", () => {
    expect(isQuotedServiceName(services, "Aplicação em gel")).toBe(true);
    expect(isQuotedServiceName(services, "Banho de gel")).toBe(false);
    expect(findServiceByName(services, "Aplicação em gel")?.name).toBe("Aplicação em gel");
  });

  it("liga a manutenção do site ao nome cadastrado", () => {
    const list = [{ name: "Manutenção do alongamento em gel" }, { name: "Manutenção de banho de gel" }];
    expect(findServiceByName(list, "Manutenção gel")?.name).toBe("Manutenção do alongamento em gel");
    expect(findServiceByName(list, "Manutenção banho")?.name).toBe("Manutenção de banho de gel");
  });

  it("liga as nail arts do site ao serviço cadastrado", () => {
    const list = [{ name: "Nail art à mão livre", priceOnRequest: true }];
    expect(findServiceByName(list, "Nail art")?.name).toBe("Nail art à mão livre");
    expect(findServiceByName(list, "Nail art complexa")?.name).toBe("Nail art à mão livre");
    expect(isQuotedServiceName(list, "Nail art complexa")).toBe(true);
  });
});
