import type { DealerPaper, Inspection, ItemId } from "@/domain/types";

const PHOTO = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/;
const MAX_PHOTO_LENGTH = 700_000;
const MAX_COUNT = 1_000_000;

const inRange = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isFinite(n) && n >= min && n <= max;

/** Never trusts what the phone sends. Returns null when anything is missing or odd. */
export function parseInspection(
  input: unknown,
  bill: DealerPaper,
): { inspection: Omit<Inspection, "photoId">; photo: string } | null {
  const { inspection: given, photo } = (input ?? {}) as { inspection?: Partial<Inspection>; photo?: unknown };
  if (!given || typeof photo !== "string" || photo.length > MAX_PHOTO_LENGTH || !PHOTO.test(photo)) return null;

  const { farmerPresent, surveyNumberMatches, systemWorks, location, note } = given;
  if (typeof farmerPresent !== "boolean" || typeof surveyNumberMatches !== "boolean" || typeof systemWorks !== "boolean") {
    return null;
  }
  if (!location || !inRange(location.lat, -90, 90) || !inRange(location.lng, -180, 180)) return null;

  const counted = {} as Record<ItemId, number>;
  for (const item of bill.items) {
    const count = given.counted?.[item.id];
    if (!inRange(count, 0, MAX_COUNT)) return null;
    counted[item.id] = count;
  }

  return {
    photo,
    inspection: {
      farmerPresent,
      surveyNumberMatches,
      systemWorks,
      counted,
      location: { lat: location.lat, lng: location.lng, demo: location.demo === true },
      note: typeof note === "string" ? note.trim().slice(0, 2000) : "",
    },
  };
}
