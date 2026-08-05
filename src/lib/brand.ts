/**
 * Identidade visual e branding centralizados.
 * Altere aqui para rebrandar o studio sem caçar strings no código.
 */
export const BRAND = {
  businessName: "Gabi Barros Nails",
  professionalName: "Gabi Barros",
  tagline: "Beleza nas unhas, cuidado em cada detalhe",
  phone: "(11) 98765-4321",
  email: "contato@gabibarrosnails.com",
  address: "Rua das Flores, 128 — Jardins, São Paulo — SP",
  addressComplement: "Sala 3 · 1º andar",
  whatsapp: "11987654321",
  depositDefault: 40,
  colors: {
    background: "#FBF8F6",
    foreground: "#2A2422",
    muted: "#F3EDE9",
    mutedForeground: "#7A6F6A",
    border: "#E8DFD9",
    card: "#FFFFFF",
    primary: "#B56B5D",
    primaryForeground: "#FFFAF8",
    primaryHover: "#9E584C",
    accent: "#D4A59A",
    accentSoft: "#F5E6E1",
    success: "#5B8A6E",
    warning: "#C9A227",
    danger: "#C45C5C",
    blocked: "#7B6B8A",
  },
  statusColors: {
    pending_payment: {
      bg: "bg-amber-50",
      text: "text-amber-800",
      border: "border-amber-200",
      dot: "bg-amber-400",
      label: "Aguardando pagamento",
    },
    confirmed: {
      bg: "bg-emerald-50",
      text: "text-emerald-800",
      border: "border-emerald-200",
      dot: "bg-emerald-500",
      label: "Confirmado",
    },
    completed: {
      bg: "bg-stone-100",
      text: "text-stone-600",
      border: "border-stone-200",
      dot: "bg-stone-400",
      label: "Concluído",
    },
    cancelled: {
      bg: "bg-red-50",
      text: "text-red-700",
      border: "border-red-200",
      dot: "bg-red-500",
      label: "Cancelado",
    },
    expired: {
      bg: "bg-orange-50",
      text: "text-orange-700",
      border: "border-orange-200",
      dot: "bg-orange-400",
      label: "Expirado",
    },
    no_show: {
      bg: "bg-rose-50",
      text: "text-rose-700",
      border: "border-rose-200",
      dot: "bg-rose-400",
      label: "Não compareceu",
    },
    blocked: {
      bg: "bg-violet-50",
      text: "text-violet-800",
      border: "border-violet-200",
      dot: "bg-violet-500",
      label: "Bloqueio",
    },
  },
} as const;

export type BrandConfig = typeof BRAND;
