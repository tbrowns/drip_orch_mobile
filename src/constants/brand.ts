export const brand = {
  name: "Mavuno",
  tagline: "Build your NSE portfolio, one smart order at a time.",
  colors: {
    ink: "#082B24",
    forest: "#0A4236",
    green: "#16A36F",
    mint: "#DDF7EC",
    gold: "#F5B942",
    cream: "#FAF7EB",
    cloud: "#F4F7F5",
    slate: "#5B6B66",
    red: "#C84040",
    line: "#DDE7E1",
  },
  themes: {
    light: {
      ink: "#082B24",
      forest: "#0A4236",
      green: "#16A36F",
      mint: "#DDF7EC",
      gold: "#F5B942",
      cream: "#FAF7EB",
      cloud: "#F4F7F5",
      slate: "#5B6B66",
      red: "#C84040",
      line: "#DDE7E1",
      card: "#FFFFFF",
      field: "#F4F7F5",
      heroIcon: "#123D34",
      heroMuted: "#D8EFE5",
      heroSubtle: "#B8E7D4",
      positiveBg: "#E9F9F1",
      negativeBg: "#FCECEC",
      guestBg: "#082B24",
      tab: "#FFFFFF",
    },
    dark: {
      ink: "#F5F7FA",
      forest: "#111827",
      green: "#4ADE80",
      mint: "#1F2937",
      gold: "#F6C456",
      cream: "#F8F0D8",
      cloud: "#0B1020",
      slate: "#A8B3C4",
      red: "#FF8A8A",
      line: "#243044",
      card: "#111827",
      field: "#172033",
      heroIcon: "#202A3D",
      heroMuted: "#C6CEDB",
      heroSubtle: "#94A3B8",
      positiveBg: "#13251F",
      negativeBg: "#341B22",
      guestBg: "#151A2A",
      tab: "#0F172A",
    },
  },
};

export type BrandTheme = (typeof brand.themes)["light"];

export const currency = new Intl.NumberFormat("en-KE", {
  style: "currency",
  currency: "KES",
  maximumFractionDigits: 2,
});

export function formatCompact(value?: number | null) {
  if (value === undefined || value === null || Number.isNaN(value)) {
    return "-";
  }

  return new Intl.NumberFormat("en-KE", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}
