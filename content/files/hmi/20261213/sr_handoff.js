/* sr_handoff.js — 3D 座舱 ⇄ 全屏 SR 的遮挡交接（单档）
 * ---------------------------------------------------------------------------
 * 只做一件事：把「我们这一屏」收成一块纯色，交给全屏 SR，等它出帧了再擦掉。
 * 分屏档已废弃（用户改主意），不再有 SPLIT_X 这类常量。
 *
 * 用法：
 *   <script src="./sr_handoff.js" defer></script>
 *   window.srHandoff.theme('day'|'night')     设遮挡底色（默认 day）
 *   window.srHandoff.enter({ onCover, done }) 3D → SR，两段式（抬机位 1000ms → 盖底）
 *   window.srHandoff.to({ onCover, done })    只盖底，不抬机位（调用方自己已经到位时用）
 *   window.srHandoff.reveal()                 ADS 那侧起来了，把底擦掉
 *   window.srHandoff.back({ onCover, done })  SR → 3D
 *   window.srHandoff.state()                  '3d' | 'sr' | 'busy'
 *   window.srHandoff.world()                  自建 SR 世界的 srWorld 接口（setTod/setSpeed/setRoute/stats）
 *   window.srHandoff.mask(c)                 幕布底色；默认跟世界的雾色走（sr_world.html 的 maskColor()）
 *
 * 2026-12-08 起本模块自己承载 SR：同一 WebView 内挂 ./sr_world/sr_world.html 的全屏 iframe，
 * 空闲 2.5s 预热（opacity 0），盖满那一刻置 1 并 srWorld.enter()，撤幕露出的是自建世界；
 * back() 盖满即收 iframe，再撤幕露出 3D，并把镜头 gotoHome(765) 飞回档位宏。
 *
 * ★ 三个数为什么是这三个（2026-12-05 两路实测合并后的口径，别再自己改回去）：
 *   ① 遮挡底色 #c6cdd9 / #1b212d —— 不是黑。
 *      原厂这个中性灰蓝白天是 #c7ccd9（加载卡底）、#C5CDDB（SR 整屏），两路采样 rgb 差 ≤2。
 *      用黑盖 = 一路压到亮度 5 再弹回 214，比不盖还刺眼。
 *   ② 撤幕 deadline 1300ms —— 从「抬手那一刻」算起，不是从「盖满」算起。
 *      真 SR 出帧前实测 1004ms 无 present、总 ≥1.2s；早于 1300 撤幕必露加载卡。
 *      注意 419ms 是 Activity Displayed（窗口可见），不是内容出帧，别拿它当依据。
 *      ★ 别把它写成"盖满后再压 1300ms"——那样总长会到 2300ms，用户盯着纯色多 1 秒。
 *   ③ 抬机位 765ms —— 原厂引擎内 CameraBlend 实测常量（30 段落在 761–768）。
 *      1000 是早期按录屏推的假数。上幕提前 300ms 与抬机位重叠：
 *      465 起幕 → 765 抬完 → 885 盖满 → 1300 撤幕，纯色只压 415ms。
 *
 * 遮挡起点是实测的车身轮廓（不是估的）：
 *   x 0.166~0.633w，y 0.517~0.661h，中心 (0.400w, 0.59h)
 *   量自 _shots/r5.png，2560×1440。换机位/换车重测一遍 measure_frame.py。
 *
 * ★ 这层能干什么、不能干什么，必须写清楚：
 *   能 —— 让我们这一侧最后露出的是一块纯色，不是"UI 突然缺一角"的残帧。
 *   不能 —— 盖不住跨 app 的那 200~400ms。我们的 window 一旦进后台，
 *           这个 mask 跟着消失，ADS 还没起来，中间那段只有系统级 overlay 能盖。
 *           所以真要零黑帧，还是得那个 TYPE_APPLICATION_OVERLAY（跟悬浮红绿灯共用一个）。
 *   也不该 —— 别在底上画车道线、画自车、画目标。真 SR 一出帧全部被置换，等于跳两次。
 */
(function () {
  'use strict';

  var WIPE_MS = 420;        // 车身轮廓 → 盖满整屏
  var FADE_MS = 180;        // 撤幕淡出（原厂色差 11 以内，150~200 足够吃掉）
  var REVEAL_AT_MS = 900;   // 自建世界不是外部 ADS：出帧可精确探测，不再需要 1300 的保守值（§29 判据 ≤1100）
  var HANDOFF_MS = 765;     // 抬机位，与 car_full.html 的 HANDOFF_MS 同值
  var WIPE_LEAD_MS = 300;   // 上幕提前量：不等抬机位跑完就开始盖，盖满要赶在 SR 出帧之前
  var WATCHDOG_MS = 3200;   // 迟迟等不到 reveal 就自己擦掉，宁可露一帧也别留一整块底

  // 实测车身轮廓（屏幕比例）。宽高给得比密集区稍松，把车顶和轮胎接地一起包住。
  var CAR = { cx: 0.400, cy: 0.590, w: 0.467, h: 0.280 };

  var THEME = { day: '#c6cdd9', night: '#1b212d' };
  var PRE_COLOR = '#3f4852';  // iframe 未挂/未报色时的幕布底色 = 世界夜间雾色（实拍 #3f4852），避免起幕闪一帧浅灰
  var theme = 'day';
  var maskOverride = '';      // 自建 SR 世界的雾色（srWorld.maskColor()），有值时优先于 THEME

  /* ── 自建 SR 世界（sr_world.html）────────────────────────────────
   * 同一 WebView 里挂一个全屏 iframe 承载自建世界：iframe 预热在 opacity:0，
   * 盖满那一刻再置 1 —— 没有 navigate、没有跨 WebView，不存在黑帧窗口。
   * 幕布底色取世界的雾色，撤幕前后是同一块颜色。 */
  var WORLD_SRC = './sr_world/sr_world.html';
  var WORLD_PRELOAD_MS = 2500;
  /* 不再常驻挂 iframe（§29）：空闲只把字节灌进 HTTP 缓存，文档到幕布开始扩散才建 */
  var WARM_ASSETS = ['/v2/three.min.js', '/v2/GLTFLoader.js', '/v2/car.glb'];
  var WARM_LAZY = false;   // false=空闲预挂（转场快）· true=只预热字节（§29 字面做法）
  var frame = null;
  function worldApi() { try { return frame && frame.contentWindow && frame.contentWindow.srWorld; } catch (e) { return null; } }
  function mountWorld() {
    if (frame) return frame;
    frame = document.createElement('iframe');
    frame.id = 'srWorld';
    frame.style.cssText =
      'position:fixed;left:0;top:0;width:100%;height:100%;border:0;margin:0;padding:0;' +
      'z-index:2147482000;opacity:0;pointer-events:none;background:' + PRE_COLOR;
    frame.addEventListener('load', function () {
      var w = worldApi();
      if (w && w.maskColor) {
        maskOverride = w.maskColor();
        frame.style.background = maskOverride;
        paint();          // 世界报上雾色后把幕布改同色，避免撤幕前后差一档
      }
    });
    frame.src = WORLD_SRC;
    document.body.appendChild(frame);
    return frame;
  }
  function showWorld() {
    mountWorld();
    var w = worldApi();
    if (w && w.maskColor) maskOverride = w.maskColor();
    frame.style.background = maskOverride || PRE_COLOR;
    frame.style.opacity = '1';
    frame.style.pointerEvents = 'auto';
    if (w && w.enter) w.enter();
  }
  function hideWorld() {
    if (!frame) return;
    frame.style.opacity = '0';
    frame.style.pointerEvents = 'none';
    var w = worldApi();
    if (w && w.exit) w.exit();
  }
  /* 退 SR 后销毁，不是 display:none：下次重进重建（§29 判据：iframe 引用归零） */
  function destroyWorld() {
    if (!frame) return;
    var f = frame;
    frame = null;
    maskOverride = '';
    try { f.src = 'about:blank'; } catch (e) {}
    frame = null;
    try { if (f.parentNode) f.parentNode.removeChild(f); } catch (e) {}
    if (!WARM_LAZY) setTimeout(mountWorld, WORLD_PRELOAD_MS);   // 退出即销毁，空闲再预挂回来
  }
  /* 空闲只预热字节：fetch 进 cache，不建文档。等幕布扩散再 mount，省掉常驻 iframe */
  function warmAssets() {
    for (var i = 0; i < WARM_ASSETS.length; i++) {
      try { fetch(WARM_ASSETS[i], { cache: 'force-cache' }).catch(function () {}); } catch (e) {}
    }
  }
  if (WARM_LAZY) { setTimeout(warmAssets, WORLD_PRELOAD_MS); } else { setTimeout(mountWorld, WORLD_PRELOAD_MS); }

  var state = '3d';
  var mask = null;
  var coverScale = 0;
  var wd = 0;
  var holdTimer = 0;
  var tEnter = 0;           // 抬手那一刻。撤幕的 deadline 从这里算，不是从盖满算
  var coveredAt = 0;
  var pendingReveal = false;

  function cubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  function paint() {
    if (!mask) return;
    var c = maskOverride || PRE_COLOR;
    // 96% 内是纯色，最后 4% 只掉一点 alpha，是为了边缘不要出现硬圆圈
    mask.style.background =
      'radial-gradient(closest-side,' + c + ' 96%,' + hexA(c, 0.92) + ' 100%)';
  }

  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  function ensureMask() {
    if (mask) return mask;
    mask = document.createElement('div');
    mask.id = 'srMask';
    mask.style.cssText =
      'position:fixed;pointer-events:none;z-index:2147483000;opacity:0;' +
      'border-radius:50%;will-change:transform,opacity;';
    document.body.appendChild(mask);
    layout();
    paint();
    return mask;
  }

  // 屏幕尺寸变了要重算：把车身框放到屏幕比例位置，再算出"能盖满四角"的缩放倍数
  function layout() {
    if (!mask) return;
    var W = window.innerWidth, H = window.innerHeight;
    var bw = CAR.w * W, bh = CAR.h * H;
    mask.style.width = bw + 'px';
    mask.style.height = bh + 'px';
    mask.style.left = (CAR.cx * W - bw / 2) + 'px';
    mask.style.top = (CAR.cy * H - bh / 2) + 'px';
    var dx = Math.max(CAR.cx * W, W - CAR.cx * W);
    var dy = Math.max(CAR.cy * H, H - CAR.cy * H);
    coverScale = 2 * Math.hypot(dx, dy) / Math.min(bw, bh);
  }

  function scaleTo(k) { mask.style.transform = 'scale(' + k.toFixed(4) + ')'; }

  function clearWatchdog() { if (wd) { clearTimeout(wd); wd = 0; } }
  function clearHold() { if (holdTimer) { clearTimeout(holdTimer); holdTimer = 0; } }

  function startWatchdog() {
    clearWatchdog();
    wd = setTimeout(function () { wd = 0; reveal(); }, WATCHDOG_MS);
  }

  /* 擦满：从车身轮廓长到盖住整屏，盖满那一刻回调 —— 这才是可以换 app 的帧。
   * 60% 就切是不行的，那时还看得见我们的画面，切过去必露馅。 */
  function cover(onCover) {
    ensureMask();
    clearWatchdog();
    clearHold();
    pendingReveal = false;
    paint();
    mask.style.opacity = '1';
    mountWorld();             // §29：幕布开始扩散之后才挂 iframe（此前只预热字节）
    var t0 = performance.now();
    (function step(now) {
      var t = Math.min(1, (now - t0) / WIPE_MS);
      scaleTo(1 + (coverScale - 1) * cubic(t));
      if (t < 1) { requestAnimationFrame(step); return; }
      coveredAt = performance.now();
      if (onCover) onCover();
    })(t0);
  }

  /* 收干净：从盖满缩回车身轮廓，露出来的就是新的底子 */
  function uncover(onDone) {
    ensureMask();
    clearWatchdog();
    clearHold();
    var from = Math.max(1, coverScale);
    var t0 = performance.now();
    (function step(now) {
      var t = Math.min(1, (now - t0) / FADE_MS);
      scaleTo(from + (1 - from) * cubic(t));
      mask.style.opacity = String(1 - t);
      if (t < 1) { requestAnimationFrame(step); return; }
      mask.style.opacity = '0';
      scaleTo(1);
      if (onDone) onDone();
    })(t0);
  }

  /* 只盖底。两段式已经被 enter() 串好了，别在宿主里再串一遍。
   * 自建世界：盖满那一刻把 iframe 置 1 并通知 srWorld.enter()（交接机位 → 巡航机位），
   * 世界已出帧就按 REVEAL_AT_MS 自动撤幕；没就绪则等它 load，再由 watchdog 兜底。 */
  function to(opt) {
    if (state === 'busy') return false;
    opt = opt || {};
    state = 'busy';
    if (!tEnter) tEnter = performance.now();
    // 幕布底色要在起幕前就取到：世界已预热，雾色直接拿；否则起幕那 420ms 会按 day/night 兜底色盖
    var w0 = worldApi();
    if (w0 && w0.maskColor) maskOverride = w0.maskColor();
    cover(function () {
      startWatchdog();
      showWorld();
      whenWorldReady(function () { reveal(); });
      if (opt.onCover) opt.onCover();
      window.__srDone = opt.done || null;
    });
    return true;
  }
  /* 等世界真正出过帧（车模加载完）再撤幕；watchdog 兜底，最多等到 WATCHDOG_MS */
  function whenWorldReady(cb) {
    var w = worldApi();
    if (w && w.isReady && w.isReady()) { cb(); return; }
    if (w && w.ready && typeof w.ready.then === 'function') { w.ready.then(cb, cb); return; }
    var t0 = performance.now();
    (function poll() {
      var w2 = worldApi();
      if ((w2 && w2.isReady && w2.isReady()) || performance.now() - t0 > WATCHDOG_MS) { if (w2 && w2.isReady && w2.isReady()) cb(); return; }
      setTimeout(poll, 100);
    })();
  }

  /* 两段式：抬机位和上幕**重叠**，不是串行。
   * 串行的下场是 765 抬完才开始盖、盖满已经 1185，而真 SR 1000 出头就在往外出，
   * 中间那段左滑的加载卡正好从遮罩没盖到的左侧露出来。
   * 所以上幕提前 WIPE_LEAD_MS 起步：抬机位前 465ms 看得见，885 就盖满，撤幕 1300。 */
  function enter(opt) {
    if (state === 'busy') return false;
    opt = opt || {};
    var ms = opt.ms || HANDOFF_MS;
    var lead = Math.max(0, ms - WIPE_LEAD_MS);
    tEnter = performance.now();
    if (state === 'sr') { uncover(); state = '3d'; }
    if (window.car && typeof window.car.gotoHandoff === 'function') {
      state = 'busy';
      window.car.gotoHandoff(ms, null);
    }
    setTimeout(function () { state = '3d'; to(opt); }, lead);
    return true;
  }

  /* 撤幕。早于 REVEAL_AT_MS 调过来不算数 —— 排到 tap+1300 再擦，
   * 这就是"遮挡保持 ≥1.2s"的落地方式，靠宿主自觉记时是不行的。 */
  function reveal() {
    clearWatchdog();
    var done = window.__srDone;
    var wait = (tEnter ? tEnter + REVEAL_AT_MS : 0) - performance.now();
    if (wait > 0) {
      pendingReveal = true;
      clearHold();
      holdTimer = setTimeout(function () {
        holdTimer = 0;
        if (!pendingReveal) return;
        pendingReveal = false;
        window.__srDone = null;
        uncover(function () { state = 'sr'; tEnter = 0; if (done) done(); });
      }, Math.ceil(wait));
      return true;
    }
    window.__srDone = null;
    uncover(function () { state = 'sr'; tEnter = 0; if (done) done(); });
    return true;
  }

  function back(opt) {
    if (state === 'busy') return false;
    opt = opt || {};
    state = 'busy';
    // 反向：先把画面盖成纯色（这时 ADS 还在前台，用户看到的是它变灰，可以接受），
    // 宿主在这一刻把我们的 Activity 拉回来，再 uncover 露出 3D。
    ensureMask();
    paint();
    mask.style.opacity = '1';
    scaleTo(Math.max(1, coverScale));
    coveredAt = performance.now();
    tEnter = 0;             // 回程不受 SR 那条 deadline 约束，只受 watchdog 兜底
    if (opt.onCover) opt.onCover();
    startWatchdog();
    // 自建世界：盖满即销毁 iframe（§29），再撤幕露出 3D；宿主仍可用 reveal() 手动驱动
    destroyWorld();
    window.__srDone = function () {
      state = '3d';
      // 回桌面：镜头从交接位（车 2.19% / 79.4%）飞回档位宏，与幕布淡出同拍起。
      // gotoHome 走档位宏，宏里没有 s，车会一直停在 0.0467 不放大；
      // 这里用同一组档位宏读数 + 公开 flyTo 签名补 s=1，不改渲染线的文件。
      var c = window.car, mv = (c && typeof c.gearMacro === 'function') ? c.gearMacro() : null;
      if (mv && typeof c.flyTo === 'function') {
        c.flyTo(mv.a, mv.e, mv.z, HANDOFF_MS, mv.f || 0, mv.v || 0, mv.x, 1, mv.r);
      } else if (c && typeof c.gotoHome === 'function') {
        c.gotoHome(HANDOFF_MS);
      }
      if (opt.done) opt.done();
    };
    if (opt.autoReveal !== false) reveal();
    return true;
  }

  function setTheme(t) {
    if (THEME[t]) { theme = t; paint(); }
    return theme;
  }

  window.addEventListener('resize', layout);

  window.srHandoff = {
    enter: enter,
    to: to,
    back: back,
    reveal: reveal,
    theme: function (t) { return t === undefined ? theme : setTheme(t); },
    /* 自建 SR 世界：宿主可直取 srWorld（setTod / setSpeed / setRoute / stats）；
       mask(c) 允许宿主显式指定幕布底色（传 null 恢复跟随世界雾色） */
    world: function () { return worldApi(); },
    mask: function (c) { maskOverride = (c === null || c === undefined) ? '' : String(c); paint(); return maskOverride || (THEME[theme] || THEME.day); },
    worldFrame: function () { return frame; },
    state: function () { return state; },
    /* 实测车身框，供 Kotlin 侧对齐用（比如 overlay 遮罩要跟车身同位置） */
    carBox: function () { return (window.car && window.car.bbox) ? window.car.bbox() : { cx: CAR.cx, cy: CAR.cy, w: CAR.w, h: CAR.h }; },
    /* 三个数摊开给宿主看，方便 logcat 打一行核对 */
    timings: function () { return { wipe: WIPE_MS, fade: FADE_MS, revealAt: REVEAL_AT_MS, handoff: HANDOFF_MS }; }
  };
})();