import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GIFT_PHOTOS, GIFT_PAGE_SIZE } from '../../src/modules/google-forms/gift-photos.js';
test('catálogo: seis presentes iniciais, fotografia temática única por item e fontes registradas',()=>{
 const cfg=JSON.parse(readFileSync(new URL('../../data/google-forms.json',import.meta.url),'utf8'));
 const sources=JSON.parse(readFileSync(new URL('../../assets/images/fontes-presentes.json',import.meta.url),'utf8'));
 assert.equal(GIFT_PAGE_SIZE,6);
 assert.equal(Object.keys(GIFT_PHOTOS).length,30);
 assert.equal(new Set(Object.values(GIFT_PHOTOS)).size,30);
 for(const g of cfg.catalog){ const source=sources.find(s=>s.id===g.id); assert.equal(GIFT_PHOTOS[g.id],source.photoId); assert.ok(source.source.endsWith(`-${source.photoId}/`)); }
});
