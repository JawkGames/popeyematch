import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {levelData} from '../js/levels.js';
import {validateWitness} from '../js/endless.js';
test('preserve first 240 calibrated layouts/moves/goals/stars byte for byte',()=>{
 const digest=createHash('sha256').update(JSON.stringify(Array.from({length:240},(_,i)=>levelData(i+1)))).digest('hex');
 assert.equal(digest,readFileSync(new URL('original-levels.sha256',import.meta.url),'utf8').trim())
});
test('new endless stages certify a real normal-swap win with exact starting seed',()=>{
 const stages=[...Array.from({length:45},(_,i)=>241+i),300,480,1000,10000,1000000,4294967297];
 const maps=new Set();
 for(const n of stages){const L=levelData(n);assert.equal(L.n,n);assert.ok(validateWitness(L),'stage '+n);assert.ok(L.moves>=L.witness.length);maps.add(L.map.join('|'));assert.equal(levelData(n).seed,L.seed)}
 assert.ok(maps.size>=20,'layout variety '+maps.size);
});
