import raw from "../data/africa.json";
import { REGIONS, type Country, type Region } from "./types";

export const COUNTRIES = raw as Country[];

const BY_ID = new Map(COUNTRIES.map((country) => [country.id, country]));

export function getCountry(id: string): Country | undefined {
  return BY_ID.get(id);
}

export function countriesInRegion(region: Region): Country[] {
  return COUNTRIES.filter((country) => country.region === region);
}

export function isRegion(value: string): value is Region {
  return (REGIONS as readonly string[]).includes(value);
}

/** flagcdn serves SVGs by lowercase alpha-2 code. */
export function flagUrl(flagCode: string): string {
  return `https://flagcdn.com/${flagCode.toLowerCase()}.svg`;
}
