type IconName = "pin" | "gps" | "search" | "bolt" | "refresh";

const PATHS: Record<IconName, string> = {
  pin: "M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Zm0-8.2a2.8 2.8 0 1 1 0-5.6 2.8 2.8 0 0 1 0 5.6Z",
  gps: "M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6Z",
  search: "M10.5 4.5a6 6 0 1 1 0 12 6 6 0 0 1 0-12Zm5.2 11.2 3.8 3.8",
  bolt: "M13 2 4 14h7l-1 8 9-12h-7l1-8Z",
  refresh: "M20 12a8 8 0 1 1-2.2-5.5M20 4v5h-5",
};

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
