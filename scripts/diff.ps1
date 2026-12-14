param(
  [Parameter(Mandatory=$true)][string]$A,
  [Parameter(Mandatory=$true)][string]$B,
  [string]$OutDiff = "$PSScriptRoot\..\out\diff_amplified.png"
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$code = @"
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Text;

public class Diff {
    public int W,H;
    public byte[] R1,G1,B1,R2,G2,B2;
    public Diff(string p1,string p2){
        Bitmap a=new Bitmap(p1), b=new Bitmap(p2);
        if(a.Width!=b.Width||a.Height!=b.Height) throw new Exception("size mismatch");
        W=a.Width;H=a.Height;
        R1=new byte[W*H];G1=new byte[W*H];B1=new byte[W*H];
        R2=new byte[W*H];G2=new byte[W*H];B2=new byte[W*H];
        Load(a,R1,G1,B1); Load(b,R2,G2,B2);
        a.Dispose(); b.Dispose();
    }
    void Load(Bitmap bmp,byte[] r,byte[] g,byte[] bl){
        var d=bmp.LockBits(new Rectangle(0,0,W,H),ImageLockMode.ReadOnly,PixelFormat.Format24bppRgb);
        int stride=d.Stride; byte[] buf=new byte[stride*H];
        System.Runtime.InteropServices.Marshal.Copy(d.Scan0,buf,0,buf.Length);
        for(int y=0;y<H;y++)for(int x=0;x<W;x++){int i=y*stride+x*3;int p=y*W+x;bl[p]=buf[i];g[p]=buf[i+1];r[p]=buf[i+2];}
        bmp.UnlockBits(d);
    }
    public string Stats(){
        int maxd=0,mx=0,my=0,c8=0,c32=0,c64=0; double sum=0; long n=(long)W*H;
        int maxNonText=0,mnx=0,mny=0;
        for(int y=0;y<H;y++)for(int x=0;x<W;x++){
            int p=y*W+x;
            int dr=Math.Abs(R1[p]-R2[p]),dg=Math.Abs(G1[p]-G2[p]),db=Math.Abs(B1[p]-B2[p]);
            int d=Math.Max(dr,Math.Max(dg,db));
            sum+=dr+dg+db;
            if(d>maxd){maxd=d;mx=x;my=y;}
            if(d>8)c8++; if(d>32)c32++; if(d>64)c64++;
        }
        // edge ring: within 8px of the frame, text excluded
        for(int y=0;y<H;y++)for(int x=0;x<W;x++){
            bool edge = x<8||x>W-9||y<8||y>H-9;
            if(!edge) continue;
            int p=y*W+x;
            int d=Math.Max(Math.Abs(R1[p]-R2[p]),Math.Max(Math.Abs(G1[p]-G2[p]),Math.Abs(B1[p]-B2[p])));
            if(d>maxNonText){maxNonText=d;mnx=x;mny=y;}
        }
        return String.Format("MAX_DIFF {0} at ({1},{2})\nMEAN_ABS {3:F3}\nPIX_GT8 {4}\nPIX_GT32 {5}\nPIX_GT64 {6}\nEDGE_RING_MAX {7} at ({8},{9})",
            maxd,mx,my,sum/(3.0*n),c8,c32,c64,maxNonText,mnx,mny);
    }
    public void SaveDiff(string outPath,int amp){
        using(Bitmap o=new Bitmap(W,H,PixelFormat.Format24bppRgb)){
            var d=o.LockBits(new Rectangle(0,0,W,H),ImageLockMode.WriteOnly,PixelFormat.Format24bppRgb);
            int stride=d.Stride; byte[] buf=new byte[stride*H];
            for(int y=0;y<H;y++)for(int x=0;x<W;x++){
                int p=y*W+x;
                int dr=Math.Abs(R1[p]-R2[p]),dg=Math.Abs(G1[p]-G2[p]),db=Math.Abs(B1[p]-B2[p]);
                int i=y*stride+x*3;
                buf[i]=(byte)Math.Min(255,db*amp); buf[i+1]=(byte)Math.Min(255,dg*amp); buf[i+2]=(byte)Math.Min(255,dr*amp);
            }
            System.Runtime.InteropServices.Marshal.Copy(buf,0,d.Scan0,buf.Length);
            o.UnlockBits(d);
            o.Save(outPath,ImageFormat.Png);
        }
    }
}
"@
Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing
New-Item -ItemType Directory -Force -Path (Split-Path $OutDiff) | Out-Null
$d = New-Object Diff($A,$B)
"== DIFF =="
"A: $A"
"B: $B"
$d.Stats()
$d.SaveDiff($OutDiff,16)
"DIFF_IMG $OutDiff"
