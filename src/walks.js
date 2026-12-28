// walks.js: guided walks. The order of the stops comes from HKU's own guides, named under each walk; the words are ours.
// A stop is { b: building id } or { at: [x, z, metres above datum] }, with name and note. Say where a correction comes from.
const MB = 'r2424275', KN = 'w182023171', HHY = 'w181773526', FPS = 'w182208644', TCN = 'w182208641', ELIOT = 'w182208614', MAY = 'w182208617', MW = 'w390554535', LIB = 'w182023175', EXT = 'w182023179', RRS = 'w182203618', VC = 'w182298778', HH = 'w182298784', KKL = 'w182023173';
const A2 = { at: [-104.5, -112, 91], name: 'Exit A2', note: 'You come out of the station lift at footbridge level. University Street starts here.' };
export const WALKS = [
  { id: 'lecture', name: 'First day: station to Meng Wah lecture rooms', by: 'Department of Art History', url: 'https://arthistory.hku.hk/wp-content/uploads/2026/02/Direction-MTR-Exit-A-to-Meng-Wah-Complex-MWT3.pdf', stops: [A2,
    { b: RRS, name: 'Run Run Shaw Building', note: 'The covered street ends here. Keep going under cover.' },
    { at: [121, -35.5, 93], name: 'Chong Yuet Ming Amenities Centre', note: 'Inside, escalators, stairs and a lift go up to 4/F.' },
    { b: MW, name: 'Meng Wah Complex', note: 'Theatre MWT3 is on this side. The guide allows about 15 minutes from the station.' }] },
  { id: 'library', name: 'Station to the Main Library', by: 'Department of Art History', url: 'https://arthistory.hku.hk/wp-content/uploads/2026/03/Direction-MTR-Exit-A-to-LE1.pdf', stops: [A2,
    { at: [-30, -61.2, 91], name: 'End of the covered street', note: 'Turn left here for the library.' },
    { b: LIB, name: 'Main Library, Old Wing', note: 'The way to the lecture hall is past the library entrance and one floor down.' },
    { b: EXT, name: 'Library Extension', note: 'Hui Pun Hing Lecture Hall (LE1) is in here. The guide allows about 10 minutes from the station.' }] },
  { id: 'heritage', name: 'Heritage hour', by: 'HKU Campus Tour (guided version suspended when we checked)', url: 'https://hku.hk/visit/planggg.php', stops: [
    { b: FPS, name: 'Fung Ping Shan Building', note: 'Once the Chinese library, now the old wing of the University Museum and Art Gallery.' },
    { b: HHY, name: 'Hung Hing Ying Building', note: 'Once the Students’ Union.' },
    { b: MB, name: 'Main Building', note: 'Opened in 1912. The oldest building of the university.' },
    { at: [180, -80, 95], name: 'Lily Pond', note: 'The statue of Sun Yat-sen sits by the water. It is not modelled yet.' },
    { b: ELIOT, name: 'Eliot Hall', note: 'One of the two old red-brick halls on the slope. May Hall is next to it.' }] },
  { id: 'alumni', name: 'The early years', by: 'HKU Alumni Day campus tour', url: 'https://alumnigiving.hku.hk/alumni-day-event/campus-tour/', stops: [
    { b: MB, name: 'Main Building', note: 'Two courtyards on each side of the great hall, and a clock tower above the porch.' },
    { b: HHY, name: 'Hung Hing Ying Building', note: 'Across the drive from the Main Building.' },
    { b: FPS, name: 'Fung Ping Shan Building', note: 'Red brick, on Bonham Road.' },
    { b: TCN, name: 'Tang Chi Ngong Building', note: 'Once the School of Chinese.' },
    { b: ELIOT, name: 'Eliot Hall and May Hall', note: 'The end of the walk.' }] },
  { id: 'west', name: 'From the waterworks to the old halls', by: 'Heritage Fiesta 2019 guided walk', url: 'https://hku.hk/visitors/heritagefiesta2019/guided-walking-tours.html', stops: [
    { b: VC, name: 'HKU Visitor Centre', note: 'Once staff quarters of the Elliot pumping station and filters.' },
    { b: HH, name: 'Run Run Shaw Heritage House', note: 'The second of the waterworks houses.' },
    { b: ELIOT, name: 'Eliot Hall', note: 'Right across campus from where you began.' },
    { b: MAY, name: 'May Hall', note: 'The original walk went on to the Lung Fu Shan Environmental Education Centre, which is off this map.' }] },
  { id: 'stepfree', stepFree: true, name: 'Step-free: station to library, Knowles and K.K. Leung', by: 'HKU Estates Office list of lifts and ramps', url: 'https://www.estates.hku.hk/campus-information/campus-accessibility/wheelchair-friendly-routes-hku-main-estate', stops: [A2,
    { at: [19, -99, 81], name: 'Main Library, G/F', note: 'The lift between the Old Wing and Hui Oi Chow Science Building joins the street to the G/F entrance.' },
    { b: KN, name: 'Knowles Building', note: 'Level from Sun Yat-sen Place.' },
    { b: KKL, name: 'K.K. Leung Building', note: 'Lifts go down to the Swire and T.T. Tsui side. Ramp B goes on to Chong Yuet Ming.' }] },
];
