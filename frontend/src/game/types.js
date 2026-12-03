const PHASE_ORDER = ["cyan", "amber", "red"];
const WORLD_WIDTH = 1280;
const WORLD_HEIGHT = 720;
const PHASE_PALETTE = {
  red: {
    name: "RED",
    symbol: "\u25B3",
    fill: "#E04F45",
    bright: "#FF857B",
    dark: "#7D221D",
    glow: "rgba(224, 79, 69, 0.36)",
    text: "#FFD3CE"
  },
  amber: {
    name: "AMBER",
    symbol: "\u25C7",
    fill: "#E59B2E",
    bright: "#FFD07A",
    dark: "#7D4F11",
    glow: "rgba(229, 155, 46, 0.36)",
    text: "#FFF0CC"
  },
  cyan: {
    name: "CYAN",
    symbol: "\u25CB",
    fill: "#22B5C7",
    bright: "#84EEFA",
    dark: "#0E5B66",
    glow: "rgba(34, 181, 199, 0.36)",
    text: "#D3F9FF"
  }
};
export {
  PHASE_ORDER,
  PHASE_PALETTE,
  WORLD_HEIGHT,
  WORLD_WIDTH
};
