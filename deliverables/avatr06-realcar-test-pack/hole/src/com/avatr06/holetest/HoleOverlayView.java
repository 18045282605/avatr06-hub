package com.avatr06.holetest;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.view.View;

/**
 * 暗层视图：mode=2 全屏实心暗层；mode=1 只在矩形外画暗层，矩形内保持透明（露出下层原厂画面）。
 * 用四块矩形拼出，不使用 CLEAR xfermode，避免硬件加速下的混合差异。
 */
final class HoleOverlayView extends View {
    private HoleConfig cfg;
    private final Paint paint = new Paint();

    HoleOverlayView(Context context, HoleConfig cfg) {
        super(context);
        this.cfg = cfg;
        paint.setStyle(Paint.Style.FILL);
        paint.setAntiAlias(false);
        setBackgroundColor(Color.TRANSPARENT);
    }

    void setConfig(HoleConfig cfg) {
        this.cfg = cfg;
        invalidate();
    }

    private static int clamp(int v, int lo, int hi) {
        return v < lo ? lo : (v > hi ? hi : v);
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        HoleConfig c = cfg;
        if (c == null || c.mode == 0) return;

        int w = getWidth();
        int h = getHeight();
        int a = clamp(c.alpha, 0, 255);
        paint.setColor(Color.argb(a, 10, 10, 10));

        if (c.mode == 2) {
            canvas.drawRect(0, 0, w, h, paint);
            return;
        }

        int l = clamp(c.left, 0, w);
        int t = clamp(c.top, 0, h);
        int r = clamp(c.right, 0, w);
        int b = clamp(c.bottom, 0, h);
        if (r <= l || b <= t) {
            // 非法矩形按全屏暗层处理，避免误以为“透明窗已生效”
            canvas.drawRect(0, 0, w, h, paint);
            return;
        }
        if (t > 0) canvas.drawRect(0, 0, w, t, paint);
        if (b < h) canvas.drawRect(0, b, w, h, paint);
        if (l > 0) canvas.drawRect(0, t, l, b, paint);
        if (r < w) canvas.drawRect(r, t, w, b, paint);
    }
}
