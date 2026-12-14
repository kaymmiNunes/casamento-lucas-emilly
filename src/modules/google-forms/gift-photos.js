/** Fotografias aprovadas; referências em assets/images/fontes-presentes.json. */
export const GIFT_PHOTOS = Object.freeze({
  "P01": 7674572,
  "P02": 40511466,
  "P03": 26545818,
  "P04": "assets/images/presentes/p04-cliente.webp",
  "P05": 16545926,
  "P06": 8937258,
  "P07": 12689255,
  "P08": 29461935,
  "P09": "assets/images/presentes/p09-cliente.webp",
  "P10": 8640347,
  "P11": 10096462,
  "P12": 12285885,
  "P13": 6430745,
  "P14": 7055754,
  "P15": 12440893,
  "P16": 13806231,
  "P17": 8251757,
  "P18": "assets/images/presentes/p18-cliente.webp",
  "P19": 12167649,
  "P20": 7705328,
  "P21": 19045887,
  "P22": 4004058,
  "P23": 17746294,
  "P24": 26607885,
  "P25": 7622607,
  "P26": 7365407,
  "P27": 9070110,
  "P28": 7991386,
  "P29": 27927611,
  "P30": 6962219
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
