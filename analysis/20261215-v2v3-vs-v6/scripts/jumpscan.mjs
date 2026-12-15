import { spawn } from 'node:child_process';
const W=4032,H=284,src=process.argv[2];
const p=spawn('ffmpeg',['-v','error','-i',src,'-vf','scale=in_color_matrix=bt709:in_range=tv:out_range=full,format=rgb24','-f','rawvideo','-pix_fmt','rgb24','-'],{stdio:['ignore','pipe','inherit']});
const fb=W*H*3;let carry=Buffer.alloc(0),idx=0,prev=null;
const jumps=[];let maxD=0,maxAt=0,sumD=0,n=0;const means=[];
for await (const c of p.stdout){carry=carry.length?Buffer.concat([carry,c]):c;
 while(carry.length>=fb){const f=carry.subarray(0,fb);carry=carry.subarray(fb);
  let s=0;for(let i=0;i<fb;i+=3)s+=0.2126*f[i]+0.7152*f[i+1]+0.0722*f[i+2];
  const m=s/(W*H);means.push(m);
  if(prev!==null){const d=Math.abs(m-prev);sumD+=d;n++;if(d>maxD){maxD=d;maxAt=idx;}if(d>1.0)jumps.push([idx,+m.toFixed(2),+d.toFixed(2)]);}
  prev=m;idx++;}}
const big=jumps.filter(j=>j[2]>2.0);
console.log(JSON.stringify({src:src.split('/').pop(),frames:idx,meanLumaAvg:+(means.reduce((a,b)=>a+b,0)/means.length).toFixed(2),meanLumaMax:+Math.max(...means).toFixed(2),meanLumaMin:+Math.min(...means).toFixed(2),avgFrameDelta:+(sumD/n).toFixed(4),maxFrameDelta:+maxD.toFixed(2),maxFrameDeltaAt:maxAt,jumpsOver1:jumps.length,jumpsOver2:big.length,jumpRanges:big.length?[[big[0][0],big[big.length-1][0]]]:[],sample:big.slice(0,8)}));
