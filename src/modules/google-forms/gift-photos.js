/** Fotografias temáticas selecionadas; referências em assets/images/fontes-presentes.json. */
export const GIFT_PHOTOS = Object.freeze({
  "S01": 4218546,
  "S02": 13188972,
  "S03": 5698323,
  "S04": 19231109,
  "S05": 8553931,
  "S06": 7622607,
  "S07": 30020292,
  "S08": 7235532,
  "S09": 7365407,
  "S10": 9070110,
  "S11": 27927611,
  "S12": 6962219,
  "S13": 5710564,
  "S14": 18812916,
  "S15": 5245937,
  "S16": 7047305,
  "S17": 7991386,
  "S18": 4853936,
  "S19": 17746294,
  "S20": 8350925,
  "S21": 6963888,
  "S22": 19045887,
  "S23": 4004058,
  "S24": 26607885,
  "S25": 7886609,
  "S26": 8471717,
  "S27": 16545926,
  "S28": 12285885,
  "S29": 6962992,
  "S30": 7235565
});
export const GIFT_PAGE_SIZE = 6;
/** @param {string} id */
export function giftPhotoUrl(id) {
  const photo = GIFT_PHOTOS[id];
  if (typeof photo === 'string') return photo;
  return photo ? `https://images.pexels.com/photos/${photo}/pexels-photo-${photo}.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=960&h=540` : '';
}
/** @param {string} id */
export function isClientPhoto(id) { return typeof GIFT_PHOTOS[id] === 'string'; }
