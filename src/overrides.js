// overrides.js: corrections from people who know the campus. Say who and why beside each one.

// Buildings by id (press R on a building to see its id): name, top (roof level, metres above datum), wall (colour), windows.
export const BUILDINGS = {
  w315571042: { name: 'Cheng Yu Tung Tower' },                                        // misspelt on the map
  r2424275: { wall: '#a4553f', windows: [5.2, 1.5, 3.1, 0, 0.62] },                    // Main Building: red brick, tall windows
  w182208644: { wall: '#a35a45' }, w181773526: { wall: '#a4553f' }, w182208614: { wall: '#a9604a' }, w182208617: { wall: '#a9604a' }, // Fung Ping Shan, Hung Hing Ying, Eliot Hall, May Hall: red brick
  w182172769: { wall: '#7a5148', windows: [3.9, 1.9, 2.4, 0, 0.62] }, w182172774: { wall: '#7a5148' }, // Haking Wong Building and its podium: dark brown brick, bands of windows
  w182023171: { wall: '#a3a488', windows: [3.7, 1.5, 2.7, 0, 0.86] }, w182023173: { wall: '#d8d2c6', windows: [3.8, 1.8, 2.4, 0, 0.6] }, // Knowles: olive walls and dark windows behind a white frame (landmarks/knowles.js); K.K. Leung: pale concrete
  w315571039: { wall: '#c4bdb0', windows: [4.1, 2.3, 2.5, 0, 0.6] }, w315571046: { wall: '#c4bdb0', windows: [4.1, 2.3, 2.5, 0, 0.6] }, // Centennial towers: long bands of glass
};
// Buildings on the map that are not there.
export const REMOVE = new Set([]);
// Walkways by their surveyed name: { width: metres }.
export const WALKWAYS = {};
// University Street: its line (metres east and south), level (metres above datum) and half its width. The surveyed paths that run along
// it take that width; landmarks/street.js draws it.
export const STREET = { line: [[-272, -106.05], [-107, -99.85], [-97, -86], [-97, -64], [-30, -61.2]], y: 91, half: 3.4 };
// Where you first stand after coming up from exit A2, and which way you look (degrees from north): down the length of the street.
// Not the university's: left out of the guide's list of places.
export const NOT_HKU = /Court|Mansion|Villa|Lau$|Lok Po|Crest|Garden$|Block [A-D]|Tower [1-3]$|Church|Pumping|Treatment|Salesians|School|Ventilation|Po Ga|Tuck Ga|Cheung Po|Kai Fung|Wing Ga|The Stewart|North Wing|South Wing|East Wing|HKU Station|Pavilion/;
export const START = { at: [-109, -100.2], y: 91, facing: 268 };
// The heart of campus, where the ground is painted in finer detail: west, north, east and south edge in metres.
export const HEART = [-430, -290, 250, 90];
// What a lift's stops are called, by lift number (shown when you press R beside it): { 0: ['Pok Fu Lam Road', 'University Street'] }.
export const LIFTS = {};

// Lifts the survey does not have. at: metres east and south of the middle of the map; stops: metres above datum. Which floors
// each one joins comes from HKU Estates' list of wheelchair friendly routes (the number is its number there); the heights are the
// surveyed floors nearest to them. Where the lift stands inside the building is approximate: corrections welcome.
export const EXTRA_LIFTS = [
  { at: [-104.5, -117.5], stops: [54.6, 91], names: ['Pok Fu Lam Road', 'Upper University Street'] },                // 4: exit A tower
  { at: [-122, -84], stops: [85, 91], names: ['Lower University Street', 'Upper University Street'] },                // 5: Haking Wong Building
  { at: [15, -146], stops: [63, 81], names: ['Footbridge to the Main Building', 'Main Library, Sun Yat-sen Place'] }, // 7: Library New Wing
  { at: [143, -72], stops: [82.3, 91, 104], names: ['K.K. Leung Building side', 'Shaw Podium', 'Meng Wah Complex'] }, // 12: Chong Yuet Ming Amenities Centre
  { at: [-300, -111], stops: [91, 107], names: ['Upper University Street', 'Centennial Garden'] },                    // 2: The Jockey Club Tower
  { at: [-14, -73], stops: [81, 91], names: ['Main Library, Sun Yat-sen Place', 'Upper University Street'] },           // 6: between the library and Hui Oi Chow
  { at: [169, -180], stops: [57, 70], names: ['Fung Ping Shan side', 'Swire, Tang Chi Ngong, K.K. Leung'] },            // 9: T.T. Tsui Building
  { at: [133, -114], stops: [71, 81], names: ['Swire and T.T. Tsui side', 'Knowles, Main Library'] },                  // 10: K.K. Leung Building
];

// Indoor links the survey does not have, as { n: name, p: [x, height, z, x, height, z] }. That they exist is in the same list by
// HKU Estates; the straight line is ours. Walk them on campus and correct them.
export const EXTRA_WALKS = [
  { n: 'Sun Yat-sen Place', p: [43, 80.95, -81, 44.5, 80.95, -131], w: 12, in: 0 }, // the square between the library and Knowles; its edges are approximate
  { n: 'Knowles Building', p: [49.2, 80.8, -105.9, 92.1, 79.5, -124.9] },
  { n: 'T.T. Tsui Building footbridge', p: [153.6, 56.5, -177.1, 156.9, 56.5, -171.9] },
  { n: 'Swire Building', p: [210.1, 69.6, -158.7, 184.2, 70.2, -156.4] },
  { n: 'Run Run Shaw Tower', p: [-352.3, 90.1, -167.5, -352.1, 91, -141.7] },
  { n: 'Central Podium', p: [-284.5, 90.1, -154.8, -290.9, 91, -139.8] },
  { n: 'Centennial Garden', p: [-379.4, 108.4, -98.3, -382.6, 108.4, -101.3] },
  { n: 'Chong Yuet Ming Chemistry Building', p: [256.8, 96.3, -71.5, 258.5, 96.3, -62.8] },
  { n: 'Chong Yuet Ming Amenities Centre', p: [121.3, 93, -35.8, 141.6, 90.9, -72.8] },
  { n: 'K.K. Leung Building, Ramp B', p: [114.9, 79.5, -123.8, 138.6, 82.4, -81.0] },
];
