import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { GIFT_PHOTOS, GIFT_PAGE_SIZE, giftPhotoUrl, isClientPhoto } from '../../src/modules/google-forms/gift-photos.js';
test('catálogo: 30 fotografias aprovadas e seis presentes iniciais',()=>{
 const cfg=JSON.parse(readFileSync(new URL('../../data/google-forms.json',import.meta.url),'utf8'));
 const sources=JSON.parse(readFileSync(new URL('../../assets/images/fontes-presentes.json',import.meta.url),'utf8'));
 assert.equal(GIFT_PAGE_SIZE,6);
 assert.equal(Object.keys(GIFT_PHOTOS).length,30);
 assert.equal(new Set(Object.values(GIFT_PHOTOS)).size,30);
 assert.equal(sources.filter(s=>s.provider==='Pexels').length,27);
 assert.deepEqual(Object.keys(GIFT_PHOTOS).filter(isClientPhoto),['P04','P09','P18']);
 for(const g of cfg.catalog){
  const source=sources.find(s=>s.id===g.id); assert.ok(source); assert.equal(giftPhotoUrl(g.id),source.imageUrl);
  if(isClientPhoto(g.id)){assert.ok(existsSync(new URL('../../'+source.imageUrl,import.meta.url)));}
  else {assert.equal(GIFT_PHOTOS[g.id],source.photoId);assert.ok(source.source.endsWith(`-${source.photoId}/`));}
 }
});
