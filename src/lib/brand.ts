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
      bg: "bg-[#E7C27A]",
      text: "text-[#3A2321]",
      border: "border-[#C9AFA2]",
      dot: "bg-[#3A2321]",
      label: "Aguardando pagamento",
    },
    confirmed: {
      bg: "bg-[#AFC8A4]",
      text: "text-[#3A2321]",
      border: "border-[#AFC8A4]",
      dot: "bg-[#3A2321]",
      label: "Confirmado",
    },
    completed: {
      bg: "bg-[#AFC8A4]",
      text: "text-[#3A2321]",
      border: "border-[#AFC8A4]",
      dot: "bg-[#3A2321]",
      label: "Concluído",
    },
    cancelled: {
      bg: "bg-[#D98C8C]",
      text: "text-[#3A2321]",
      border: "border-[#D98C8C]",
      dot: "bg-[#3A2321]",
      label: "Cancelado",
    },
    expired: {
      bg: "bg-[#E7C27A]",
      text: "text-[#3A2321]",
      border: "border-[#C9AFA2]",
      dot: "bg-[#3A2321]",
      label: "Expirado",
    },
    no_show: {
      bg: "bg-[#B9A7B0]",
      text: "text-[#3A2321]",
      border: "border-[#B9A7B0]",
      dot: "bg-[#3A2321]",
      label: "Ausente",
    },
    blocked: {
      bg: "bg-[#F3E7DF]",
      text: "text-[#3A2321]",
      border: "border-[#C9AFA2]",
      dot: "bg-[#6B5550]",
      label: "Bloqueio",
    },
  },
} as const;

export type BrandConfig = typeof BRAND;
