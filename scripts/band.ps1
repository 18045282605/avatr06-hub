param(
  [Parameter(Mandatory=$true)][string]$Path,
  [int]$Y0 = 210,
  [int]$Y1 = 240
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$code = @"
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Text;

public class Band {
    public int W,H; public byte[] R,G,B;
    public Band(string path){
        Bitmap bmp=new Bitmap(path); W=bmp.Width; H=bmp.Height;
        R=new byte[W*H]; G=new byte[W*H]; B=new byte[W*H];
        var d=bmp.LockBits(new Rectangle(0,0,W,H),ImageLockMode.ReadOnly,PixelFormat.Format24bppRgb);
        int stride=d.Stride; byte[] buf=new byte[stride*H];
        System.Runtime.InteropServices.Marshal.Copy(d.Scan0,buf,0,buf.Length);
        for(int y=0;y<H;y++)for(int x=0;x<W;x++){int i=y*stride+x*3;int p=y*W+x;B[p]=buf[i];G[p]=buf[i+1];R[p]=buf[i+2];}
        bmp.UnlockBits(d); bmp.Dispose();
    }
    public double[] ColMean(int y0,int y1){
        double[] m=new double[W]; int n=y1-y0+1;
        for(int x=0;x<W;x++){ double s=0; for(int y=y0;y<=y1;y++){ int p=y*W+x; s+=(R[p]*299+G[p]*587+B[p]*114)/1000.0; } m[x]=s/n; }
        return m;
    }
    public string Steps(int y0,int y1,double th){
        double[] m=ColMean(y0,y1); StringBuilder sb=new StringBuilder();
        for(int x=1;x<W;x++){ double d=m[x]-m[x-1]; if(Math.Abs(d)>=th) sb.AppendFormat("x={0} d={1:F2} before={2:F2} after={3:F2}\n",x,d,m[x-1],m[x]); }
        return sb.ToString();
    }
    public string RgbAt(int x,int y){ int p=y*W+x; return String.Format("({0},{1},{2})",R[p],G[p],B[p]); }
}
"@
Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing
$img=New-Object Band($Path)
"== band y=$Y0..$Y1 steps >=0.15 =="
$img.Steps($Y0,$Y1,0.15)
"== key rgb =="
foreach($x in @(0,2,4,6,8,10,12,16,20,30,40,60,68,80,100,200,400,800,1200,1400,1600,1630,1650,1666,1667,1700,1800,1900,2000,2100,2200,2300,2340,2390,2400,2500,2600,2700,2760,2800,2860,2900,3000,3200,3400,3600,3800,3900,3964,3980,4000,4010,4020,4030,4031)){ if($x -lt $img.W){ "$x : $($img.RgbAt($x,225))" } }
