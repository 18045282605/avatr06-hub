param(
  [Parameter(Mandatory=$true)][string]$Path,
  [string]$Label = ""
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$code = @"
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Text;

public class Scan {
    public int W,H; public byte[] R,G,B;
    public Scan(string path){
        Bitmap bmp=new Bitmap(path); W=bmp.Width; H=bmp.Height;
        R=new byte[W*H];G=new byte[W*H];B=new byte[W*H];
        var d=bmp.LockBits(new Rectangle(0,0,W,H),ImageLockMode.ReadOnly,PixelFormat.Format24bppRgb);
        int stride=d.Stride; byte[] buf=new byte[stride*H];
        System.Runtime.InteropServices.Marshal.Copy(d.Scan0,buf,0,buf.Length);
        for(int y=0;y<H;y++)for(int x=0;x<W;x++){int i=y*stride+x*3;int p=y*W+x;B[p]=buf[i];G[p]=buf[i+1];R[p]=buf[i+2];}
        bmp.UnlockBits(d); bmp.Dispose();
    }
    public int Lum(int x,int y){int p=y*W+x;return (R[p]*299+G[p]*587+B[p]*114)/1000;}
    // 面板列跨度：列内亮于 th 的像素 >= minCount 视为面板
    public string PanelSpans(int th,int minCount){
        StringBuilder sb=new StringBuilder(); bool on=false; int s=-1;
        for(int x=0;x<W;x++){
            int c=0; for(int y=0;y<H;y++) if(Lum(x,y)>th) c++;
            bool cur = c>=minCount;
            if(cur&&!on){on=true;s=x;} else if(!cur&&on){on=false;sb.AppendFormat("PANEL_X {0}..{1} W={2}\n",s,x-1,x-s);}
        }
        if(on) sb.AppendFormat("PANEL_X {0}..{1} W={2}\n",s,W-1,W-s);
        return sb.ToString();
    }
    public string PanelRows(int x,int th,int minCount){
        StringBuilder sb=new StringBuilder(); bool on=false; int s=-1;
        for(int y=0;y<H;y++){
            int c=0; for(int xx=Math.Max(0,x-2);xx<=Math.Min(W-1,x+2);xx++) if(Lum(xx,y)>th) c++;
            bool cur=c>=minCount;
            if(cur&&!on){on=true;s=y;} else if(!cur&&on){on=false;sb.AppendFormat("PANEL_Y {0}..{1} H={2}\n",s,y-1,y-s);}
        }
        if(on) sb.AppendFormat("PANEL_Y {0}..{1} H={2}\n",s,H-1,H-s);
        return sb.ToString();
    }
    // content groups: cluster ink columns, split when a gap >= minGap
    public string ContentGroups(int th,int minInk,int minGap){
        var ink=new bool[W];
        for(int x=0;x<W;x++){ int c=0; for(int y=0;y<H;y++) if(Lum(x,y)>th) c++; ink[x]=c>=minInk; }
        StringBuilder sb=new StringBuilder();
        int i=0; int g=0;
        while(i<W){
            while(i<W && !ink[i]) i++;
            if(i>=W) break;
            int s=i;
            while(i<W){
                if(ink[i]){ i++; continue; }
                int j=i; while(j<W && !ink[j]) j++;
                if(j<W && (j-i)<minGap){ i=j; continue; }
                break;
            }
            int e=i-1; while(e>s && !ink[e]) e--;
            g++;
            sb.AppendFormat("GROUP {0} x {1}..{2} W={3}\n", g, s, e, e-s+1);
        }
        return sb.ToString();
    }
    public string InkBands(int x0,int x1,int th,int minCount,int gapRows){
        StringBuilder sb=new StringBuilder(); bool on=false; int s=-1,last=-1;
        for(int y=0;y<H;y++){
            int c=0; for(int x=x0;x<=x1&&x<W;x++) if(Lum(x,y)>th) c++;
            bool cur=c>=minCount;
            if(cur){ if(!on){on=true;s=y;} last=y; }
            else if(on && y-last>gapRows){ on=false; sb.AppendFormat("BAND y {0}..{1} H={2}\n",s,last,last-s+1); }
        }
        if(on) sb.AppendFormat("BAND y {0}..{1} H={2}\n",s,last,last-s+1);
        return sb.ToString();
    }
    public string BoxOf(int x0,int y0,int x1,int y1,int th){
        int minx=99999,miny=99999,maxx=-1,maxy=-1;
        for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++) if(Lum(x,y)>th){if(x<minx)minx=x;if(x>maxx)maxx=x;if(y<miny)miny=y;if(y>maxy)maxy=y;}
        if(maxx<0) return "EMPTY";
        return String.Format("{0},{1},{2},{3}",minx,miny,maxx,maxy);
    }
}
"@
Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing
$s = New-Object Scan($Path)

"== SCAN $Label $Path ($($s.W)x$($s.H)) =="
"--- panel ---"
$s.PanelSpans(3,60)
$s.PanelRows(2016,3,3)
# 圆角半径：左下角弧线逐行找面板最左像素，按圆心(r,H-r)反解 r 取中位数
$bmp = [System.Drawing.Bitmap]::FromFile($Path)
$rs = New-Object System.Collections.Generic.List[double]
for ($y = 234; $y -lt 283; $y++) {
  $fx = -1
  for ($x = 0; $x -lt 90; $x++) {
    $c = $bmp.GetPixel($x, $y)
    if ((($c.R * 299 + $c.G * 587 + $c.B * 114) / 1000) -gt 3) { $fx = $x; break }
  }
  if ($fx -lt 0) { continue }
  $px = $fx + 0.5; $py = $y + 0.5 - 284
  $A = $py - $px; $Bc = $px * $px + $py * $py; $disc = $A * $A - $Bc
  if ($disc -le 0) { continue }
  $r = -$A + [Math]::Sqrt($disc)
  if ($r -gt 5 -and $r -lt 120) { $rs.Add($r) }
}
$bmp.Dispose()
if ($rs.Count -gt 0) {
  $rs.Sort()
  $med = $rs[[int]($rs.Count / 2)]
  "RADIUS_FIT r={0:F2} (min={1:F2}, max={2:F2}, n={3})" -f $med, $rs[0], $rs[$rs.Count-1], $rs.Count
} else { "RADIUS_FIT no-arc" }
"--- content groups (ink>40, >=2px/col, gap>=120) ---"
$s.ContentGroups(40,2,120)
"--- text bands per element ---"
$regions = @(
  @{n="ring";       x0=136; y0=102; x1=216; y1=182},
  @{n="speed";      x0=252; y0=100; x1=351; y1=210},
  @{n="unit";       x0=368; y0=150; x1=455; y1=210},
  @{n="modeLabel";  x0=735; y0=100; x1=836; y1=160},
  @{n="modeValue";  x0=735; y0=160; x1=758; y1=200},
  @{n="clock";      x0=1465;y0=90;  x1=1841;y1=210},
  @{n="weekday";    x0=2067;y0=115; x1=2126;y1=160},
  @{n="temp";       x0=2067;y0=160; x1=2126;y1=200},
  @{n="title";      x0=2805;y0=110; x1=3037;y1=167},
  @{n="subtitle";   x0=2805;y0=168; x1=3037;y1=205},
  @{n="wave";       x0=3385;y0=100; x1=3588;y1=205}
)
foreach($r in $regions){
  $box = $s.BoxOf($r.x0,$r.y0,$r.x1,$r.y1,40)
  if($box -ne "EMPTY"){
    $p=$box.Split(',')
    "{0,-10} L={1} T={2} R={3} B={4} W={5} H={6}" -f $r.n,$p[0],$p[1],$p[2],$p[3],([int]$p[2]-[int]$p[0]+1),([int]$p[3]-[int]$p[1]+1)
  } else { "{0,-10} EMPTY" -f $r.n }
}
