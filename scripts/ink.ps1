param(
  [Parameter(Mandatory=$true)][string]$Path,
  [int]$X0=0,[int]$Y0=0,[int]$X1=4031,[int]$Y1=283,
  [int]$InkThresh=40
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing
$code = @"
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Text;

public class Ink {
    public int W,H; public byte[] R,G,B;
    public Ink(string path){
        Bitmap bmp=new Bitmap(path); W=bmp.Width; H=bmp.Height;
        R=new byte[W*H];G=new byte[W*H];B=new byte[W*H];
        var d=bmp.LockBits(new Rectangle(0,0,W,H),ImageLockMode.ReadOnly,PixelFormat.Format24bppRgb);
        int stride=d.Stride; byte[] buf=new byte[stride*H];
        System.Runtime.InteropServices.Marshal.Copy(d.Scan0,buf,0,buf.Length);
        for(int y=0;y<H;y++)for(int x=0;x<W;x++){int i=y*stride+x*3;int p=y*W+x;B[p]=buf[i];G[p]=buf[i+1];R[p]=buf[i+2];}
        bmp.UnlockBits(d); bmp.Dispose();
    }
    public int Lum(int x,int y){int p=y*W+x;return (R[p]*299+G[p]*587+B[p]*114)/1000;}
    public string Box(int x0,int y0,int x1,int y1,int th){
        int minx=99999,miny=99999,maxx=-1,maxy=-1,cnt=0;
        for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){
            if(Lum(x,y)>th){cnt++; if(x<minx)minx=x; if(x>maxx)maxx=x; if(y<miny)miny=y; if(y>maxy)maxy=y;}
        }
        if(cnt==0) return "empty";
        return String.Format("box x {0}..{1} (w={2}) y {3}..{4} (h={5}) ink={6}",minx,maxx,maxx-minx+1,miny,maxy,maxy-miny+1,cnt);
    }
    public string Rows(int x0,int y0,int x1,int y1,int th,int minCount){
        StringBuilder sb=new StringBuilder();
        for(int y=y0;y<=y1;y++){int c=0;for(int x=x0;x<=x1;x++)if(Lum(x,y)>th)c++;if(c>=minCount)sb.AppendFormat("y={0} {1}\n",y,c);}
        return sb.ToString();
    }
    public string Cols(int x0,int y0,int x1,int y1,int th,int minCount){
        StringBuilder sb=new StringBuilder();
        for(int x=x0;x<=x1;x++){int c=0;for(int y=y0;y<=y1;y++)if(Lum(x,y)>th)c++;if(c>=minCount)sb.AppendFormat("x={0} {1}\n",x,c);}
        return sb.ToString();
    }
}
"@
Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing
$img=New-Object Ink($Path)
"== $Path region ($X0,$Y0)-($X1,$Y1) thresh=$InkThresh =="
"BBOX: $($img.Box($X0,$Y0,$X1,$Y1,$InkThresh))"
"== rows =="
$img.Rows($X0,$Y0,$X1,$Y1,$InkThresh,2)
"== cols =="
$img.Cols($X0,$Y0,$X1,$Y1,$InkThresh,2)
