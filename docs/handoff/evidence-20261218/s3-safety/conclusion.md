# 第三节 安全层压盖（HoleTest solid）结论

状态：HoleTest solid 暗层（Avatar06HoleTest，TYPE_APPLICATION_OVERLAY=2038，display1，4032×284，full rect，alpha=255，mBaseLayer=121000）已 HIDE，appops SYSTEM_ALERT_WINDOW 已还原 default。

- R 档倒车影像：**远端屏 display1 不出现**。solid 期间 display1 screencap 恒为纯黑 5277B，display1 window 清单只有 Avatar06HoleTest / AdsViewActivity|CarModelActivity / HoleActivity / RemoteScreenActivity 21000 层，无新增安全层窗口。倒车影像只出现在中控 display0（FullScreenActivity + AsyncSurface_srParking，及 360 画面）；HIDE 后 display1 仍只是正常 SR 卡片内容（含泊车距离 46cm/115cm），并未见独立倒车影像层。
- 转向灯弹层：**远端屏 display1 不出现**。solid 期间 display1 仍纯黑 5277B，无新增窗口；display0 出现「左后视图」摄像头弹窗 + 绿色左箭头。HIDE 后 display1 恢复正常卡片，未见转向灯元素。
- 开门/胎压告警、语音/电话弹层：按用户现场说明「这些都不会在远端屏上出现」，未触发，记「远端屏不出现」。

证据：s3-safety/
- solid-display1.png / solid2-display1.png / solid3-display1.png（HoleTest solid 时 display1 纯黑 5277B）
- r-display1.png（R 档 solid 时 display1 纯黑）+ r-display0.png（中控显示后视/360）+ r-after-hide-display1.png（HIDE 后 display1 正常）
- r-window-windows.txt / r-SF-list.txt / r-after-hide-*.txt
- turn-display1.png（转向灯 solid 时 display1 纯黑）+ turn-display0.png（中控「左后视图」）+ turn-after-hide-display1.png
- turn-window-windows.txt / turn-SF-list.txt / turn-after-hide-*.txt
- final-hide-display1.png + HIDE/STATUS 日志（overlay_hidden；attached=false attachedDisplay=-1）
- before-movestack-*.txt / after-movestack-*.txt（HoleActivity am start --display 1 报 102、-S 无效后 am display move-stack 1217305 1 的 before/after）

协议备忘：HoleControlReceiver 的 action 必须全限定：com.avatr06.holetest.HIDE / .SHOW / .STATUS；其它 action（如 SET）走 applyIntent（extras: mode=2 solid, rect="l,t,r,b" 或 left/top/right/bottom, alpha）；STATUS 返回 logcat tag HOLE_TEST 的 status attached=<bool> attachedDisplay=<id|>。
