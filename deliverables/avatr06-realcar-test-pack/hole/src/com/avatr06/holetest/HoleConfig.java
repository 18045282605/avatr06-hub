package com.avatr06.holetest;

import android.content.Intent;
import android.content.SharedPreferences;

/**
 * HoleTest 叠层配置。
 * mode: 0=隐藏叠层, 1=透明窗（矩形内透明、矩形外暗层）, 2=全屏实心暗层。
 * 坐标均为远端屏物理像素（4032x284，原点左上）。
 */
final class HoleConfig {
    int displayId = 1;
    int width = 4032;
    int height = 284;
    int left = 292;
    int top = 0;
    int right = 1201;
    int bottom = 284;
    int mode = 1;
    int alpha = 255;

    HoleConfig copy() {
        HoleConfig c = new HoleConfig();
        c.displayId = displayId;
        c.width = width;
        c.height = height;
        c.left = left;
        c.top = top;
        c.right = right;
        c.bottom = bottom;
        c.mode = mode;
        c.alpha = alpha;
        return c;
    }

    void clamp() {
        if (width <= 0) width = 4032;
        if (height <= 0) height = 284;
        if (left < 0) left = 0;
        if (top < 0) top = 0;
        if (right > width) right = width;
        if (bottom > height) bottom = height;
        if (alpha < 0) alpha = 0;
        if (alpha > 255) alpha = 255;
        if (mode < 0 || mode > 2) mode = 1;
    }

    boolean applyIntent(Intent in) {
        if (in == null) return false;
        boolean changed = false;
        if (in.hasExtra("display")) { displayId = in.getIntExtra("display", displayId); changed = true; }
        if (in.hasExtra("displayId")) { displayId = in.getIntExtra("displayId", displayId); changed = true; }
        if (in.hasExtra("width")) { width = in.getIntExtra("width", width); changed = true; }
        if (in.hasExtra("height")) { height = in.getIntExtra("height", height); changed = true; }
        if (in.hasExtra("left")) { left = in.getIntExtra("left", left); changed = true; }
        if (in.hasExtra("top")) { top = in.getIntExtra("top", top); changed = true; }
        if (in.hasExtra("right")) { right = in.getIntExtra("right", right); changed = true; }
        if (in.hasExtra("bottom")) { bottom = in.getIntExtra("bottom", bottom); changed = true; }
        if (in.hasExtra("mode")) { mode = in.getIntExtra("mode", mode); changed = true; }
        if (in.hasExtra("alpha")) { alpha = in.getIntExtra("alpha", alpha); changed = true; }
        String rect = in.getStringExtra("rect");
        if (rect != null) {
            String[] p = rect.trim().split("[,\\s]+");
            if (p.length == 4) {
                try {
                    left = Integer.parseInt(p[0]);
                    top = Integer.parseInt(p[1]);
                    right = Integer.parseInt(p[2]);
                    bottom = Integer.parseInt(p[3]);
                    changed = true;
                } catch (NumberFormatException ignored) {
                }
            }
        }
        clamp();
        return changed;
    }

    void load(SharedPreferences sp) {
        displayId = sp.getInt("displayId", displayId);
        width = sp.getInt("width", width);
        height = sp.getInt("height", height);
        left = sp.getInt("left", left);
        top = sp.getInt("top", top);
        right = sp.getInt("right", right);
        bottom = sp.getInt("bottom", bottom);
        mode = sp.getInt("mode", mode);
        alpha = sp.getInt("alpha", alpha);
        clamp();
    }

    void save(SharedPreferences sp) {
        sp.edit()
                .putInt("displayId", displayId)
                .putInt("width", width)
                .putInt("height", height)
                .putInt("left", left)
                .putInt("top", top)
                .putInt("right", right)
                .putInt("bottom", bottom)
                .putInt("mode", mode)
                .putInt("alpha", alpha)
                .apply();
    }

    String rectString() {
        return "[" + left + "," + top + "][" + right + "," + bottom + "]";
    }

    @Override
    public String toString() {
        return "display=" + displayId + " size=" + width + "x" + height
                + " mode=" + mode + " rect=" + rectString() + " alpha=" + alpha;
    }
}
