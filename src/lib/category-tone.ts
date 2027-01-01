const TONES = [
  "border-[#530f0e]/25 bg-[#530f0e]/12 text-[#530f0e]",
  "border-[#f3a0aa]/50 bg-[#f3a0aa]/30 text-[#530f0e]",
  "border-[#6b4e3a]/30 bg-[#6b4e3a]/12 text-[#6b4e3a]",
  "border-[#30150e]/25 bg-[#30150e]/10 text-[#30150e]",
  "border-[#6b4e3a] bg-[#f8e5d7] text-[#30150e]",
] as const;

export function categoryTone(id: string | null | undefined, index = 0) {
  if (!id) return "border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-muted-foreground)]";
  return TONES[Math.abs(index) % TONES.length];
}
