// config.js: the few things you will want to change yourself.
export const CONFIG = {
  name: 'University Street',                       // working title: change it here and it changes everywhere
  tagline: 'An unofficial walk around the HKU campus',
  start: { exit: 'A2', facing: null },             // the station exit you begin at; facing: degrees from north, or null to look along the walkway
  // "Report something wrong". Make a Google Form with four short-answer questions, choose "Get pre-filled link", and copy the
  // address and the four entry numbers here (README, "Reports"). Until then reports are kept in the browser and can be copied.
  report: { form: '', fields: { place: '', what: '', where: '', view: '' } },
  version: '0.1',
};
