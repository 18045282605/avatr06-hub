param(
  [Parameter(Mandatory=$true)][string]$Path
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$code = @"
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Collections.Generic;
using System.Text;

public class ImgProbe {
    public int W, H;
    public byte[] R, G, B;
    public ImgProbe(string path) {
        using (var bmp = new Bitmap(path)) {
            W = bmp.Width; H = bmp.Height;
            R = new byte[W*H]; G = new byte[W*H]; B = new byte[W*H];
            var rect = new Rectangle(0,0,W,H);
            var d = bmp.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format24bppRgb);
            int stride = d.Stride;
            byte[] buf = new byte[stride*H];
            System.Runtime.InteropServices.Marshal.Copy(d.Scan0, buf, 0, buf.Length);
            for (int y=0; y<H; y++) {
                for (int x=0; x<W; x++) {
                    int i = y*stride + x*3;
                    int p = y*W + x;
                    B[p] = buf[i]; G[p] = buf[i+1]; R[p] = buf[i+2];
                }
            }
            bmp.UnlockBits(d);
        }
    }
    public static int Lum(int r, int g, int b) { return (r*299 + g*587 + b*114) / 1000; }
    public int LumAt(int x, int y) { int p=y*W+x; return Lum(R[p],G[p],B[p]); }
    public string HexAt(int x, int y) { int p=y*W+x; return String.Format("#{0:X2}{1:X2}{2:X2}", R[p],G[p],B[p]); }
    public string Histogram(int limit) {
        var dict = new Dictionary<int,int>();
        for (int p=0; p<W*H; p++) {
            int key = (R[p]<<16) | (G[p]<<8) | B[p];
            int c; dict.TryGetValue(key, out c); dict[key] = c+1;
        }
        var list = new List<KeyValuePair<int,int>>(dict);
        list.Sort(delegate(KeyValuePair<int,int> a, KeyValuePair<int,int> b){ return b.Value.CompareTo(a.Value); });
        var sb = new StringBuilder();
        for (int i=0; i<Math.Min(limit,list.Count); i++) {
            var kv = list[i];
            sb.AppendFormat("#{0:X6}: {1}\n", kv.Key, kv.Value);
        }
        return sb.ToString();
    }
    public string ColumnProfile(int thresh, int minCount) {
        var sb = new StringBuilder();
        int bgLum = LumAt(2,2);
        bool inCard = false; int startX = -1;
        for (int x=0; x<W; x++) {
            int cnt = 0;
            for (int y=0; y<H; y++) { if (LumAt(x,y) > bgLum + thresh) cnt++; }
            bool on = cnt >= minCount;
            if (on && !inCard) { inCard = true; startX = x; }
            else if (!on && inCard) { inCard = false; sb.AppendFormat("span {0}..{1} (w={2})\n", startX, x-1, x-startX); }
        }
        if (inCard) sb.AppendFormat("span {0}..{1} (w={2})\n", startX, W-1, W-startX);
        sb.AppendFormat("bgLum={0}\n", bgLum);
        return sb.ToString();
    }
    public string RowProfile(int thresh, int minCount) {
        var sb = new StringBuilder();
        int bgLum = LumAt(2,2);
        for (int y=0; y<H; y++) {
            int cnt = 0;
            for (int x=0; x<W; x++) { if (LumAt(x,y) > bgLum + thresh) cnt++; }
            if (cnt >= minCount) sb.AppendFormat("y={0} count={1}\n", y, cnt);
        }
        return sb.ToString();
    }
    public string ColorRunsAtRow(int y, int tol) {
        var sb = new StringBuilder();
        int start = 0; string prev = HexAt(0,y);
        for (int x=1; x<=W; x++) {
            string cur = (x<W) ? HexAt(x,y) : "";
            bool same = false;
            if (x<W) {
                int p=x*0 + 0;
                int pp = y*W + x; int p0 = y*W + start;
                int dr = Math.Abs(R[pp]-R[p0]), dg = Math.Abs(G[pp]-G[p0]), db = Math.Abs(B[pp]-B[p0]);
                same = (dr<=tol && dg<=tol && db<=tol);
            }
            if (!same) {
                if (x-start >= 4) sb.AppendFormat("x {0}..{1} ({2}) {3}\n", start, x-1, x-start, prev);
                start = x; if (x<W) prev = HexAt(x,y);
            }
        }
        return sb.ToString();
    }
}
"@
Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing

$img = New-Object ImgProbe($Path)
"== $Path =="
"size: $($img.W)x$($img.H)"
"corners: TL=$($img.HexAt(2,2)) TR=$($img.HexAt($img.W-3,2)) BL=$($img.HexAt(2,$img.H-3)) BR=$($img.HexAt($img.W-3,$img.H-3))"
"center: $($img.HexAt([int]($img.W/2), [int]($img.H/2)))"
"lum at (2,2): $($img.LumAt(2,2)); at (W/2,H/2): $($img.LumAt([int]($img.W/2),[int]($img.H/2)))"
""
"== top colors =="
$img.Histogram(15)
""
"== column spans (thresh=4, minCount=140) =="
$img.ColumnProfile(4,140)
""
"== column spans (thresh=8, minCount=140) =="
$img.ColumnProfile(8,140)
""
"== row spans x=200 thresh=4 =="
$img.ColorRunsAtRow(10,4)
