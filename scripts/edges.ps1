param(
  [Parameter(Mandatory=$true)][string]$Path,
  [double]$EdgeThresh = 0.8
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$code = @"
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Text;

public class Probe2 {
    public int W, H;
    public double[] mr, mg, mb;
    public int[] lumCol;
    public Probe2(string path) {
        Bitmap bmp = new Bitmap(path);
        W = bmp.Width; H = bmp.Height;
        mr = new double[W]; mg = new double[W]; mb = new double[W]; lumCol = new int[W];
        var d = bmp.LockBits(new Rectangle(0,0,W,H), ImageLockMode.ReadOnly, PixelFormat.Format24bppRgb);
        int stride = d.Stride;
        byte[] buf = new byte[stride*H];
        System.Runtime.InteropServices.Marshal.Copy(d.Scan0, buf, 0, buf.Length);
        long[] sr = new long[W]; long[] sg = new long[W]; long[] sb = new long[W];
        for (int y=0; y<H; y++) {
            for (int x=0; x<W; x++) {
                int i = y*stride + x*3;
                int b = buf[i], g = buf[i+1], r = buf[i+2];
                sr[x] += r; sg[x] += g; sb[x] += b;
                lumCol[x] += (r*299 + g*587 + b*114)/1000;
            }
        }
        for (int x=0; x<W; x++) { mr[x]=sr[x]/(double)H; mg[x]=sg[x]/(double)H; mb[x]=sb[x]/(double)H; }
        bmp.UnlockBits(d); bmp.Dispose();
    }
    public string Edges(double thresh) {
        StringBuilder sb = new StringBuilder();
        for (int x=1; x<W; x++) {
            double dr = Math.Abs(mr[x]-mr[x-1]);
            double dg = Math.Abs(mg[x]-mg[x-1]);
            double db = Math.Abs(mb[x]-mb[x-1]);
            double dl = Math.Abs(lumCol[x]-lumCol[x-1])/(double)H;
            if (dr+dg+db > thresh) sb.AppendFormat("x={0} dR={1:F2} dG={2:F2} dB={3:F2} lumPrev={4:F2} lumCur={5:F2}\n", x, dr,dg,db, lumCol[x-1]/(double)H, lumCol[x]/(double)H);
        }
        return sb.ToString();
    }
    public string MeanAt(int x) { return String.Format("x={0} mean=({1:F2},{2:F2},{3:F2}) lum={4:F2}", x, mr[x],mg[x],mb[x], lumCol[x]/(double)H); }
    public string Sample(int step) {
        StringBuilder sb = new StringBuilder();
        for (int x=0; x<W; x+=step) sb.AppendFormat("{0}\t{1:F2}\t{2:F2}\t{3:F2}\t{4:F2}\n", x, mr[x],mg[x],mb[x], lumCol[x]/(double)H);
        return sb.ToString();
    }
}
"@
Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing

$img = New-Object Probe2($Path)
"== $Path ($($img.W)x$($img.H)) =="
"== edge columns dRGB>sum $EdgeThresh =="
$img.Edges($EdgeThresh)
"== samples every 64 =="
$img.Sample(64)
"== key x means =="
foreach ($x in @(0,18,19,20,24,40,100,300,600,1000,1344,1400,1600,1800,2000,2016,2400,2688,2800,3000,3200,3400,3600,3800,4000,4011,4012,4031)) { if ($x -lt $img.W) { $img.MeanAt($x) } }
