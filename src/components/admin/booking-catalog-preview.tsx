"use client";

import { NailArtComplexMark, NailArtMark } from "@/components/site/marks";
import { PUBLIC_CATALOG, publicCatalogPriceLabel } from "@/lib/public-catalog";
import { groupCatalogByCategory } from "@/lib/service-categories";
import type { Service, ServiceCategory } from "@/types";

export function BookingCatalogPreview({
  categories,
  services,
}: {
  categories: ServiceCategory[];
  services: Service[];
}) {
  const groups = groupCatalogByCategory(PUBLIC_CATALOG, categories, services);

  return (
    <div className="catalog-preview" aria-live="polite">
      <p className="catalog-preview-kicker">Agendamento público</p>
      <h2 className="catalog-preview-title">Adicione os serviços</h2>
      <div className="catalog-preview-list">
        {groups.map((group) => (
          <div key={group.id} className="catalog-preview-group">
            <p className="catalog-preview-group-name">{group.name}</p>
            {group.items.map((item) => (
              <div key={item.id} className="catalog-preview-item">
                <input className="catalog-preview-check" type="checkbox" disabled readOnly tabIndex={-1} aria-hidden />
                <span className="catalog-preview-copy">
                  <strong>
                    {"mark" in item && item.mark === "art" ? <NailArtMark /> : null}
                    {"mark" in item && item.mark === "complex" ? <NailArtComplexMark /> : null}
                    {item.title}
                  </strong>
                  <small>{item.detail}</small>
                </span>
                <span className="catalog-preview-price">{publicCatalogPriceLabel(item, services)}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
