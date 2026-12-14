import test from 'node:test';
import assert from 'node:assert/strict';
import { useLightEnvelope } from '../../src/utils/motion.js';

test('abertura leve em telas pequenas, touch e dispositivos de baixa capacidade', () => {
  const originalWidth = Object.getOwnPropertyDescriptor(globalThis, 'innerWidth');
  const originalMatch = Object.getOwnPropertyDescriptor(globalThis, 'matchMedia');
  try {
    Object.defineProperty(globalThis, 'innerWidth', {value:390, configurable:true});
    Object.defineProperty(globalThis, 'matchMedia', {value:()=>({matches:false}), configurable:true});
    assert.equal(useLightEnvelope(), true);
    Object.defineProperty(globalThis, 'innerWidth', {value:1366, configurable:true});
    Object.defineProperty(globalThis, 'matchMedia', {value:()=>({matches:true}), configurable:true});
    assert.equal(useLightEnvelope(), true);
    Object.defineProperty(globalThis, 'matchMedia', {value:()=>({matches:false}), configurable:true});
    assert.equal(useLightEnvelope(), false);
  } finally {
    if (originalWidth) Object.defineProperty(globalThis, 'innerWidth',originalWidth); else delete globalThis.innerWidth;
    if (originalMatch) Object.defineProperty(globalThis, 'matchMedia',originalMatch); else delete globalThis.matchMedia;
  }
});
