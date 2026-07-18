import test from "node:test";
import assert from "node:assert/strict";

const defaults={amplification:4,neutralZone:1,maxIncreaseRate:.05,maxDecreaseRate:.05,maximumFinalRate:.2,minimumPrice:100};
function settle(previousPrice,previousScore,currentScore,eventRate=0,s=defaults){
  const delta=currentScore-previousScore;
  const amplified=Math.abs(delta)<=s.neutralZone?0:Math.max(-100,Math.min(100,delta*s.amplification));
  const performance=amplified>=0?amplified/100*s.maxIncreaseRate:-Math.abs(amplified)/100*s.maxDecreaseRate;
  const rate=Math.max(-s.maximumFinalRate,Math.min(s.maximumFinalRate,performance+eventRate));
  return {delta,amplified,rate,price:Math.max(s.minimumPrice,Math.round(previousPrice*(1+rate)))};
}

test("neutral zone does not move price",()=>assert.deepEqual(settle(10000,40,41),{delta:1,amplified:0,rate:0,price:10000}));
test("positive delta is amplified",()=>assert.equal(settle(10000,40,45).amplified,20));
test("negative delta is amplified",()=>assert.equal(settle(10000,40,30).amplified,-40));
test("amplified score is clamped",()=>{assert.equal(settle(10000,0,30).amplified,100);assert.equal(settle(10000,0,-30).amplified,-100)});
test("performance rate respects five percent caps",()=>{assert.equal(settle(10000,0,100).rate,.05);assert.equal(settle(10000,0,-100).rate,-.05)});
test("event combined rate respects final cap",()=>assert.equal(settle(10000,0,100,.5).rate,.2));
test("minimum price is enforced",()=>assert.equal(settle(100,0,-100,-.2).price,100));
test("changing amplification changes rate",()=>assert.notEqual(settle(10000,0,5).rate,settle(10000,0,5,0,{...defaults,amplification:2}).rate));
