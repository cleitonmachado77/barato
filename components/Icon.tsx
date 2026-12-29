type IconName =
  | "pin"
  | "gps"
  | "search"
  | "bolt"
  | "refresh"
  | "menu"
  | "close"
  | "chevron"
  | "cart"
  | "pc"
  | "user"
  | "grid"
  | "lock"
  | "check"
  | "external";

const PATHS: Record<IconName, string> = {
  pin: "M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Zm0-8.2a2.8 2.8 0 1 1 0-5.6 2.8 2.8 0 0 1 0 5.6Z",
  gps: "M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6Z",
  search: "M10.5 4.5a6 6 0 1 1 0 12 6 6 0 0 1 0-12Zm5.2 11.2 3.8 3.8",
  bolt: "M13 2 4 14h7l-1 8 9-12h-7l1-8Z",
  refresh: "M20 12a8 8 0 1 1-2.2-5.5M20 4v5h-5",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6 6 18",
  chevron: "M8 10l4 4 4-4",
  cart: "M4 5h2l1.4 9.2A2 2 0 0 0 9.4 16H18a2 2 0 0 0 2-1.6L21 8H7M9 20.2a.8.8 0 1 0 0-1.6.8.8 0 0 0 0 1.6Zm9 0a.8.8 0 1 0 0-1.6.8.8 0 0 0 0 1.6Z",
  pc: "M3 4.5h18v11.5H3V4.5ZM9 20h6M12 16v4",
  user: "M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Zm-7 8a7 7 0 0 1 14 0",
  grid: "M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z",
  lock: "M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13v9.5h-13V11Zm6.5 3.5v2.5",
  check: "m5 12.5 4.5 4.5L19 7.5",
  external: "M14 5h5v5M19 5l-8 8M17 14v5H5V7h5",
};

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
