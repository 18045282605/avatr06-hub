#!/usr/bin/env python3
"""Compose day-skin foreground elements over a background plate and capture via headless Chrome."""
import subprocess, pathlib, sys

BASE = pathlib.Path(__file__).resolve().parent
FONT = "file://" + str(pathlib.Path(__file__).resolve().parents[6] / "render/assets/fonts/saira-latin-standard-normal.woff2")

HTML = r'''<!doctype html>
<html><head><meta charset="utf-8"><style>
@font-face{font-family:Saira;src:url("__FONT__") format("woff2");font-weight:100 900;font-display:block;}
html,body{margin:0;padding:0;background:#000;overflow:hidden}
canvas{display:block;width:4032px;height:284px}
</style></head><body>
<canvas id="c" width="4032" height="284"></canvas>
<script>
const W=4032,H=284,TOP=48,BOT=236,HY=172;
const INK_MAIN='#181613';
const INK_PRIMARY='#0B1220';
const INK_SEC='#1E1C18';
const INK_LANE='#1F3348';
const INK_LANE_DASH='#4A6078';
const INK_LANE_OUTER='#5B6F85';
const GO='#0A6F5C';
const HAIR='#070C14';
const img=new Image();
img.onload=()=>{ document.fonts.ready.then(()=>{ requestAnimationFrame(draw); }); };
img.src='__BG__';

function draw(){
  const c=document.getElementById('c'), x=c.getContext('2d');
  x.imageSmoothingEnabled=false;
  x.drawImage(img,0,0);
  x.imageSmoothingEnabled=true;

  /* hairline y=172, 1px, gaps behind mode tag / ring / lane */
  x.fillStyle=HAIR;
  const segs=[[0,404],[604,1113],[1193,1250],[1654,4032]];
  for(const [a,b] of segs) x.fillRect(a,HY,b-a,1);

  /* ---- lane (T1-cruise): glow layer 404x100 @ (1250,122), then arrows ---- */
  const x0=1250, cxL=1452;
  const gc=document.createElement('canvas'); gc.width=404; gc.height=100;
  const g=gc.getContext('2d');
  // own-lane subtle fill (84 wide centered cx)
  let gr=g.createLinearGradient(0,0,0,100);
  gr.addColorStop(0,'rgba(31,51,72,0.045)');
  gr.addColorStop(0.5,'rgba(31,51,72,0.055)');
  gr.addColorStop(1,'rgba(31,51,72,0.020)');
  g.fillStyle=gr; g.fillRect(202-42,0,84,100);
  // recommended lane edges 2px solid
  g.strokeStyle=INK_LANE; g.lineWidth=2; g.lineCap='butt';
  g.beginPath(); g.moveTo(202-36,0); g.lineTo(202-36,100); g.moveTo(202+36,0); g.lineTo(202+36,100); g.stroke();
  // adjacent dashed 1.5px [10,10]
  g.strokeStyle=INK_LANE_DASH; g.lineWidth=1.5; g.setLineDash([10,10]);
  g.beginPath(); g.moveTo(202-108,0); g.lineTo(202-108,100); g.moveTo(202+108,0); g.lineTo(202+108,100); g.stroke();
  g.setLineDash([]);
  // outer lines 1.3px
  g.strokeStyle=INK_LANE_OUTER; g.lineWidth=1.3;
  g.beginPath(); g.moveTo(202-168,0); g.lineTo(202-168,100); g.moveTo(202+168,0); g.lineTo(202+168,100); g.stroke();
  // car triangle center (cx-11.5, 62) local -> global (1440.5,184)
  g.save(); g.translate(202-11.5,62);
  g.fillStyle='#14202E';
  g.beginPath(); g.moveTo(0,-13); g.lineTo(9.5,9); g.lineTo(0,4); g.lineTo(-9.5,9); g.closePath(); g.fill();
  g.restore();
  // four-side fade
  g.globalCompositeOperation='destination-in';
  let fx=g.createLinearGradient(0,0,404,0);
  fx.addColorStop(0,'rgba(0,0,0,0)'); fx.addColorStop(0.012,'rgba(0,0,0,1)');
  fx.addColorStop(0.988,'rgba(0,0,0,1)'); fx.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=fx; g.fillRect(0,0,404,100);
  let fy=g.createLinearGradient(0,0,0,100);
  fy.addColorStop(0,'rgba(0,0,0,0)'); fy.addColorStop(0.14,'rgba(0,0,0,1)');
  fy.addColorStop(0.78,'rgba(0,0,0,1)'); fy.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=fy; g.fillRect(0,0,404,100);
  g.globalCompositeOperation='source-over';
  x.drawImage(gc,x0,122);

  // arrows 5 lanes, center cx + k*72, arrow 38x64 @ y108 (drawn per lane.js path)
  x.save();
  x.lineCap='round'; x.lineJoin='round'; x.lineWidth=2;
  for(let k=-2;k<=2;k++){
    const own=(k===0);
    const ax=cxL+k*72-19, ay=108, aw=38, ah=64;
    const cx=ax+aw/2, top=ay+8, bottom=ay+ah-8, kk=aw/44;
    x.strokeStyle=own?INK_LANE:INK_LANE_DASH;
    x.beginPath();
    x.moveTo(cx,bottom); x.lineTo(cx,top+8);
    x.moveTo(cx,top); x.lineTo(cx-7*kk,top+10);
    x.moveTo(cx,top); x.lineTo(cx+7*kk,top+10);
    x.stroke();
  }
  x.restore();

  /* ---- traffic light ring cx=1153, cy=172 ---- */
  const rc=1153, ry=172, rr=36;
  const rad=Math.PI/180, a0=-78*rad, sweep=336*rad;
  x.save(); x.lineCap='butt';
  x.beginPath(); x.arc(rc,ry,rr,a0,a0+sweep);
  x.lineWidth=3.6; x.strokeStyle=INK_LANE_OUTER; x.stroke();
  x.beginPath(); x.arc(rc,ry,rr,a0,a0+sweep*(6/9));
  x.lineWidth=4.5; x.strokeStyle=GO; x.stroke();
  x.restore();

  /* ---- text helpers ---- */
  function txt(s, cx, base, size, weight, color, family, track){
    x.save();
    x.font=`${weight} ${size}px ${family}`;
    x.textAlign='center'; x.textBaseline='alphabetic';
    x.fillStyle=color;
    x.letterSpacing=(track||0)+'px';
    x.fillText(s,cx,base);
    x.restore();
  }
  const CJK='"Noto Sans CJK SC","Noto Sans SC",sans-serif';
  const SAIRA='Saira,sans-serif';

  // ring number 6 (Saira 42/500, centered on ring, baseline cy+14)
  txt('6',rc,ry+14,42,500,INK_PRIMARY,SAIRA,0);
  // ring labels
  txt('绿灯',rc,130,30,400,GO,CJK,30*0.20);
  txt('前方路口',rc,232,30,400,INK_SEC,CJK,30*0.20);

  // mode tag: zh 36/500 @ cx504 baseline 172; en 16/500 @ cx504 baseline 204
  txt('舒适',504,172,36,500,INK_MAIN,CJK,36*0.16);
  txt('COMFORT',504,204,16,500,INK_SEC,SAIRA,16*0.42);

  document.title='done';
}
</script></body></html>'''


def build(tag, bg):
    html = HTML.replace("__FONT__", FONT).replace("__BG__", f"file://{BASE}/{bg}")
    hp = BASE / f"compose_{tag}.html"
    hp.write_text(html, encoding="utf-8")
    out = BASE / f"final_{tag}.png"
    cmd = [
        "/opt/google/chrome/chrome", "--headless=new", "--no-sandbox", "--disable-gpu",
        "--hide-scrollbars", "--force-device-scale-factor=1", "--force-color-profile=srgb",
        "--window-size=4032,284", "--virtual-time-budget=5000",
        f"--screenshot={out}", f"file://{hp}",
    ]
    r = subprocess.run(cmd, capture_output=True, text=True)
    print(tag, r.returncode, r.stdout.strip()[-120:], r.stderr.strip()[-160:])
    return out


if __name__ == "__main__":
    build("A", "bgA.png")
    build("B", "bgB.png")
