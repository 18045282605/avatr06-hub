param(
  [Parameter(Mandatory=$true)][string]$Path
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing
$code = @"
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Text;

public class Grad {
    public int W,H; public double[] L;
    public Grad(string path){
        Bitmap bmp=new Bitmap(path); W=bmp.Width; H=bmp.Height; L=new double[W*H];
        var d=bmp.LockBits(new Rectangle(0,0,W,H),ImageLockMode.ReadOnly,PixelFormat.Format24bppRgb);
        int stride=d.Stride; byte[] buf=new byte[stride*H];
        System.Runtime.InteropServices.Marshal.Copy(d.Scan0,buf,0,buf.Length);
        for(int y=0;y<H;y++)for(int x=0;x<W;x++){int i=y*stride+x*3;int p=y*W+x;L[p]=(buf[i+2]*299+buf[i+1]*587+buf[i]*114)/1000.0;}
        bmp.UnlockBits(d); bmp.Dispose();
    }
    // strongest vertical gradient (dy) at column x, searching y in [y0,y1]
    public string TopEdge(int x,int y0,int y1){
        double best=-1; int by=-1;
        for(int y=y0;y<y1;y++){ double g=Math.Abs(L[(y+1)*W+x]-L[y*W+x]); if(g>best){best=g;by=y;} }
        return String.Format("x={0} edgeY={1} grad={2:F2} above={3:F2} below={4:F2}",x,by,best,L[(by)*W+x],L[(by+1)*W+x]);
    }
    public string LeftEdge(int y,int x0,int x1){
        double best=-1; int bx=-1;
        for(int x=x0;x<x1;x++){ double g=Math.Abs(L[y*W+x+1]-L[y*W+x]); if(g>best){best=g;bx=x;} }
        return String.Format("y={0} edgeX={1} grad={2:F2} left={3:F2} right={4:F2}",y,bx,best,L[y*W+bx],L[y*W+bx+1]);
    }
    public string BottomEdge(int x,int y0,int y1){
        double best=-1; int by=-1;
        for(int y=y0;y<y1;y++){ double g=Math.Abs(L[(y+1)*W+x]-L[y*W+x]); if(g>best){best=g;by=y;} }
        return String.Format("x={0} edgeY={1} grad={2:F2}",x,by,best);
    }
    public string RightEdge(int y,int x0,int x1){
        double best=-1; int bx=-1;
        for(int x=x0;x<x1;x++){ double g=Math.Abs(L[y*W+x+1]-L[y*W+x]); if(g>best){best=g;bx=x;} }
        return String.Format("y={0} edgeX={1} grad={2:F2}",y,bx,best);
    }
}
"@
Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing
$img=New-Object Grad($Path)
"== top edge (max dy) by column =="
foreach($x in @(0,2,4,6,8,10,12,14,16,18,20,22,24,26,28,30,34,38,42,46,50,55,60,70,80,100,200,500,1000,1500,2016,2500,3000,3500,3900,3950,3970,3980,3990,4000,4010,4020,4031)){ if($x -lt $img.W){ $img.TopEdge($x,0,60) } }
"== left edge (max dx) by row =="
foreach($y in @(0,5,10,15,20,25,30,35,40,45,50,55,60,70,80,100,142,200,240,255,260,265,270,275,280,283)){ $img.LeftEdge($y,0,90) }
"== bottom edge (max dy) by column =="
foreach($x in @(0,5,10,15,20,25,30,40,60,100,500,2016,3500,4000,4020,4031)){ $img.BottomEdge($x,230,283) }
"== right edge (max dx) by row =="
foreach($y in @(0,10,20,30,40,50,60,80,142,220,240,260,270,275,280,283)){ $img.RightEdge($y,3940,4031) }
