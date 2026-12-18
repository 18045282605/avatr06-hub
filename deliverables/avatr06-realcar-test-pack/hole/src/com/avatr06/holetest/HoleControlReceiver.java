package com.avatr06.holetest;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;

/**
 * 广播控制入口（必须显式 -n 指定组件）：
 *   com.avatr06.holetest.SET    携带 left/top/right/bottom/mode/alpha/width/height/display 或 rect="l,t,r,b"
 *   com.avatr06.holetest.HIDE   移除叠层
 *   com.avatr06.holetest.SHOW   重新挂载叠层
 *   com.avatr06.holetest.STATUS 打日志输出当前状态
 */
public class HoleControlReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent == null ? "" : String.valueOf(intent.getAction());
        Log.i(HoleOverlayController.TAG, "broadcast action=" + action);
        HoleOverlayController c = HoleOverlayController.get(context);
        if ("com.avatr06.holetest.HIDE".equals(action)) {
            c.hide();
        } else if ("com.avatr06.holetest.SHOW".equals(action)) {
            c.show();
        } else if ("com.avatr06.holetest.STATUS".equals(action)) {
            c.status();
        } else {
            c.applyIntent(intent);
        }
    }
}
