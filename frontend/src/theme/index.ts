export const theme = {
  colors: {
    surface: "#FDFBF7",
    onSurface: "#1C1B19",
    surfaceSecondary: "#FFFFFF",
    onSurfaceSecondary: "#1C1B19",
    surfaceTertiary: "#F2EFE9",
    onSurfaceTertiary: "#3E3C38",
    surfaceInverse: "#1C1B19",
    onSurfaceInverse: "#FDFBF7",
    brand: "#183A2B",
    brandPrimary: "#204E3A",
    onBrandPrimary: "#FFFFFF",
    brandSecondary: "#2C694E",
    onBrandSecondary: "#FFFFFF",
    brandTertiary: "#DCE8E2",
    onBrandTertiary: "#183A2B",
    success: "#285C43",
    onSuccess: "#FFFFFF",
    warning: "#B56B24",
    onWarning: "#FFFFFF",
    error: "#8B3A3A",
    onError: "#FFFFFF",
    info: "#4A5D54",
    onInfo: "#FFFFFF",
    border: "#EBE7DF",
    borderStrong: "#D6D0C4",
    divider: "#EBE7DF",
    muted: "#7A766F",
  },
  spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 },
  radius: { sm: 6, md: 12, lg: 20, pill: 999 },
  font: {
    // System fallbacks; we keep weight ≤ 500 per design rules.
    display: "Georgia",
    text: "System",
  },
};

export const CONTRACT_LABELS: Record<string, string> = {
  mudarabah: "Mudarabah",
  musharakah: "Musharakah",
  murabaha: "Murabaha",
  qard_hasan: "Qard Hasan",
};

export const CONTRACT_DESCRIPTIONS: Record<string, string> = {
  mudarabah: "Profit-sharing partnership — investor provides capital, entrepreneur runs operations.",
  musharakah: "Joint partnership — both parties contribute capital and share profit/loss.",
  murabaha: "Cost-plus financing — investor purchases assets and resells at agreed markup.",
  qard_hasan: "Benevolent loan — no profit, principal returned over agreed time.",
};
