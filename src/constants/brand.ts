export const brand = {
  name: "Mavuno",
  tagline: "NSE quotes, dividend tracking, and true Kenyan DRIP compounding.",
  colors: {
    ink: "#06231D",
    forest: "#083A2F",
    green: "#129663",
    mint: "#E3F6EE",
    gold: "#F2B63D",
    cream: "#FAF7EC",
    cloud: "#F3F6F4",
    slate: "#546660",
    red: "#C93B3B",
    line: "#DCE6E0",
  },
  themes: {
    light: {
      ink: "#06231D",
      forest: "#083A2F",
      forestDeep: "#05271F",
      forestMid: "#0E4B3D",
      green: "#129663",
      greenBright: "#22C584",
      mint: "#E3F6EE",
      mintBorder: "#BDE6D4",
      gold: "#F2B63D",
      goldSoft: "#FDF4DC",
      goldInk: "#7A5208",
      cream: "#FAF7EC",
      cloud: "#F2F5F3",
      slate: "#536660",
      muted: "#7B8E88",
      red: "#C93B3B",
      line: "#DCE6E0",
      lineSubtle: "#E9F0EC",
      card: "#FFFFFF",
      field: "#EEF3F0",
      heroIcon: "rgba(255, 255, 255, 0.10)",
      heroBorder: "rgba(255, 255, 255, 0.14)",
      heroMuted: "#CBE3D9",
      heroSubtle: "#8CC6B0",
      positiveBg: "#E5F7EE",
      negativeBg: "#FDECEC",
      neutralBg: "#ECF1EE",
      guestBg: "#062B22",
      tab: "#FFFFFF",
      shadow: "0 6px 20px rgba(6, 35, 29, 0.05)",
      shadowHero: "0 14px 32px rgba(5, 39, 31, 0.18)",
    },
    dark: {
      ink: "#EEF5F2",
      forest: "#0B2E25",
      forestDeep: "#061D17",
      forestMid: "#113D32",
      green: "#34D399",
      greenBright: "#4ADE80",
      mint: "#112922",
      mintBorder: "#1D463A",
      gold: "#F5C14E",
      goldSoft: "#2A2312",
      goldInk: "#F7CE6E",
      cream: "#FAF3DF",
      cloud: "#06110E",
      slate: "#9AB0A8",
      muted: "#6C827A",
      red: "#F87171",
      line: "#182D26",
      lineSubtle: "#12231D",
      card: "#0C1B17",
      field: "#11251F",
      heroIcon: "rgba(255, 255, 255, 0.09)",
      heroBorder: "rgba(255, 255, 255, 0.13)",
      heroMuted: "#BDD6CC",
      heroSubtle: "#7DB8A2",
      positiveBg: "#0F2B21",
      negativeBg: "#2D1619",
      neutralBg: "#13241F",
      guestBg: "#09221B",
      tab: "#091613",
      shadow: "0 8px 24px rgba(0, 0, 0, 0.32)",
      shadowHero: "0 16px 36px rgba(0, 0, 0, 0.45)",
    },
  },
};

export type BrandTheme = (typeof brand.themes)["light"];

export const currency = new Intl.NumberFormat("en-KE", {
  style: "currency",
  currency: "KES",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const wholeCurrency = new Intl.NumberFormat("en-KE", {
  style: "currency",
  currency: "KES",
  maximumFractionDigits: 0,
});

export function formatCompact(value?: number | null) {
  if (value === undefined || value === null || Number.isNaN(value)) {
    return "—";
  }

  return new Intl.NumberFormat("en-KE", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

export function formatCompactKes(value?: number | null) {
  if (value === undefined || value === null || Number.isNaN(value)) {
    return "—";
  }

  return `KES ${new Intl.NumberFormat("en-KE", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value)}`;
}

