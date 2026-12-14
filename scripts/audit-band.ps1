param(
  [Parameter(Mandatory=$true)][string]$Path,
  [int]$BandTop = 48,
  [int]$BandBottom = 235,
  [int]$RuleY = 141
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$code = @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Text;

public class BandAudit
{
    public int W;
    public int H;
    public byte[] R;
    public byte[] G;
    public byte[] B;

    public BandAudit(string path)
    {
        Bitmap bmp = new Bitmap(path);
        W = bmp.Width;
        H = bmp.Height;
        R = new byte[W * H];
        G = new byte[W * H];
        B = new byte[W * H];
        BitmapData d = bmp.LockBits(new Rectangle(0, 0, W, H), ImageLockMode.ReadOnly, PixelFormat.Format24bppRgb);
        int stride = d.Stride;
        byte[] buf = new byte[stride * H];
        System.Runtime.InteropServices.Marshal.Copy(d.Scan0, buf, 0, buf.Length);
        for (int y = 0; y < H; y++)
        {
            for (int x = 0; x < W; x++)
            {
                int i = y * stride + x * 3;
                int p = y * W + x;
                B[p] = buf[i];
                G[p] = buf[i + 1];
                R[p] = buf[i + 2];
            }
        }
        bmp.UnlockBits(d);
        bmp.Dispose();
    }

    public int Lum(int x, int y)
    {
        int p = y * W + x;
        return (R[p] * 299 + G[p] * 587 + B[p] * 114) / 1000;
    }

    public string OutsideNonBlack(int y0, int y1, int tol)
    {
        long n = 0;
        int maxl = -1;
        for (int y = 0; y < H; y++)
        {
            if (y >= y0 && y <= y1) continue;
            for (int x = 0; x < W; x++)
            {
                int l = Lum(x, y);
                if (l > maxl) maxl = l;
                if (l > tol) n++;
            }
        }
        return string.Format("OUTSIDE_NONBLACK {0} MAXLUM {1}", n, maxl);
    }

    public string InkBox(int y0, int y1, int th)
    {
        int minx = 99999;
        int miny = 99999;
        int maxx = -1;
        int maxy = -1;
        for (int y = y0; y <= y1; y++)
        {
            for (int x = 0; x < W; x++)
            {
                if (Lum(x, y) > th)
                {
                    if (x < minx) minx = x;
                    if (x > maxx) maxx = x;
                    if (y < miny) miny = y;
                    if (y > maxy) maxy = y;
                }
            }
        }
        if (maxx < 0) return "INK EMPTY";
        return string.Format("INK_BOX x {0}..{1} y {2}..{3} W={4} H={5}", minx, maxx, miny, maxy, maxx - minx + 1, maxy - miny + 1);
    }

    public string Clusters(int y0, int y1, int th, int minInk, int gap)
    {
        bool[] ink = new bool[W];
        for (int x = 0; x < W; x++)
        {
            int c = 0;
            for (int y = y0; y <= y1; y++)
            {
                if (Lum(x, y) > th) c++;
            }
            ink[x] = c >= minInk;
        }
        StringBuilder sb = new StringBuilder();
        int i = 0;
        int g = 0;
        while (i < W)
        {
            while (i < W && !ink[i]) i++;
            if (i >= W) break;
            int s = i;
            while (i < W)
            {
                if (ink[i])
                {
                    i++;
                    continue;
                }
                int j = i;
                while (j < W && !ink[j]) j++;
                if (j < W && (j - i) < gap)
                {
                    i = j;
                    continue;
                }
                break;
            }
            int e = i - 1;
            while (e > s && !ink[e]) e--;
            g++;
            sb.AppendFormat("CLUSTER {0} x {1}..{2} W={3}\n", g, s, e, e - s + 1);
        }
        return sb.ToString();
    }

    public string RuleSegments(int y, int lo, int hi)
    {
        StringBuilder sb = new StringBuilder();
        bool on = false;
        int s = -1;
        int seg = 0;
        for (int x = 0; x < W; x++)
        {
            int l = Lum(x, y);
            bool cur = l >= lo && l <= hi && Lum(x, y - 2) < lo - 6 && Lum(x, y + 2) < lo - 6;
            if (cur && !on)
            {
                on = true;
                s = x;
            }
            else if (!cur && on)
            {
                on = false;
                seg++;
                sb.AppendFormat("RULE {0} x {1}..{2} W={3}\n", seg, s, x - 1, x - s);
            }
        }
        if (on)
        {
            seg++;
            sb.AppendFormat("RULE {0} x {1}..{2} W={3}\n", seg, s, W - 1, W - s);
        }
        return sb.ToString();
    }
}
'@
Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing

$b = New-Object BandAudit($Path)
"== BAND AUDIT =="
"SIZE $($b.W)x$($b.H)"
$b.OutsideNonBlack($BandTop, $BandBottom, 2)
"BAND_DECLARED y $BandTop..$BandBottom H=$($BandBottom - $BandTop + 1)"
$b.InkBox($BandTop, $BandBottom, 30)
"--- clusters ---"
$b.Clusters($BandTop, $BandBottom, 70, 2, 120)
"--- rule at y=$RuleY ---"
$b.RuleSegments($RuleY, 30, 60)
