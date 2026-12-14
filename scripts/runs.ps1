param(
  [Parameter(Mandatory=$true)][string]$Path,
  [int[]]$Rows = @(6,10,20,40,142,240,260,270,277),
  [int[]]$Cols = @(5,10,19,20,24,25,30,100,1300,1320,1340,1360,1380,1400,2000,2700,2740,2780,2800,3000,3950,4000,4010,4012,4020,4031),
  [int]$Tol = 1
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$code = @"
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Text;

public class Probe3 {
    public int W, H; public byte[] R,G,B;
    public Probe3(string path) {
        Bitmap bmp = new Bitmap(path);
        W = bmp.Width; H = bmp.Height;
        R=new byte[W*H]; G=new byte[W*H]; B=new byte[W*H];
        var d = bmp.LockBits(new Rectangle(0,0,W,H), ImageLockMode.ReadOnly, PixelFormat.Format24bppRgb);
        int stride=d.Stride; byte[] buf=new byte[stride*H];
        System.Runtime.InteropServices.Marshal.Copy(d.Scan0, buf, 0, buf.Length);
        for(int y=0;y<H;y++) for(int x=0;x<W;x++){ int i=y*stride+x*3; int p=y*W+x; B[p]=buf[i]; G[p]=buf[i+1]; R[p]=buf[i+2]; }
        bmp.UnlockBits(d); bmp.Dispose();
    }
    public string Hex(int x,int y){ int p=y*W+x; return String.Format("#{0:X2}{1:X2}{2:X2}",R[p],G[p],B[p]); }
    public string RowRuns(int y,int tol,int minRun) {
        StringBuilder sb=new StringBuilder(); int start=0;
        for(int x=1;x<=W;x++){
            bool same=false;
            if(x<W){ int p=y*W+x, q=y*W+start;
                same = Math.Abs(R[p]-R[q])<=tol && Math.Abs(G[p]-G[q])<=tol && Math.Abs(B[p]-B[q])<=tol; }
            if(!same){ if(x-start>=minRun) sb.AppendFormat("  x {0}..{1} ({2}) {3}\n",start,x-1,x-start,Hex(start,y)); start=x; }
        }
        return sb.ToString();
    }
    public string ColRuns(int x,int tol,int minRun) {
        StringBuilder sb=new StringBuilder(); int start=0;
        for(int y=1;y<=H;y++){
            bool same=false;
            if(y<H){ int p=y*W+x, q=start*W+x;
                same = Math.Abs(R[p]-R[q])<=tol && Math.Abs(G[p]-G[q])<=tol && Math.Abs(B[p]-B[q])<=tol; }
            if(!same){ if(y-start>=minRun) sb.AppendFormat("  y {0}..{1} ({2}) {3}\n",start,y-1,y-start,Hex(x,start)); start=y; }
        }
        return sb.ToString();
    }
}
"@
Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing

$img=New-Object Probe3($Path)
"== $Path ($($img.W)x$($img.H)) tol=$Tol =="
foreach($y in $Rows){ "row y=$y"; $img.RowRuns($y,$Tol,6) }
foreach($x in $Cols){ if($x -lt $img.W){ "col x=$x"; $img.ColRuns($x,$Tol,6) } }
