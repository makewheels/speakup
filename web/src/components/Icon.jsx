const shapes = new Map([
  ["mic", () => (
    <>
      <rect x="9" y="3" width="6" height="12" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </>
  )],
  ["stop", () => (
    <rect x="6" y="6" width="12" height="12" rx="2" />
  )],
  ["home", () => (
    <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1z" />
  )],
  ["book", () => (
    <>
      <path d="M4 4h12a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z" />
      <path d="M4 17a3 3 0 0 1 3-3h12" />
    </>
  )],
  ["user", () => (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  )],
  ["back", () => (
    <path d="M15 6l-6 6 6 6" />
  )],
  ["next", () => (
    <path d="M9 6l6 6-6 6" />
  )],
  ["refresh", () => (
    <path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 4v4h-4M21 12a9 9 0 0 1-15 6.7L3 16M3 20v-4h4" />
  )],
  ["check", () => (
    <path d="M4 12l5 5L20 6" />
  )],
  ["save", () => (
    <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
  )],
  ["spark", () => (
    <path d="M12 3v6M12 15v6M3 12h6M15 12h6M5.6 5.6l4.2 4.2M14.2 14.2l4.2 4.2M5.6 18.4l4.2-4.2M14.2 9.8l4.2-4.2" />
  )],
  ["moon", () => (
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
  )],
  ["warn", () => (
    <>
      <path d="M12 4l10 17H2z" />
      <path d="M12 10v5M12 18v.5" />
    </>
  )],
  ["trash", () => (
    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
  )],
  ["clock", () => (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 3" />
    </>
  )],
  ["volume", () => (
    <>
      <path d="M11 5 6 9H3v6h3l5 4z" />
      <path d="M16 9a4 4 0 0 1 0 6" />
      <path d="M19 6.5a8 8 0 0 1 0 11" />
    </>
  )],
  ["plus", () => (
    <path d="M12 5v14M5 12h14" />
  )],
  ["play", (color) => (
    <path d="M8 5v14l11-7z" fill={color} stroke="none" />
  )],
  ["share", () => (
    <>
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4" />
    </>
  )],
  ["link", () => (
    <>
      <path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1" />
      <path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1" />
    </>
  )],
  ["pause", (color) => (
    <>
      <rect x="7" y="5" width="3.5" height="14" rx="1" fill={color} stroke="none" />
      <rect x="13.5" y="5" width="3.5" height="14" rx="1" fill={color} stroke="none" />
    </>
  )],
  ["globe", () => (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </>
  )],
  ["message", () => (
    <path d="M21 11.5a8.5 8.5 0 0 1-12.2 7.7L3 21l1.8-5.8A8.5 8.5 0 1 1 21 11.5z" />
  )],
]);

export default function Icon({ name, size = 20, color = "currentColor", stroke = 1.6 }) {
  const draw = shapes.get(name);
  if (!draw) return null;

  const p = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: color,
    strokeWidth: stroke,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  };
  return <svg {...p}>{draw(color)}</svg>;
}
