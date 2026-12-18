package com.avatr06.holetest;

import android.app.ActivityOptions;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.PixelFormat;
import android.hardware.display.DisplayManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.Display;
import android.view.Gravity;
import android.view.WindowManager;

import java.lang.reflect.Method;

/**
 * 按 skybar 已验证路径挂载叠层：
 * 1) 反射 ActivityOptions.setLaunchDisplayId(1) + FLAG_ACTIVITY_NEW_TASK 拉起引导 Activity（让本 uid 在副屏在场）；
 * 2) createDisplayContext(display1) + TYPE_APPLICATION_OVERLAY + 4032x284 addView。
 * 不使用 Presentation / VirtualDisplay / freeform。
 */
final class HoleOverlayController {
    static final String TAG = "HOLE_TEST";
    private static final String PREFS = "holetest";
    private static final long GUIDE_DELAY_MS = 800L;

    private static HoleOverlayController sInstance;

    private final Context appCtx;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final HoleConfig cfg = new HoleConfig();

    private Context displayCtx;
    private WindowManager wm;
    private HoleOverlayView view;
    private WindowManager.LayoutParams lp;
    private int attachedDisplayId = -1;
    private boolean guideLaunched = false;
    private boolean attaching = false;
    private int generation = 0;

    private HoleOverlayController(Context ctx) {
        this.appCtx = ctx.getApplicationContext();
        SharedPreferences sp = appCtx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        cfg.load(sp);
    }

    static synchronized HoleOverlayController get(Context ctx) {
        if (sInstance == null) {
            sInstance = new HoleOverlayController(ctx);
        }
        return sInstance;
    }

    synchronized void applyIntent(Intent in) {
        boolean changed = cfg.applyIntent(in);
        if (changed) {
            cfg.save(appCtx.getSharedPreferences(PREFS, Context.MODE_PRIVATE));
        }
        Log.i(TAG, "config " + cfg + " changed=" + changed);
        if (cfg.mode == 0) {
            hide();
            return;
        }
        startOrUpdate();
    }

    synchronized void startOrUpdate() {
        Display d = findDisplay();
        if (d == null) {
            Log.e(TAG, "E_DISPLAY_NOT_FOUND requested=" + cfg.displayId);
            return;
        }
        int did = d.getDisplayId();
        if (cfg.displayId != did) {
            Log.w(TAG, "display_fallback requested=" + cfg.displayId + " actual=" + did);
            cfg.displayId = did;
        }
        if (attachedDisplayId != did) {
            hide();
            guideLaunched = false;
        }
        if (!guideLaunched) {
            launchGuide(did);
            guideLaunched = true;
            final int gen = ++generation;
            main.postDelayed(new Runnable() {
                @Override
                public void run() {
                    synchronized (HoleOverlayController.this) {
                        if (gen != generation) return;
                        attach();
                    }
                }
            }, GUIDE_DELAY_MS);
        } else if (view == null) {
            attach();
        } else {
            updateAttached();
        }
    }

    synchronized void show() {
        if (cfg.mode == 0) cfg.mode = 1;
        startOrUpdate();
    }

    synchronized void hide() {
        generation++;
        if (view != null && wm != null) {
            try {
                wm.removeView(view);
            } catch (Throwable t) {
                Log.w(TAG, "overlay_remove_failed " + brief(t));
            }
        }
        view = null;
        attachedDisplayId = -1;
        Log.i(TAG, "overlay_hidden");
    }

    synchronized void status() {
        Log.i(TAG, "status attached=" + (view != null) + " attachedDisplay=" + attachedDisplayId
                + " guideLaunched=" + guideLaunched + " " + cfg);
    }

    private Display findDisplay() {
        DisplayManager dm = (DisplayManager) appCtx.getSystemService(Context.DISPLAY_SERVICE);
        if (dm == null) return null;
        Display[] all = dm.getDisplays();
        StringBuilder sb = new StringBuilder();
        Display exact = null;
        Display named = null;
        for (Display d : all) {
            sb.append(" id=").append(d.getDisplayId()).append(" name=").append(d.getName());
            if (d.getDisplayId() == cfg.displayId) exact = d;
            if ("cluster_panel".equalsIgnoreCase(String.valueOf(d.getName()))) named = d;
        }
        Log.i(TAG, "displays" + sb);
        return exact != null ? exact : named;
    }

    private void launchGuide(int displayId) {
        Intent gi = new Intent(appCtx, HoleGuideActivity.class);
        gi.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION);
        try {
            ActivityOptions opts = ActivityOptions.makeBasic();
            Method m = ActivityOptions.class.getMethod("setLaunchDisplayId", int.class);
            m.invoke(opts, displayId);
            appCtx.startActivity(gi, opts.toBundle());
            Log.i(TAG, "guide_launch_ok display=" + displayId);
        } catch (Throwable t) {
            Log.e(TAG, "E_PANEL_LAUNCHER_FAILED display=" + displayId + " " + brief(t));
            try {
                appCtx.startActivity(gi);
                Log.w(TAG, "guide_launch_fallback_default_display");
            } catch (Throwable t2) {
                Log.e(TAG, "E_GUIDE_LAUNCH_FAILED " + brief(t2));
            }
        }
    }

    private void attach() {
        if (view != null || attaching) {
            updateAttached();
            return;
        }
        attaching = true;
        try {
            Display d = findDisplay();
            if (d == null) {
                Log.e(TAG, "overlay_attach_failed E_DISPLAY_NOT_FOUND requested=" + cfg.displayId);
                return;
            }
            int did = d.getDisplayId();
            displayCtx = appCtx.createDisplayContext(d);
            wm = (WindowManager) displayCtx.getSystemService(Context.WINDOW_SERVICE);
            int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                    ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                    : WindowManager.LayoutParams.TYPE_PHONE;
            int flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                    | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
                    | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS;
            lp = new WindowManager.LayoutParams(cfg.width, cfg.height, type, flags, PixelFormat.TRANSLUCENT);
            lp.gravity = Gravity.TOP | Gravity.START;
            lp.x = 0;
            lp.y = 0;
            lp.alpha = 1.0f;
            lp.setTitle("Avatar06HoleTest");
            HoleOverlayView v = new HoleOverlayView(displayCtx, cfg);
            try {
                wm.addView(v, lp);
                view = v;
                attachedDisplayId = did;
                Log.i(TAG, "overlay_attach_ok display=" + did + " type=" + type
                        + " size=" + cfg.width + "x" + cfg.height + " " + cfg);
            } catch (WindowManager.InvalidDisplayException e) {
                Log.e(TAG, "overlay_attach_failed E_INVALID_DISPLAY display=" + did + " " + brief(e));
            } catch (SecurityException e) {
                Log.e(TAG, "overlay_attach_failed E_PERM_DENIED display=" + did + " " + brief(e));
            } catch (Throwable t) {
                Log.e(TAG, "overlay_attach_failed E_ATTACH display=" + did + " " + brief(t));
            }
        } catch (Throwable t) {
            Log.e(TAG, "overlay_attach_failed E_DISPLAY_CONTEXT " + brief(t));
        } finally {
            attaching = false;
        }
    }

    private void updateAttached() {
        if (view == null || wm == null || lp == null) return;
        if (lp.width != cfg.width || lp.height != cfg.height) {
            lp.width = cfg.width;
            lp.height = cfg.height;
            try {
                wm.updateViewLayout(view, lp);
            } catch (Throwable t) {
                Log.w(TAG, "overlay_update_layout_failed " + brief(t));
            }
        }
        view.setConfig(cfg);
        Log.i(TAG, "overlay_update display=" + attachedDisplayId + " " + cfg);
    }

    private static String brief(Throwable t) {
        if (t == null) return "null";
        String msg = t.getMessage();
        return t.getClass().getSimpleName() + (msg == null ? "" : (": " + msg));
    }
}
