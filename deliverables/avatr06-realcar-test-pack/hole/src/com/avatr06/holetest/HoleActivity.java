package com.avatr06.holetest;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;

/**
 * 透明宿主 Activity（1x1、不可触摸、不抢焦点，只负责让进程存活并把叠层挂到 display 1）。
 * 通过 am start 启动后，可用广播控制叠层：SET / HIDE / SHOW / STATUS。
 */
public class HoleActivity extends Activity {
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
        Log.i(HoleOverlayController.TAG, "activity_on_create uid=" + android.os.Process.myUid());
        HoleOverlayController c = HoleOverlayController.get(this);
        c.applyIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        HoleOverlayController.get(this).applyIntent(intent);
    }
}
