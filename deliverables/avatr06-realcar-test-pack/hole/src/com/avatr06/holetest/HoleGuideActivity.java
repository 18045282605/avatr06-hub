package com.avatr06.holetest;

import android.app.Activity;
import android.os.Bundle;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;

/**
 * 引导 Activity：被反射 setLaunchDisplayId(1) 拉到远端屏，只占 1x1 透明窗口，
 * 作用是让本应用 uid 在 display 1 “在场”，之后 addView 才不会抛 InvalidDisplayException。
 */
public class HoleGuideActivity extends Activity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WindowManager.LayoutParams lp = getWindow().getAttributes();
        lp.flags |= WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
                | WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE;
        lp.gravity = Gravity.TOP | Gravity.START;
        lp.width = 1;
        lp.height = 1;
        getWindow().setAttributes(lp);
        setContentView(new View(this));
        int did = getDisplay() != null ? getDisplay().getDisplayId() : -1;
        Log.i(HoleOverlayController.TAG, "guide_on_display display=" + did);
    }
}
