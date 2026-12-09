import type { Origin } from "./names";
import type { Region } from "../types";

export const CITIES: Record<string, string[]> = {
  AL: ["Birmingham", "Mobile", "Montgomery", "Tuscaloosa"], AZ: ["Phoenix", "Tucson", "Prescott"], AR: ["Little Rock", "Fort Smith", "Pine Bluff"],
  CA: ["Los Angeles", "San Francisco", "Oakland", "Fresno", "Sacramento", "San Diego", "Long Beach"], CO: ["Denver", "Pueblo", "Colorado Springs"],
  CT: ["Hartford", "New Haven", "Bridgeport", "Waterbury"], DE: ["Wilmington", "Dover"], FL: ["Jacksonville", "Tampa", "Miami", "Pensacola"],
  GA: ["Atlanta", "Savannah", "Macon", "Augusta"], ID: ["Boise", "Pocatello"], IL: ["Chicago", "Peoria", "Springfield", "Rockford", "East St. Louis"],
  IN: ["Indianapolis", "Fort Wayne", "Gary", "Evansville", "Terre Haute"], IA: ["Des Moines", "Davenport", "Sioux City", "Cedar Rapids"],
  KS: ["Wichita", "Topeka", "Kansas City, Kansas"], KY: ["Louisville", "Lexington", "Paducah"], LA: ["New Orleans", "Shreveport", "Baton Rouge", "Lafayette"],
  ME: ["Portland", "Bangor", "Lewiston"], MD: ["Baltimore", "Cumberland", "Hagerstown"], MA: ["Boston", "Worcester", "Springfield", "Lowell", "Fall River"],
  MI: ["Detroit", "Grand Rapids", "Flint", "Saginaw", "Lansing"], MN: ["Minneapolis", "St. Paul", "Duluth"], MS: ["Jackson", "Meridian", "Vicksburg", "Hattiesburg"],
  MO: ["St. Louis", "Kansas City", "St. Joseph", "Springfield"], MT: ["Butte", "Great Falls", "Billings"], NE: ["Omaha", "Lincoln"], NV: ["Reno", "Las Vegas"],
  NH: ["Manchester", "Concord", "Nashua"], NJ: ["Newark", "Jersey City", "Paterson", "Trenton", "Camden"], NM: ["Albuquerque", "Santa Fe"],
  NY: ["New York City", "Buffalo", "Rochester", "Syracuse", "Albany", "Brooklyn", "Utica"], NC: ["Charlotte", "Winston-Salem", "Raleigh", "Greensboro", "Asheville"],
  ND: ["Fargo", "Bismarck", "Grand Forks"], OH: ["Cleveland", "Cincinnati", "Columbus", "Toledo", "Akron", "Dayton", "Youngstown"],
  OK: ["Oklahoma City", "Tulsa", "Muskogee"], OR: ["Portland", "Salem", "Eugene"], PA: ["Philadelphia", "Pittsburgh", "Scranton", "Erie", "Reading", "Allentown", "Wilkes-Barre"],
  RI: ["Providence", "Pawtucket", "Newport"], SC: ["Charleston", "Columbia", "Greenville", "Spartanburg"], SD: ["Sioux Falls", "Rapid City", "Aberdeen"],
  TN: ["Memphis", "Nashville", "Knoxville", "Chattanooga"], TX: ["Houston", "Dallas", "San Antonio", "Fort Worth", "El Paso", "Austin", "Galveston"],
  UT: ["Salt Lake City", "Ogden", "Provo"], VT: ["Burlington", "Rutland", "Montpelier"], VA: ["Richmond", "Norfolk", "Roanoke", "Lynchburg"],
  WA: ["Seattle", "Spokane", "Tacoma"], WV: ["Charleston", "Wheeling", "Huntington"], WI: ["Milwaukee", "Madison", "Green Bay", "Racine"], WY: ["Cheyenne", "Casper"],
};

/** Weighted surname origins per state. */
export function originWeights(code: string, region: Region): Partial<Record<Origin, number>> {
  const special: Record<string, Partial<Record<Origin, number>>> = {
    LA: { french: 0.4, anglo: 0.3, scotsirish: 0.3 },
    NM: { hispanic: 0.45, anglo: 0.35, scotsirish: 0.2 },
    AZ: { anglo: 0.5, scotsirish: 0.25, hispanic: 0.15, irish: 0.1 },
    NY: { irish: 0.25, anglo: 0.25, jewish: 0.15, italian: 0.12, german: 0.1, dutch: 0.08, slavic: 0.05 },
    NJ: { irish: 0.25, anglo: 0.3, italian: 0.15, jewish: 0.1, german: 0.15, dutch: 0.05 },
    MA: { irish: 0.4, anglo: 0.45, italian: 0.1, jewish: 0.05 },
    RI: { irish: 0.35, anglo: 0.35, italian: 0.2, french: 0.1 },
    PA: { anglo: 0.35, german: 0.2, irish: 0.2, slavic: 0.12, italian: 0.08, jewish: 0.05 },
    MN: { scandinavian: 0.4, german: 0.25, anglo: 0.2, irish: 0.1, slavic: 0.05 },
    WI: { german: 0.4, scandinavian: 0.2, anglo: 0.2, slavic: 0.1, irish: 0.1 },
    ND: { scandinavian: 0.45, german: 0.3, anglo: 0.25 },
    SD: { scandinavian: 0.3, german: 0.3, anglo: 0.4 },
    IL: { anglo: 0.35, german: 0.2, irish: 0.2, slavic: 0.1, jewish: 0.05, italian: 0.05, scandinavian: 0.05 },
    MI: { anglo: 0.35, german: 0.2, irish: 0.15, slavic: 0.15, dutch: 0.1, scandinavian: 0.05 },
  };
  if (special[code]) return special[code]!;
  switch (region) {
    case "south":
      return { anglo: 0.5, scotsirish: 0.45, german: 0.05 };
    case "border":
      return { anglo: 0.5, scotsirish: 0.3, german: 0.1, irish: 0.1 };
    case "northeast":
      return { anglo: 0.5, irish: 0.25, german: 0.1, italian: 0.08, french: 0.07 };
    case "midwest":
      return { anglo: 0.4, german: 0.3, irish: 0.12, scandinavian: 0.1, slavic: 0.08 };
    case "plains":
      return { anglo: 0.45, german: 0.25, scotsirish: 0.15, scandinavian: 0.15 };
    case "mountain":
      return { anglo: 0.55, scotsirish: 0.2, irish: 0.1, german: 0.1, scandinavian: 0.05 };
    case "pacific":
      return { anglo: 0.45, irish: 0.15, german: 0.15, scandinavian: 0.15, italian: 0.1 };
  }
}
