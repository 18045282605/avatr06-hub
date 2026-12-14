param(
  [Parameter(Mandatory=$true)][string]$Path,
  [int]$X0=0,[int]$Y0=0,[int]$X1=4031,[int]$Y1=283
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing
$code = @"
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Text;
using System.Collections.Generic;

public class Sampler {
    public int W,H; public byte[] R,G,B;
    public Sampler(string path){
        Bitmap bmp=new Bitmap(path); W=bmp.Width; H=bmp.Height;
        R=new byte[W*H];G=new byte[W*H];B=new byte[W*H];
        var d=bmp.LockBits(new Rectangle(0,0,W,H),ImageLockMode.ReadOnly,PixelFormat.Format24bppRgb);
        int stride=d.Stride; byte[] buf=new byte[stride*H];
        System.Runtime.InteropServices.Marshal.Copy(d.Scan0,buf,0,buf.Length);
        for(int y=0;y<H;y++)for(int x=0;x<W;x++){int i=y*stride+x*3;int p=y*W+x;B[p]=buf[i];G[p]=buf[i+1];R[p]=buf[i+2];}
        bmp.UnlockBits(d); bmp.Dispose();
    }
    public string TopColors(int x0,int y0,int x1,int y1,int n){
        var dict=new Dictionary<int,int>();
        for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){int p=y*W+x;int k=(R[p]<<16)|(G[p]<<8)|B[p];int c;dict.TryGetValue(k,out c);dict[k]=c+1;}
        var list=new List<KeyValuePair<int,int>>(dict);
        list.Sort(delegate(KeyValuePair<int,int> a,KeyValuePair<int,int> b){return b.Value.CompareTo(a.Value);});
        var sb=new StringBuilder();
        for(int i=0;i<Math.Min(n,list.Count);i++){var kv=list[i];sb.AppendFormat("#{0:X6} x{1}\n",kv.Key,kv.Value);}
        return sb.ToString();
    }
    public string Brightest(int x0,int y0,int x1,int y1){
        int best=-1,bx=0,by=0;
        for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){int p=y*W+x;int l=(R[p]*299+G[p]*587+B[p]*114)/1000;if(l>best){best=l;bx=x;by=y;}}
        int q=by*W+bx; return String.Format("brightest lum={0} at ({1},{2}) #{3:X2}{4:X2}{5:X2}",best,bx,by,R[q],G[q],B[q]);
    }
    public string Grid(int x0,int y0,int x1,int y1,int step){
        var sb=new StringBuilder();
        for(int y=y0;y<=y1;y+=step){
            sb.AppendFormat("y={0}:",y);
            for(int x=x0;x<=x1;x+=step){int p=y*W+x;sb.AppendFormat(" {0},{1},{2}",R[p],G[p],B[p]);}
            sb.Append("\n");
        }
        return sb.ToString();
    }
}
"@
Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing
$img=New-Object Sampler($Path)
"== top colors in ($X0,$Y0)-($X1,$Y1) =="
$img.TopColors($X0,$Y0,$X1,$Y1,12)
"== brightest =="
$img.Brightest($X0,$Y0,$X1,$Y1)
"== grid =="
$img.Grid($X0,$Y0,$X1,$Y1,[Math]::Max(1,[int](($X1-$X0)/10)))
