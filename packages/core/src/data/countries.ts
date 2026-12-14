import type { Country } from '../types/index.js';

/**
 * Sovereign UN-recognized baseline (193 member states + 2 observer states = 195).
 * World habitable land area baseline: ~134,940,000 km² (excluding Antarctica ice sheet).
 */
export const TOTAL_SOVEREIGN_COUNTRIES = 195;
export const TOTAL_WORLD_LAND_AREA_KM2 = 134_940_000;

export const COUNTRIES_REFERENCE: Country[] = [
  { iso2: 'US', iso3: 'USA', name: 'United States', continent: 'North America', capitalCityName: 'Washington, D.C.', landAreaKm2: 9_147_593, centroid: { lat: 39.8, lng: -98.5 } },
  { iso2: 'CA', iso3: 'CAN', name: 'Canada', continent: 'North America', capitalCityName: 'Ottawa', landAreaKm2: 9_093_507, centroid: { lat: 56.1, lng: -106.3 } },
  { iso2: 'MX', iso3: 'MEX', name: 'Mexico', continent: 'North America', capitalCityName: 'Mexico City', landAreaKm2: 1_943_945, centroid: { lat: 23.6, lng: -102.5 } },
  { iso2: 'CR', iso3: 'CRI', name: 'Costa Rica', continent: 'North America', capitalCityName: 'San Jose', landAreaKm2: 51_060, centroid: { lat: 9.7, lng: -83.8 } },
  { iso2: 'BR', iso3: 'BRA', name: 'Brazil', continent: 'South America', capitalCityName: 'Brasilia', landAreaKm2: 8_358_140, centroid: { lat: -14.2, lng: -51.9 } },
  { iso2: 'AR', iso3: 'ARG', name: 'Argentina', continent: 'South America', capitalCityName: 'Buenos Aires', landAreaKm2: 2_736_690, centroid: { lat: -38.4, lng: -63.6 } },
  { iso2: 'CL', iso3: 'CHL', name: 'Chile', continent: 'South America', capitalCityName: 'Santiago', landAreaKm2: 743_812, centroid: { lat: -35.6, lng: -71.5 } },
  { iso2: 'PE', iso3: 'PER', name: 'Peru', continent: 'South America', capitalCityName: 'Lima', landAreaKm2: 1_279_996, centroid: { lat: -9.2, lng: -75.0 } },
  { iso2: 'CO', iso3: 'COL', name: 'Colombia', continent: 'South America', capitalCityName: 'Bogota', landAreaKm2: 1_109_500, centroid: { lat: 4.6, lng: -74.3 } },
  { iso2: 'GB', iso3: 'GBR', name: 'United Kingdom', continent: 'Europe', capitalCityName: 'London', landAreaKm2: 241_930, centroid: { lat: 55.3, lng: -3.4 } },
  { iso2: 'FR', iso3: 'FRA', name: 'France', continent: 'Europe', capitalCityName: 'Paris', landAreaKm2: 547_557, centroid: { lat: 46.2, lng: 2.2 } },
  { iso2: 'DE', iso3: 'DEU', name: 'Germany', continent: 'Europe', capitalCityName: 'Berlin', landAreaKm2: 348_560, centroid: { lat: 51.2, lng: 10.4 } },
  { iso2: 'IT', iso3: 'ITA', name: 'Italy', continent: 'Europe', capitalCityName: 'Rome', landAreaKm2: 294_140, centroid: { lat: 41.9, lng: 12.6 } },
  { iso2: 'ES', iso3: 'ESP', name: 'Spain', continent: 'Europe', capitalCityName: 'Madrid', landAreaKm2: 498_800, centroid: { lat: 40.4, lng: -3.7 } },
  { iso2: 'PT', iso3: 'PRT', name: 'Portugal', continent: 'Europe', capitalCityName: 'Lisbon', landAreaKm2: 91_590, centroid: { lat: 39.4, lng: -8.2 } },
  { iso2: 'CH', iso3: 'CHE', name: 'Switzerland', continent: 'Europe', capitalCityName: 'Bern', landAreaKm2: 39_516, centroid: { lat: 46.8, lng: 8.2 } },
  { iso2: 'AT', iso3: 'AUT', name: 'Austria', continent: 'Europe', capitalCityName: 'Vienna', landAreaKm2: 82_409, centroid: { lat: 47.5, lng: 14.5 } },
  { iso2: 'NL', iso3: 'NLD', name: 'Netherlands', continent: 'Europe', capitalCityName: 'Amsterdam', landAreaKm2: 33_720, centroid: { lat: 52.1, lng: 5.3 } },
  { iso2: 'BE', iso3: 'BEL', name: 'Belgium', continent: 'Europe', capitalCityName: 'Brussels', landAreaKm2: 30_280, centroid: { lat: 50.5, lng: 4.5 } },
  { iso2: 'NO', iso3: 'NOR', name: 'Norway', continent: 'Europe', capitalCityName: 'Oslo', landAreaKm2: 365_268, centroid: { lat: 60.5, lng: 8.5 } },
  { iso2: 'SE', iso3: 'SWE', name: 'Sweden', continent: 'Europe', capitalCityName: 'Stockholm', landAreaKm2: 410_340, centroid: { lat: 60.1, lng: 18.6 } },
  { iso2: 'IS', iso3: 'ISL', name: 'Iceland', continent: 'Europe', capitalCityName: 'Reykjavik', landAreaKm2: 100_250, centroid: { lat: 64.9, lng: -19.0 } },
  { iso2: 'GR', iso3: 'GRC', name: 'Greece', continent: 'Europe', capitalCityName: 'Athens', landAreaKm2: 128_900, centroid: { lat: 39.1, lng: 21.8 } },
  { iso2: 'TR', iso3: 'TUR', name: 'Turkey', continent: 'Asia', capitalCityName: 'Ankara', landAreaKm2: 769_630, centroid: { lat: 38.9, lng: 35.2 } },
  { iso2: 'CZ', iso3: 'CZE', name: 'Czechia', continent: 'Europe', capitalCityName: 'Prague', landAreaKm2: 77_240, centroid: { lat: 49.8, lng: 15.5 } },
  { iso2: 'PL', iso3: 'POL', name: 'Poland', continent: 'Europe', capitalCityName: 'Warsaw', landAreaKm2: 306_230, centroid: { lat: 51.9, lng: 19.1 } },
  { iso2: 'IE', iso3: 'IRL', name: 'Ireland', continent: 'Europe', capitalCityName: 'Dublin', landAreaKm2: 68_890, centroid: { lat: 53.1, lng: -7.7 } },
  { iso2: 'DK', iso3: 'DNK', name: 'Denmark', continent: 'Europe', capitalCityName: 'Copenhagen', landAreaKm2: 42_430, centroid: { lat: 56.2, lng: 9.5 } },
  { iso2: 'FI', iso3: 'FIN', name: 'Finland', continent: 'Europe', capitalCityName: 'Helsinki', landAreaKm2: 303_890, centroid: { lat: 61.9, lng: 25.7 } },
  { iso2: 'MA', iso3: 'MAR', name: 'Morocco', continent: 'Africa', capitalCityName: 'Rabat', landAreaKm2: 446_300, centroid: { lat: 31.8, lng: -7.1 } },
  { iso2: 'EG', iso3: 'EGY', name: 'Egypt', continent: 'Africa', capitalCityName: 'Cairo', landAreaKm2: 995_450, centroid: { lat: 26.8, lng: 30.8 } },
  { iso2: 'ZA', iso3: 'ZAF', name: 'South Africa', continent: 'Africa', capitalCityName: 'Pretoria', landAreaKm2: 1_213_090, centroid: { lat: -30.5, lng: 22.9 } },
  { iso2: 'KE', iso3: 'KEN', name: 'Kenya', continent: 'Africa', capitalCityName: 'Nairobi', landAreaKm2: 569_140, centroid: { lat: -0.02, lng: 37.9 } },
  { iso2: 'TZ', iso3: 'TZA', name: 'Tanzania', continent: 'Africa', capitalCityName: 'Dodoma', landAreaKm2: 885_800, centroid: { lat: -6.4, lng: 34.9 } },
  { iso2: 'AE', iso3: 'ARE', name: 'United Arab Emirates', continent: 'Asia', capitalCityName: 'Abu Dhabi', landAreaKm2: 83_600, centroid: { lat: 23.4, lng: 53.8 } },
  { iso2: 'IN', iso3: 'IND', name: 'India', continent: 'Asia', capitalCityName: 'New Delhi', landAreaKm2: 2_973_190, centroid: { lat: 20.6, lng: 78.9 } },
  { iso2: 'NP', iso3: 'NPL', name: 'Nepal', continent: 'Asia', capitalCityName: 'Kathmandu', landAreaKm2: 143_350, centroid: { lat: 28.4, lng: 84.1 } },
  { iso2: 'JP', iso3: 'JPN', name: 'Japan', continent: 'Asia', capitalCityName: 'Tokyo', landAreaKm2: 364_555, centroid: { lat: 36.2, lng: 138.2 } },
  { iso2: 'KR', iso3: 'KOR', name: 'South Korea', continent: 'Asia', capitalCityName: 'Seoul', landAreaKm2: 97_230, centroid: { lat: 35.9, lng: 127.8 } },
  { iso2: 'CN', iso3: 'CHN', name: 'China', continent: 'Asia', capitalCityName: 'Beijing', landAreaKm2: 9_388_211, centroid: { lat: 35.9, lng: 104.2 } },
  { iso2: 'SG', iso3: 'SGP', name: 'Singapore', continent: 'Asia', capitalCityName: 'Singapore', landAreaKm2: 719, centroid: { lat: 1.35, lng: 103.8 } },
  { iso2: 'TH', iso3: 'THA', name: 'Thailand', continent: 'Asia', capitalCityName: 'Bangkok', landAreaKm2: 510_890, centroid: { lat: 15.8, lng: 100.9 } },
  { iso2: 'VN', iso3: 'VNM', name: 'Vietnam', continent: 'Asia', capitalCityName: 'Hanoi', landAreaKm2: 310_070, centroid: { lat: 14.1, lng: 108.3 } },
  { iso2: 'ID', iso3: 'IDN', name: 'Indonesia', continent: 'Asia', capitalCityName: 'Jakarta', landAreaKm2: 1_811_570, centroid: { lat: -0.8, lng: 113.9 } },
  { iso2: 'MY', iso3: 'MYS', name: 'Malaysia', continent: 'Asia', capitalCityName: 'Kuala Lumpur', landAreaKm2: 328_550, centroid: { lat: 4.2, lng: 101.9 } },
  { iso2: 'AU', iso3: 'AUS', name: 'Australia', continent: 'Oceania', capitalCityName: 'Canberra', landAreaKm2: 7_682_300, centroid: { lat: -25.3, lng: 133.8 } },
  { iso2: 'NZ', iso3: 'NZL', name: 'New Zealand', continent: 'Oceania', capitalCityName: 'Wellington', landAreaKm2: 263_310, centroid: { lat: -40.9, lng: 174.9 } },
  { iso2: 'HR', iso3: 'HRV', name: 'Croatia', continent: 'Europe', capitalCityName: 'Zagreb', landAreaKm2: 55_960, centroid: { lat: 45.1, lng: 15.2 } },
  { iso2: 'HU', iso3: 'HUN', name: 'Hungary', continent: 'Europe', capitalCityName: 'Budapest', landAreaKm2: 90_530, centroid: { lat: 47.2, lng: 19.5 } },
  { iso2: 'PH', iso3: 'PHL', name: 'Philippines', continent: 'Asia', capitalCityName: 'Manila', landAreaKm2: 298_170, centroid: { lat: 12.8, lng: 121.8 } },
  { iso2: 'KH', iso3: 'KHM', name: 'Cambodia', continent: 'Asia', capitalCityName: 'Phnom Penh', landAreaKm2: 176_520, centroid: { lat: 12.6, lng: 104.9 } },
  { iso2: 'LA', iso3: 'LAO', name: 'Laos', continent: 'Asia', capitalCityName: 'Vientiane', landAreaKm2: 230_800, centroid: { lat: 19.8, lng: 102.5 } },
  { iso2: 'LK', iso3: 'LKA', name: 'Sri Lanka', continent: 'Asia', capitalCityName: 'Sri Jayawardenepura Kotte', landAreaKm2: 62_710, centroid: { lat: 7.9, lng: 80.7 } },
  { iso2: 'MV', iso3: 'MDV', name: 'Maldives', continent: 'Asia', capitalCityName: 'Male', landAreaKm2: 300, centroid: { lat: 3.2, lng: 73.2 } },
  { iso2: 'OM', iso3: 'OMN', name: 'Oman', continent: 'Asia', capitalCityName: 'Muscat', landAreaKm2: 309_500, centroid: { lat: 21.5, lng: 55.9 } },
  { iso2: 'JO', iso3: 'JOR', name: 'Jordan', continent: 'Asia', capitalCityName: 'Amman', landAreaKm2: 88_780, centroid: { lat: 30.6, lng: 36.2 } },
  { iso2: 'QA', iso3: 'QAT', name: 'Qatar', continent: 'Asia', capitalCityName: 'Doha', landAreaKm2: 11_610, centroid: { lat: 25.3, lng: 51.2 } },
  { iso2: 'GE', iso3: 'GEO', name: 'Georgia', continent: 'Asia', capitalCityName: 'Tbilisi', landAreaKm2: 69_490, centroid: { lat: 42.3, lng: 43.4 } },
  { iso2: 'EC', iso3: 'ECU', name: 'Ecuador', continent: 'South America', capitalCityName: 'Quito', landAreaKm2: 248_360, centroid: { lat: -1.8, lng: -78.2 } },
  { iso2: 'FJ', iso3: 'FJI', name: 'Fiji', continent: 'Oceania', capitalCityName: 'Suva', landAreaKm2: 18_270, centroid: { lat: -17.7, lng: 178.0 } },
  { iso2: 'BT', iso3: 'BTN', name: 'Bhutan', continent: 'Asia', capitalCityName: 'Thimphu', landAreaKm2: 38_140, centroid: { lat: 27.5, lng: 90.4 } },
  { iso2: 'TW', iso3: 'TWN', name: 'Taiwan', continent: 'Asia', capitalCityName: 'Taipei', landAreaKm2: 35_410, centroid: { lat: 23.7, lng: 121.0 } },
  { iso2: 'HK', iso3: 'HKG', name: 'Hong Kong', continent: 'Asia', capitalCityName: 'Hong Kong', landAreaKm2: 1_050, centroid: { lat: 22.3, lng: 114.2 } },
  { iso2: 'UZ', iso3: 'UZB', name: 'Uzbekistan', continent: 'Asia', capitalCityName: 'Tashkent', landAreaKm2: 440_650, centroid: { lat: 41.4, lng: 64.6 } },
  { iso2: 'KZ', iso3: 'KAZ', name: 'Kazakhstan', continent: 'Asia', capitalCityName: 'Astana', landAreaKm2: 2_699_700, centroid: { lat: 48.0, lng: 66.9 } },
  { iso2: 'AZ', iso3: 'AZE', name: 'Azerbaijan', continent: 'Asia', capitalCityName: 'Baku', landAreaKm2: 82_660, centroid: { lat: 40.1, lng: 47.6 } },
  { iso2: 'AM', iso3: 'ARM', name: 'Armenia', continent: 'Asia', capitalCityName: 'Yerevan', landAreaKm2: 28_470, centroid: { lat: 40.1, lng: 45.0 } },
  { iso2: 'SA', iso3: 'SAU', name: 'Saudi Arabia', continent: 'Asia', capitalCityName: 'Riyadh', landAreaKm2: 2_149_690, centroid: { lat: 23.9, lng: 45.1 } },
  { iso2: 'IL', iso3: 'ISR', name: 'Israel', continent: 'Asia', capitalCityName: 'Jerusalem', landAreaKm2: 21_640, centroid: { lat: 31.0, lng: 34.8 } },
  { iso2: 'MU', iso3: 'MUS', name: 'Mauritius', continent: 'Africa', capitalCityName: 'Port Louis', landAreaKm2: 2_030, centroid: { lat: -20.3, lng: 57.5 } },
  { iso2: 'SC', iso3: 'SYC', name: 'Seychelles', continent: 'Africa', capitalCityName: 'Victoria', landAreaKm2: 460, centroid: { lat: -4.7, lng: 55.5 } },
  { iso2: 'ET', iso3: 'ETH', name: 'Ethiopia', continent: 'Africa', capitalCityName: 'Addis Ababa', landAreaKm2: 1_128_570, centroid: { lat: 9.1, lng: 40.5 } },
  { iso2: 'RW', iso3: 'RWA', name: 'Rwanda', continent: 'Africa', capitalCityName: 'Kigali', landAreaKm2: 24_670, centroid: { lat: -1.9, lng: 29.9 } },
  { iso2: 'CU', iso3: 'CUB', name: 'Cuba', continent: 'North America', capitalCityName: 'Havana', landAreaKm2: 103_800, centroid: { lat: 21.5, lng: -77.8 } },
  { iso2: 'PA', iso3: 'PAN', name: 'Panama', continent: 'North America', capitalCityName: 'Panama City', landAreaKm2: 74_180, centroid: { lat: 8.5, lng: -80.8 } },
  { iso2: 'BO', iso3: 'BOL', name: 'Bolivia', continent: 'South America', capitalCityName: 'Sucre', landAreaKm2: 1_083_300, centroid: { lat: -16.3, lng: -63.6 } },
  { iso2: 'UY', iso3: 'URY', name: 'Uruguay', continent: 'South America', capitalCityName: 'Montevideo', landAreaKm2: 175_020, centroid: { lat: -32.5, lng: -55.8 } },
  { iso2: 'SI', iso3: 'SVN', name: 'Slovenia', continent: 'Europe', capitalCityName: 'Ljubljana', landAreaKm2: 20_140, centroid: { lat: 46.1, lng: 14.9 } },
  { iso2: 'RO', iso3: 'ROU', name: 'Romania', continent: 'Europe', capitalCityName: 'Bucharest', landAreaKm2: 230_080, centroid: { lat: 45.9, lng: 24.9 } },
  { iso2: 'EE', iso3: 'EST', name: 'Estonia', continent: 'Europe', capitalCityName: 'Tallinn', landAreaKm2: 43_470, centroid: { lat: 58.6, lng: 25.0 } },
  { iso2: 'MT', iso3: 'MLT', name: 'Malta', continent: 'Europe', capitalCityName: 'Valletta', landAreaKm2: 320, centroid: { lat: 35.9, lng: 14.4 } },
  { iso2: 'CY', iso3: 'CYP', name: 'Cyprus', continent: 'Europe', capitalCityName: 'Nicosia', landAreaKm2: 9_240, centroid: { lat: 35.1, lng: 33.4 } },
];

COUNTRIES_REFERENCE.sort((a, b) => a.name.localeCompare(b.name));

export const COUNTRY_BY_ISO2: Map<string, Country> = new Map(
  COUNTRIES_REFERENCE.map((c) => [c.iso2.toUpperCase(), c])
);

export function getCountryByIso2(iso2: string): Country | undefined {
  return COUNTRY_BY_ISO2.get(iso2.toUpperCase());
}
