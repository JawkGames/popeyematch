import test from 'node:test';import assert from 'node:assert/strict';
const storage=new Map;globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v))};
const E=await import('../js/economy.js');
test('coins or explicitly earned ad progress unlock costumes, no negative balances',()=>{
 E.wallet.coins=600;assert.equal(E.buySuit('captain'),true);assert.equal(E.wallet.coins,240);assert.equal(E.wallet.suit,'captain');assert.equal(E.buySuit('fisher'),false);
 assert.equal(E.watchSuit('fisher'),true);assert.equal(E.watchSuit('fisher'),true);assert.equal(E.own('fisher'),false);assert.equal(E.watchSuit('fisher'),true);assert.equal(E.own('fisher'),true);
 assert.equal(E.watchSuit('fisher'),false);assert.equal(E.equip('sailor'),true);
});
test('rank caps, resource spending, and daily chest limit',()=>{
 E.wallet.coins=1000;assert.ok(E.buySkill('moves'));assert.equal(E.startingMoves(),1);
 for(let i=0;i<6;i++)assert.ok(E.watchSkill('moves'));assert.equal(E.startingMoves(),3);assert.equal(E.watchSkill('moves'),false);
 for(let i=0;i<E.CHEST_LIMIT;i++)assert.equal(E.claimAdChest('x'),true);assert.equal(E.claimAdChest('x'),false);assert.equal(E.claimAdChest('y'),true);
 for(let i=0;i<6;i++)assert.ok(E.watchSkill('starter'));assert.deepEqual(E.freeStartBoosts(),{punch:1,row:1});assert.notEqual(E.freeStartBoosts(),E.freeStartBoosts());
 assert.ok(Number.isInteger(E.wallet.coins));assert.ok(storage.has('match.economy'));
});
