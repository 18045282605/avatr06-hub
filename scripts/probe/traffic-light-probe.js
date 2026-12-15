'use strict';
/*
 * 红绿灯探针 · Frida 代理（不改包）
 * 由 traffic-light-probe.ps1 以 `frida -U -p <pid> -l traffic-light-probe.js -o <log>` 拉起。
 *
 * 做三件事：
 *   1. 用 java.lang.reflect.Proxy 给 IGuideInfoListener / ICruiseInfoListener 挂第二个监听器；
 *   2. 只处理 onTrafficLightInfoUpdated / onRawTrafficLightInfoUpdated / onTurnInfoUpdated，其余回调返回默认值；
 *   3. 反射读四层灯结构与 TurnInfo，按 `PXPROBE|{json}` 一行一条输出。
 * 不保证百度自身日志存在；字段值全部由本脚本反射得到。
 */

(function () {
  var PREFIX = 'PXPROBE|';
  var seq = 0;

  function log(obj) {
    try {
      console.log(PREFIX + JSON.stringify(obj));
    } catch (e) {
      try { console.log(PREFIX + '{"kind":"error","msg":"json failed"}'); } catch (e2) { }
    }
  }

  function className(o) {
    try { return o.getClass().getName(); } catch (e) { return typeof o; }
  }

  function field(obj, name) {
    if (obj === null || obj === undefined) { return null; }
    var cls = null;
    try { cls = obj.getClass(); } catch (e) { cls = null; }
    while (cls !== null) {
      try {
        var f = cls.getDeclaredField(name);
        f.setAccessible(true);
        return f.get(obj);
      } catch (e) {
        try { cls = cls.getSuperclass(); } catch (e2) { cls = null; }
      }
    }
    try {
      var v = obj[name];
      if (v !== null && v !== undefined && typeof v.value !== 'undefined') { return v.value; }
    } catch (e3) { }
    return null;
  }

  function toArray(list) {
    var out = [];
    if (list === null || list === undefined) { return out; }
    try {
      var n = list.size();
      for (var i = 0; i < n && i < 32; i++) { out.push(list.get(i)); }
      return out;
    } catch (e) { }
    try {
      var len = list.length;
      for (var j = 0; j < len && j < 32; j++) { out.push(list[j]); }
    } catch (e2) { }
    return out;
  }

  function num(v) {
    if (v === null || v === undefined) { return null; }
    if (typeof v === 'number') { return v; }
    if (typeof v === 'boolean') { return v ? 1 : 0; }
    try {
      var s = v.toString();
      var n = Number(s);
      if (!isNaN(n)) { return n; }
    } catch (e) { }
    return null;
  }

  function bool(v) {
    if (v === null || v === undefined) { return null; }
    if (typeof v === 'boolean') { return v; }
    try {
      var s = v.toString();
      if (s === 'true') { return true; }
      if (s === 'false') { return false; }
    } catch (e) { }
    var n = num(v);
    return n === null ? null : n !== 0;
  }

  function str(v) {
    if (v === null || v === undefined) { return null; }
    try { return v.toString(); } catch (e) { return null; }
  }

  function point(p) {
    if (p === null || p === undefined) { return null; }
    var out = {};
    ['lat', 'lon', 'latitude', 'longitude'].forEach(function (k) {
      var v = field(p, k);
      if (v !== null) { out[k] = num(v); }
    });
    if (Object.keys(out).length === 0) {
      ['getLatitude', 'getLongitude'].forEach(function (m) {
        try { out[m] = num(p[m]()); } catch (e) { }
      });
    }
    if (Object.keys(out).length === 0) {
      var t = str(p);
      if (t !== null) { out.text = t; }
    }
    return out;
  }

  function dumpPos(p) {
    if (p === null || p === undefined) { return null; }
    var out = { cls: className(p) };
    ['gcjll', 'wgsll', 'bdll', 'bdmc'].forEach(function (k) {
      var v = field(p, k);
      if (v === null) {
        try { v = p['get' + k.charAt(0).toUpperCase() + k.slice(1)](); } catch (e) { v = null; }
      }
      out[k] = point(v);
    });
    var dt = field(p, 'defaultType');
    out.defaultType = num(dt);
    return out;
  }

  function dumpInfo(info) {
    var out = { cls: className(info), lights: [] };
    var l1 = toArray(field(info, 'mTrafficLights'));
    for (var i = 0; i < l1.length; i++) {
      var crosses = toArray(field(l1[i], 'mCrossLights'));
      var lightOut = { i: i, crosses: [] };
      for (var j = 0; j < crosses.length; j++) {
        var cl = crosses[j];
        var dirs = toArray(field(cl, 'mDirectionLights'));
        var crossOut = {
          i: j,
          isCurCross: bool(field(cl, 'isCurCross')),
          index: num(field(cl, 'mCrossIndex')),
          dirs: []
        };
        for (var k = 0; k < dirs.length; k++) {
          var dl = dirs[k];
          var periods = toArray(field(dl, 'mPeriodLights')).map(function (pl) {
            return {
              type: num(field(pl, 'mLightType')),
              sec: num(field(pl, 'mRemainSec')),
              end: num(field(pl, 'mEndCountdownTime')),
              show: bool(field(pl, 'mShowCountDown')),
              blinkShow: bool(field(pl, 'mBlinkShowCountDown')),
              period: num(field(pl, 'mPeriod'))
            };
          });
          crossOut.dirs.push({
            dir: num(field(dl, 'mLightDirection')),
            target: bool(field(dl, 'mTargetDirection')),
            dist: num(field(dl, 'mRemainDist')),
            id: str(field(dl, 'mLightId')),
            index: num(field(dl, 'mCrossIndex')),
            showIndex: num(field(dl, 'mShowIndex')),
            pos: dumpPos(field(dl, 'mPos')),
            periods: periods
          });
        }
        lightOut.crosses.push(crossOut);
      }
      out.lights.push(lightOut);
    }
    return out;
  }

  function dumpTurns(list) {
    return toArray(list).slice(0, 8).map(function (t) {
      return {
        turnKind: num(field(t, 'turnKind')),
        turnKindType: num(field(t, 'turnKindType')),
        directionName: str(field(t, 'directionName')),
        roadName: str(field(t, 'roadName')),
        dist: num(field(t, 'distanceToNextTurn')),
        isStraight: bool(field(t, 'isStraight'))
      };
    });
  }

  function deviceNow() {
    try { return Number(Date.now()); } catch (e) { return 0; }
  }

  function deviceElapsed() {
    try { return num(Java.use('android.os.SystemClock').elapsedRealtime()); } catch (e) { return null; }
  }

  function devicePid() {
    try { return num(Java.use('android.os.Process').myPid()); } catch (e) { return null; }
  }

  function emitLight(mode, method, info) {
    seq++;
    var now = deviceNow();
    log({
      kind: 'light',
      seq: seq,
      t: now,
      wallMs: now,
      elapsedMs: deviceElapsed(),
      pid: devicePid(),
      mode: mode,
      method: method,
      info: dumpInfo(info)
    });
  }

  function emitTurn(mode, list) {
    seq++;
    log({
      kind: 'turn',
      seq: seq,
      t: deviceNow(),
      wallMs: deviceNow(),
      mode: mode,
      turns: dumpTurns(list)
    });
  }

  function defaultReturn(typeName) {
    switch (typeName) {
      case 'void': return null;
      case 'boolean': return false;
      case 'byte':
      case 'short':
      case 'int':
      case 'long':
      case 'float':
      case 'double':
      case 'char': return 0;
      default: return null;
    }
  }

  function findIface(simple) {
    var candidates = [
      'com.baidu.mapautosdk.autoapi.guide.listener.' + simple,
      'com.baidu.mapautosdk.autoapi.guide.' + simple,
      'com.baidu.mapautosdk.autoapi.' + simple
    ];
    for (var i = 0; i < candidates.length; i++) {
      try { Java.use(candidates[i]); return candidates[i]; } catch (e) { }
    }
    var found = null;
    try {
      Java.enumerateLoadedClassesSync().forEach(function (n) {
        if (found === null && n.split('.').pop() === simple) { found = n; }
      });
    } catch (e2) { }
    return found;
  }

  function makeHandler(tag) {
    var clsName = 'com.avatr.probe.RLHandler' + tag + '_' + Math.floor(Math.random() * 1000000);
    return Java.registerClass({
      name: clsName,
      implements: [Java.use('java.lang.reflect.InvocationHandler')],
      methods: {
        invoke: function (proxy, method, args) {
          var name = '';
          try { name = method.getName(); } catch (e) { }
          try {
            if (name === 'onTrafficLightInfoUpdated' || name === 'onRawTrafficLightInfoUpdated') {
              emitLight(tag, name, (args && args.length > 0) ? args[0] : null);
            } else if (name === 'onTurnInfoUpdated') {
              emitTurn(tag, (args && args.length > 0) ? args[0] : null);
            }
          } catch (e2) {
            log({ kind: 'error', where: 'invoke', msg: String(e2) });
          }
          var rt = 'void';
          try { rt = method.getReturnType().getName(); } catch (e3) { }
          return defaultReturn(rt);
        }
      }
    });
  }

  function register(mode) {
    var controller = null;
    try {
      var Ctl = Java.use('com.baidu.mapautosdk.autoapi.guide.BMAGuidanceController');
      controller = Ctl.getInstance();
    } catch (e) {
      log({ kind: 'error', where: 'controller', msg: String(e) });
      return;
    }
    var simple = mode === 'guide' ? 'IGuideInfoListener' : 'ICruiseInfoListener';
    var ifaceName = findIface(simple);
    if (ifaceName === null) {
      log({ kind: 'error', where: 'iface', msg: 'not found: ' + simple });
      return;
    }
    try {
      var Iface = Java.use(ifaceName);
      var Handler = makeHandler(mode);
      var handler = Handler.$new();
      var loader = Iface.class.getClassLoader();
      var classArray = Java.array('java.lang.Class', [Iface.class]);
      var proxy = Java.use('java.lang.reflect.Proxy').newProxyInstance(loader, classArray, handler);
      var casted = Java.cast(proxy, Iface);
      var methodName = mode === 'guide' ? 'addGuideInfoListenerOnMainThread' : 'addCruiseInfoListenerOnMainThread';
      controller[methodName](casted);
      log({
        kind: 'hello',
        seq: 0,
        t: deviceNow(),
        pid: devicePid(),
        mode: mode,
        iface: ifaceName,
        register: methodName,
        ok: true
      });
    } catch (e2) {
      log({ kind: 'error', where: 'register', mode: mode, msg: String(e2) });
    }
  }

  Java.perform(function () {
    try {
      log({ kind: 'hello', seq: 0, t: deviceNow(), pid: devicePid(), mode: 'boot', iface: null, register: null, ok: true });
      register('guide');
      register('cruise');
    } catch (e) {
      log({ kind: 'error', where: 'boot', msg: String(e) });
    }
  });
})();
