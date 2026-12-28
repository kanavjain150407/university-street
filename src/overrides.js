// overrides.js: corrections from people who know the campus. Say who and why beside each one.

// Buildings by id (press R on a building to see its id): name, top (roof level, metres above datum), wall (colour), windows.
export const BUILDINGS = {
  w315571042: { name: 'Cheng Yu Tung Tower' },                                        // misspelt on the map
  r2424275: { wall: '#a4553f', windows: [5.2, 1.5, 3.1, 0, 0.62] },                    // Main Building: red brick, tall windows
  w182208644: { wall: '#a35a45' }, w181773526: { wall: '#a4553f' }, w182208614: { wall: '#a9604a' }, w182208617: { wall: '#a9604a' }, // Fung Ping Shan, Hung Hing Ying, Eliot Hall, May Hall: red brick
  w315571039: { wall: '#c4bdb0', windows: [4.1, 2.3, 2.5, 0, 0.6] }, w315571046: { wall: '#c4bdb0', windows: [4.1, 2.3, 2.5, 0, 0.6] }, // Centennial towers: long bands of glass
};
// Buildings on the map that are not there.
export const REMOVE = new Set([]);
// Walkways by their surveyed name: { width: metres }.
export const WALKWAYS = {};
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
];

// Indoor links the survey does not have, as { n: name, p: [x, height, z, x, height, z] }. That they exist is in the same list by
// HKU Estates; the straight line is ours. Walk them on campus and correct them.
export const EXTRA_WALKS = [
  { n: 'Knowles Building', p: [49.2, 80.8, -105.9, 92.1, 79.5, -124.9] },
  { n: 'K.K. Leung Building, Ramp B', p: [114.9, 79.5, -123.8, 138.6, 82.4, -81.0] },
];
