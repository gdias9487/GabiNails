import type { ArtLevel } from "@/types";

/** Presets de arte — usados na UI para preço e bloqueio de tempo */
export const ART_PRESETS: Record<
  ArtLevel,
  {
    label: string;
    description: string;
    priceAdjustment: number;
    durationAdjustmentMinutes: number;
    optionId?: string;
  }
> = {
  none: {
    label: "Sem arte",
    description: "Somente o serviço escolhido, sem nail art.",
    priceAdjustment: 0,
    durationAdjustmentMinutes: 0,
  },
  simple: {
    label: "Arte simples",
    description: "Francesinha, detalhes delicados ou desenho básico.",
    priceAdjustment: 15,
    durationAdjustmentMinutes: 20,
    optionId: "opt_nail_art_simples",
  },
  detailed: {
    label: "Arte detalhada",
    description: "Arte elaborada com mais camadas e precisão.",
    priceAdjustment: 35,
    durationAdjustmentMinutes: 45,
    optionId: "opt_nail_art_detalhada",
  },
  premium: {
    label: "Arte 3D / elaborada",
    description: "Flores 3D, chrome, stiletto e trabalhos premium.",
    priceAdjustment: 50,
    durationAdjustmentMinutes: 60,
  },
};

/** Reparo por unha quebrada — UI */
export const BROKEN_NAIL = {
  pricePerNail: 10,
  minutesPerNail: 15,
  min: 1,
  max: 10,
} as const;

/** Adicionais genéricos (não são arte nem reparo) */
export const OTHER_OPTION_IDS = ["opt_unhas_longas", "opt_remocao_anterior"] as const;

export function getArtPreset(level: ArtLevel) {
  return ART_PRESETS[level];
}

export function brokenNailsExtras(count: number) {
  const safe = Math.max(0, Math.min(BROKEN_NAIL.max, count));
  return {
    count: safe,
    price: safe * BROKEN_NAIL.pricePerNail,
    durationMinutes: safe * BROKEN_NAIL.minutesPerNail,
  };
}
