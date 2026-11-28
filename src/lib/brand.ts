/**
 * Identidade visual e branding centralizados.
 * Altere aqui para rebrandar o studio sem caçar strings no código.
 */
export const BRAND = {
  businessName: "Gabi Barros Nails",
  professionalName: "Gabi Barros",
  tagline: "Beleza nas unhas, cuidado em cada detalhe",
  phone: "(81) 99999-9999",
  email: "contato@gabibarrosnails.com",
  address: "Rua José Veloso, 31A — San Martin, Recife — PE",
  addressComplement: "1º andar",
  whatsapp: "81999999999",
  depositDefault: 40,
  colors: {
    /** Silk Beach */
    background: "#F8E5D7",
    /** Rich Wood */
    foreground: "#30150E",
    muted: "#F8E5D7",
    /** Brown */
    mutedForeground: "#6B4E3A",
    border: "#6B4E3A",
    card: "#F8E5D7",
    /** Deep Blush */
    primary: "#530F0E",
    primaryForeground: "#F8E5D7",
    primaryHover: "#30150E",
    /** Cashmere */
    accent: "#F3A0AA",
    accentSoft: "#F3A0AA",
    /** Black */
    black: "#000000",
    /** Brown */
    brown: "#6B4E3A",
    success: "#30150E",
    warning: "#6B4E3A",
    danger: "#530F0E",
    blocked: "#6B4E3A",
  },
  statusColors: {
    pending_payment: {
      bg: "bg-[#F3A0AA]",
      text: "text-[#530F0E]",
      border: "border-[#530F0E]",
      dot: "bg-[#530F0E]",
      label: "Aguardando pagamento",
    },
    confirmed: {
      bg: "bg-[#30150E]",
      text: "text-[#F8E5D7]",
      border: "border-[#30150E]",
      dot: "bg-[#F8E5D7]",
      label: "Confirmado",
    },
    completed: {
      bg: "bg-[#6B4E3A]",
      text: "text-[#F8E5D7]",
      border: "border-[#6B4E3A]",
      dot: "bg-[#F8E5D7]",
      label: "Concluído",
    },
    cancelled: {
      bg: "bg-[#530F0E]",
      text: "text-[#F8E5D7]",
      border: "border-[#530F0E]",
      dot: "bg-[#F8E5D7]",
      label: "Cancelado",
    },
    expired: {
      bg: "bg-[#F8E5D7]",
      text: "text-[#6B4E3A]",
      border: "border-[#6B4E3A]",
      dot: "bg-[#6B4E3A]",
      label: "Expirado",
    },
    no_show: {
      bg: "bg-[#F3A0AA]",
      text: "text-[#30150E]",
      border: "border-[#30150E]",
      dot: "bg-[#30150E]",
      label: "Não compareceu",
    },
    blocked: {
      bg: "bg-[#F8E5D7]",
      text: "text-[#30150E]",
      border: "border-[#6B4E3A]",
      dot: "bg-[#6B4E3A]",
      label: "Bloqueio",
    },
  },
} as const;

export type BrandConfig = typeof BRAND;
