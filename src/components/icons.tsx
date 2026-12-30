const PATHS = {
  alert: "M12 3 2 20h20L12 3Zm0 6v5m0 3v.5",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4v5l3 2",
  check: "m4 12.5 5 5L20 6.5",
  back: "M10 5 3 12l7 7M4 12h17",
  cross: "M5 5l14 14M19 5 5 19",
  farmer: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9c0-4 3.500-6 8-6s8 2 8 6M5 8h14",
  spark: "M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6Zm7 13v5m-2.500-2.500h5",
  mic: "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 11a7 7 0 0 0 14 0M12 18v3",
  loop: "M4 9h11a5 5 0 0 1 0 10H9M4 9l4-4M4 9l4 4",
} as const;

export type IconName = keyof typeof PATHS;

/** Decorative only: the words beside an icon always carry the meaning. */
export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
