/* Timing engine. build.py takes the block from "estimated timing" up to the
   sketch-helpers marker, swaps in the real narration timings (NARR), and
   places it after the module data. */

/* estimated timing: 150 words per minute, short pause per line, hold at scene ends */
const caps=[],sc=SCENES.map(()=>({start:0,end:0,caps:[]}));
let t=0.6;
CAPS.forEach(([s,txt],i)=>{
  if(i>0&&CAPS[i-1][0]!==s){t+=0.9;}
  if(!sc[s].caps.length)sc[s].start=i===0?0:t-0.3;
  const d=txt.split(/\s+/).length/2.5+0.35;
  caps.push({s,txt,start:t,end:t+d});sc[s].caps.push(caps.length-1);t+=d;
});
sc.forEach((o,i)=>{o.end=i<sc.length-1?sc[i+1].start:t+5;});
const EST=caps.map(c=>[c.start,c.end]),EST_TOTAL=sc[sc.length-1].end;
const NARR={src:'narration.mp3',caps:[[0.5, 4.32], [4.67, 8.89], [10.14, 14.24], [14.59, 18.56], [18.91, 22.81], [23.16, 30.82], [32.07, 35.72], [36.97, 41.77], [42.12, 47.83], [49.08, 52.28], [52.63, 55.83], [56.18, 62.29], [62.64, 66.84], [68.09, 75.6], [76.85, 81.35], [81.7, 86.35], [86.7, 91.88], [92.23, 96.44], [97.69, 101.93], [103.18, 108.13], [108.48, 112.28], [112.63, 116.77], [117.12, 119.53], [119.88, 122.65], [123.9, 131.71], [132.06, 134.6], [134.95, 136.48], [136.83, 140.12], [140.47, 144.14], [144.49, 149.18], [150.43, 154.78], [155.13, 159.04], [159.39, 162.89], [163.24, 167.12], [168.37, 171.36], [171.71, 174.61], [174.96, 177.54], [177.89, 179.87]],total:182.22};
let TOTAL=EST_TOTAL,k=1;
function setTimes(arr,total){
  caps.forEach((c,i)=>{c.start=arr[i][0];c.end=arr[i][1];});
  sc.forEach((o,i)=>{o.start=i?caps[o.caps[0]].start-0.3:0;});
  sc.forEach((o,i)=>{o.end=i<sc.length-1?sc[i+1].start:total;});
  TOTAL=total;
}

/* ---------- sketch helpers live in helpers.js and draw_helpers.js ---------- */
