#!/usr/bin/env python3
"""生成终版 QA contact sheet / 证据图（只读，读取 /tmp/qa_final/raw 与 measurements.json）。"""
import json, os, shutil
from PIL import Image, ImageDraw, ImageFont

RAW = '/tmp/qa_final/raw'
MEAS = json.load(open('/tmp/qa_final/measurements.json'))
OUT = '/workspace/avatr06-hub-jqc01xiq/deliverables/final-qa-20261219'
os.makedirs(OUT, exist_ok=True)
os.makedirs(os.path.join(OUT, 'full', 'preview'), exist_ok=True)
os.makedirs(os.path.join(OUT, 'full', 'rgy'), exist_ok=True)
os.makedirs(os.path.join(OUT, 'full', 'film'), exist_ok=True)

FONT_R = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
FONT_B = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
def font(size, bold=False):
    path = FONT_B if bold else FONT_R
    for idx in (2, 0):
        try:
            return ImageFont.truetype(path, size, index=idx)
        except Exception:
            pass
    return ImageFont.load_default()

BG = (13, 17, 23)
PANEL = (22, 27, 34)
BORDER = (48, 54, 61)
TEXT = (230, 237, 243)
MUTED = (145, 155, 168)
ACCENT = (88, 166, 255)
PASS = (126, 231, 135)
WARN = (255, 123, 114)
GOLD = (255, 210, 90)

def paste_tile(sheet, img_path, box):
    x, y, w, h = box
    im = Image.open(img_path).convert('RGB').resize((w, h), Image.LANCZOS)
    sheet.paste(im, (x, y))
    d = ImageDraw.Draw(sheet)
    d.rectangle([x - 1, y - 1, x + w, y + h], outline=BORDER, width=1)

FORMS = ['T0', 'T1-nav', 'T1-cruise', 'T2', 'T3', 'R', 'CHG', 'voice', 'IMM']
SKIN_ZH = {'night': '夜间皮 night', 'day': '日间皮 day'}

# ---------- 1) forms contact sheet ----------
W = 3600; margin = 40; lab_w = 230; gap = 24
tile_w = (W - 2 * margin - lab_w - gap) // 2
tile_h = round(tile_w * 284 / 4032)
header_h = 118
row_h = tile_h + 26
H = header_h + len(FORMS) * row_h + margin
sheet = Image.new('RGB', (W, H), BG)
d = ImageDraw.Draw(sheet)
d.text((margin, 30), 'avatr06-hub 远端屏 9 形态 × 夜/日 终版样张', font=font(40, True), fill=TEXT)
d.text((margin, 82), 'main@82b90fd / next@82f97ca · 4032×284 · t=13.000s · 默认驾驶模式=舒适 · 只读渲染', font=font(20), fill=MUTED)
x_night = margin + lab_w
x_day = x_night + tile_w + gap
d.text((x_night, header_h - 34), SKIN_ZH['night'], font=font(24, True), fill=ACCENT)
d.text((x_day, header_h - 34), SKIN_ZH['day'], font=font(24, True), fill=ACCENT)
y = header_h
for form in FORMS:
    d.text((margin, y + 12), form, font=font(34, True), fill=TEXT)
    m = MEAS['preview']['forms'][form]['night']
    lines = []
    if m['ring_bbox_diff2']:
        lines.append('环 781/802')
    else:
        lines.append('无环')
    if m['mode_bbox_diff2']:
        lines.append('微标 y71' if m['mode_kind'].startswith('micro') else '大标 y172')
    else:
        lines.append('无模式标')
    if form == 'CHG':
        lines.append('净屏（无墨）')
    if form == 'voice':
        lines.append('T0+语音条')
    if form == 'IMM':
        lines.append('仅歌词+氛围')
    for i, t in enumerate(lines):
        d.text((margin, y + 58 + i * 22), t, font=font(16), fill=MUTED)
    paste_tile(sheet, os.path.join(RAW, 'forms', form, 'night.png'), (x_night, y, tile_w, tile_h))
    paste_tile(sheet, os.path.join(RAW, 'forms', form, 'day.png'), (x_day, y, tile_w, tile_h))
    y += row_h
sheet.save(os.path.join(OUT, 'contact-sheet-forms.png'), optimize=True)
print('saved contact-sheet-forms.png', sheet.size)

# ---------- 2) seam detail contact sheet（裁剪 x700–1120 / y40–220，2×） ----------
CW0, CW1, CY0, CY1 = 700, 1120, 40, 220
scale = 2
cw, ch = (CW1 - CW0) * scale, (CY1 - CY0) * scale
W2 = margin + lab_w + cw + gap + cw + margin
header2 = 142
row_h2 = ch + 34
H2 = header2 + len(FORMS) * row_h2 + margin
sheet2 = Image.new('RGB', (W2, H2), BG)
d2 = ImageDraw.Draw(sheet2)
d2.text((margin, 26), '接缝细节 1:2 裁切（x700–1120 / y40–220）：环 781/802 · 模式标接缝 1042', font=font(34, True), fill=TEXT)
d2.text((margin, 72), '刻度：上/下边青色=781（环心）与 802（环右缘），金色=1042（接缝） · T2/T3/R 微标 y=71 避让导航距离 y111–152', font=font(18), fill=MUTED)
# legend ticks sample
d2.text((margin, 100), 'tick colors:  │ 781 环心  │ 802 环右缘  │ 1042 接缝', font=font(16), fill=ACCENT)
x1 = margin + lab_w
x2 = x1 + cw + gap
d2.text((x1, header2 - 32), SKIN_ZH['night'], font=font(22, True), fill=ACCENT)
d2.text((x2, header2 - 32), SKIN_ZH['day'], font=font(22, True), fill=ACCENT)
y = header2
for form in FORMS:
    d2.text((margin, y + 10), form, font=font(30, True), fill=TEXT)
    m = MEAS['preview']['forms'][form]['night']
    rb = m['ring_bbox_diff2']; mb = m['mode_bbox_diff2']; nb = m['nav_distance_bbox_diff8']
    info_lines = []
    info_lines.append('环 ' + (str(rb) if rb else '—'))
    info_lines.append('模式标 ' + (str(mb) if mb else '—'))
    if nb:
        info_lines.append('导航距离 ' + str(nb))
    if m['mode_nav_gap_y_px'] is not None:
        info_lines.append(f"微标/距离 y gap {m['mode_nav_gap_y_px']}px")
    if rb and mb:
        info_lines.append(f"环-标 gap {mb[0]-rb[2]}px")
    for i, t in enumerate(info_lines):
        d2.text((margin, y + 50 + i * 20), t, font=font(14), fill=MUTED)
    for skin, xoff in (('night', x1), ('day', x2)):
        im = Image.open(os.path.join(RAW, 'forms', form, f'{skin}.png')).convert('RGB').crop((CW0, CY0, CW1, CY1)).resize((cw, ch), Image.LANCZOS)
        sheet2.paste(im, (xoff, y))
        d2.rectangle([xoff - 1, y - 1, xoff + cw, y + ch], outline=BORDER, width=1)
        # ticks at top/bottom (y=40–48 edge safe above content)
        for gx, col in ((781, ACCENT), (802, ACCENT), (1042, GOLD)):
            tx = xoff + (gx - CW0) * scale
            d2.line([tx, y, tx, y + 18], fill=col, width=2)
            d2.line([tx, y + ch - 18, tx, y + ch], fill=col, width=2)
    y += row_h2
sheet2.save(os.path.join(OUT, 'contact-sheet-seam-detail.png'), optimize=True)
print('saved contact-sheet-seam-detail.png', sheet2.size)

# ---------- 3) RGY contact sheet ----------
W3 = 1860
hdr3 = 128
lab3 = 250
gap3 = 24
full_w = (W3 - 2 * margin - lab3 - gap3) // 2
full_h = round(full_w * 284 / 4032)
rgy_states = [('green', '绿灯', 0.400, 24), ('amber', '黄灯', 1.450, 87), ('red', '红灯', 2.450, 147)]
# detail section: crop x720..850 / y38..128, 3x => 390x270
CX0, CX1, CY0r, CY1r = 720, 850, 38, 128
sc3 = 3
dw, dh = (CX1 - CX0) * sc3, (CY1r - CY0r) * sc3
sec1_h = 56 + 3 * (full_h + 30) + 18
sec2_h = 66 + 3 * (dh + 34) + 10
H3 = hdr3 + sec1_h + sec2_h + margin
sheet3 = Image.new('RGB', (W3, H3), BG)
d3 = ImageDraw.Draw(sheet3)
d3.text((margin, 26), '红绿灯 RGY 三态 × 夜/日（demo=light-rgy · form=T1-nav · 4.00s@60fps）', font=font(32, True), fill=TEXT)
d3.text((margin, 72), '静帧：绿 0.400s/f24 · 黄 1.450s/f87 · 红 2.450s/f147 · 环 781/802 · D-21 黄灯无数字（数字盒墨像素=0）', font=font(18), fill=MUTED)
d3.text((margin, 100), '下方 3× 细节：x720–850 / y38–128；环墨框夜 [759,50,802,117] / 日 [756,49,802,120/121]', font=font(16), fill=MUTED)
y = hdr3
d3.text((margin + lab3, y), SKIN_ZH['night'], font=font(22, True), fill=ACCENT)
d3.text((margin + lab3 + full_w + gap3, y), SKIN_ZH['day'], font=font(22, True), fill=ACCENT)
y += 34
for st, zh, tc, fr in rgy_states:
    d3.text((margin, y + full_h // 2 - 24), f'{zh} {st}', font=font(26, True), fill=TEXT)
    d3.text((margin, y + full_h // 2 + 8), f't={tc:.3f}s · f{fr}', font=font(16), fill=MUTED)
    paste_tile(sheet3, os.path.join(RAW, 'rgy', f'night_{st}.png'), (margin + lab3, y, full_w, full_h))
    paste_tile(sheet3, os.path.join(RAW, 'rgy', f'day_{st}.png'), (margin + lab3 + full_w + gap3, y, full_w, full_h))
    y += full_h + 30
y += 18
# detail section
d3.line([margin, y, W3 - margin, y], fill=BORDER, width=1)
y += 14
d3.text((margin, y), '环细节 3×（夜 / 日）', font=font(24, True), fill=TEXT)
y += 38
dx_n = margin + lab3
dx_d = dx_n + dw + gap3
d3.text((dx_n, y), '夜', font=font(18, True), fill=ACCENT)
d3.text((dx_d, y), '日', font=font(18, True), fill=ACCENT)
y += 28
for st, zh, tc, fr in rgy_states:
    d3.text((margin, y + dh // 2 - 34), f'{zh}', font=font(34, True), fill=TEXT)
    d3.text((margin, y + dh // 2 + 10), f'{tc:.3f}s · f{fr}', font=font(16), fill=MUTED)
    for skin, xoff in (('night', dx_n), ('day', dx_d)):
        im = Image.open(os.path.join(RAW, 'rgy', f'{skin}_{st}.png')).convert('RGB').crop((CX0, CY0r, CX1, CY1r)).resize((dw, dh), Image.LANCZOS)
        sheet3.paste(im, (xoff, y))
        d3.rectangle([xoff - 1, y - 1, xoff + dw, y + dh], outline=BORDER, width=1)
    xmeta = dx_d + dw + gap3
    m_n = MEAS['rgy']['states']['night'][st]
    m_d = MEAS['rgy']['states']['day'][st]
    meta_lines = [
        f"night: bbox {m_n['ring_bbox_diff2']} · 数字墨 {m_n['number_ink_px']}px · 环色相 {m_n['ring_hue_deg']}° · 标签 {m_n['label_hue_deg']}° / CR {m_n['label_cr_p99_p10']}",
        f"day  : bbox {m_d['ring_bbox_diff2']} · 数字墨 {m_d['number_ink_px']}px · 环色相 {m_d['ring_hue_deg']}° · 标签 {m_d['label_hue_deg']}° / CR {m_d['label_cr_p99_p10']}",
        f"layers: showNumber={m_n['layers'][0]['showNumber']} · remainSec=4 · 环心拟合 {m_n['ring_center_fit']['cx']},{m_n['ring_center_fit']['cy']}",
    ]
    if st == 'amber':
        meta_lines.append('D-21：黄灯 remainSec=4 非空但不出数字；数字盒墨像素=0')
    for i, t in enumerate(meta_lines):
        d3.text((xmeta, y + 22 + i * 26), t, font=font(15), fill=(PASS if (st != 'amber' or i == 3) else MUTED))
    y += dh + 34
sheet3.save(os.path.join(OUT, 'contact-sheet-rgy.png'), optimize=True)
print('saved contact-sheet-rgy.png', sheet3.size)

# ---------- 4) film spot-check contact sheet ----------
FX0, FX1, FY0, FY1 = 500, 1150, 30, 230
sc4 = 1.5
fw, fh = int((FX1 - FX0) * sc4), int((FY1 - FY0) * sc4)
W4 = margin + 230 + fw + gap + fw + margin
hdr4 = 132
row_h4 = fh + 62
H4 = hdr4 + 2 * row_h4 + margin
sheet4 = Image.new('RGB', (W4, H4), BG)
d4 = ImageDraw.Draw(sheet4)
d4.text((margin, 24), '影片路径抽查：T2 (t=13.000s) / T1-nav (t=17.000s) · navLabel 与环避让检查', font=font(32, True), fill=TEXT)
d4.text((margin, 68), '裁剪 x500–1150 / y30–230（1.5×）· 绿框=环 [759,50,802,117] · 黄框=navLabel · 红框=重叠区', font=font(17), fill=MUTED)
d4.text((margin, 94), '发现：T1-nav t=17.0s navLabel [703,83,824,102] 与环重叠 26px（bbox [784,87,796,102]）；T2 t=13.0s label [545,83,666,102] 无重叠（gap 92px）', font=font(17), fill=WARN)
x1 = margin + 230
x2 = x1 + fw + gap
d4.text((x1, hdr4 - 30), SKIN_ZH['night'], font=font(21, True), fill=ACCENT)
d4.text((x2, hdr4 - 30), SKIN_ZH['day'], font=font(21, True), fill=ACCENT)
y = hdr4
for tt, title in (('13.0', 'T2 · t=13.0s'), ('17.0', 'T1-nav · t=17.0s')):
    d4.text((margin, y + 12), title, font=font(24, True), fill=(WARN if tt == '17.0' else PASS))
    d4.text((margin, y + 50), '微标 [1002,54,1041,73]', font=font(15), fill=MUTED)
    d4.text((margin, y + 72), '距离 [846,111,1017,152]', font=font(15), fill=MUTED)
    d4.text((margin, y + 94), 'y gap 37px · 重叠 0', font=font(15), fill=MUTED)
    for skin, xoff in (('night', x1), ('day', x2)):
        im = Image.open(os.path.join(RAW, 'film', f'{skin}_t{tt}.png')).convert('RGB').crop((FX0, FY0, FX1, FY1)).resize((fw, fh), Image.LANCZOS)
        sheet4.paste(im, (xoff, y))
        d4.rectangle([xoff - 1, y - 1, xoff + fw, y + fh], outline=BORDER, width=1)
        def crop_box(b, col):
            bx0 = xoff + int((b[0] - FX0) * sc4); by0 = y + int((b[1] - FY0) * sc4)
            bx1 = xoff + int((b[2] - FX0) * sc4); by1 = y + int((b[3] - FY0) * sc4)
            d4.rectangle([bx0, by0, bx1, by1], outline=col, width=2)
        crop_box([759, 50, 802, 117], (80, 220, 150))
        if tt == '13.0':
            crop_box([545, 83, 666, 102], GOLD)
        else:
            crop_box([703, 83, 824, 102], GOLD)
            crop_box([784, 87, 796, 102], WARN)
    y += row_h4
sheet4.save(os.path.join(OUT, 'contact-sheet-film-spotcheck.png'), optimize=True)
print('saved contact-sheet-film-spotcheck.png', sheet4.size)

# ---------- 5) anomaly evidence zoom ----------
AX0, AX1, AY0, AY1 = 640, 880, 35, 145
sc5 = 4
aw, ah = (AX1 - AX0) * sc5, (AY1 - AY0) * sc5
W5 = margin * 2 + aw * 2 + 30
H5 = 130 + ah + 90 + margin
sheet5 = Image.new('RGB', (W5, H5), BG)
d5 = ImageDraw.Draw(sheet5)
d5.text((margin, 24), '异常 A-01 证据：影片 T1-nav t=17.000s · navLabel 与红绿灯环 /「绿灯」标签重叠 26px', font=font(30, True), fill=WARN)
d5.text((margin, 68), '左：夜间皮 · 右：日间皮（影片日间提亮皮仅改底，信息层 tx 与夜间逐像素相同）· 裁剪 x640–880 / y35–145 · 4×', font=font(16), fill=MUTED)
for i, skin in enumerate(('night', 'day')):
    xoff = margin + i * (aw + 30)
    im = Image.open(os.path.join(RAW, 'film', f'{skin}_t17.0.png')).convert('RGB').crop((AX0, AY0, AX1, AY1)).resize((aw, ah), Image.LANCZOS)
    sheet5.paste(im, (xoff, 110))
    d5.rectangle([xoff - 1, 109, xoff + aw, 110 + ah], outline=BORDER, width=1)
    d5.text((xoff + 8, 112), f'{skin} · t=17.000s', font=font(16, True), fill=ACCENT)
    def cbox(b, col, w=2):
        bx0 = xoff + int((b[0] - AX0) * sc5); by0 = 110 + int((b[1] - AY0) * sc5)
        bx1 = xoff + int((b[2] - AX0) * sc5); by1 = 110 + int((b[3] - AY0) * sc5)
        d5.rectangle([bx0, by0, bx1, by1], outline=col, width=w)
    cbox([759, 50, 802, 117], (80, 220, 150), 2)
    cbox([703, 83, 824, 102], GOLD, 2)
    cbox([784, 87, 796, 102], WARN, 3)
    ly = 110 + ah + 12
    d5.text((xoff, ly), '绿框 环 [759,50,802,117] · 黄框 navLabel [703,83,824,102] · 红框重叠 [784,87,796,102]', font=font(14), fill=TEXT)
    d5.text((xoff, ly + 22), '重叠像素 26px（环下弧 +「绿灯」标签与「右转」交叉）', font=font(14), fill=WARN)
sheet5.save(os.path.join(OUT, 'anomaly-film-t1nav-overlap.png'), optimize=True)
print('saved anomaly-film-t1nav-overlap.png', sheet5.size)

# ---------- 6) copy full-res frames ----------
for form in FORMS:
    for skin in ('night', 'day'):
        shutil.copyfile(os.path.join(RAW, 'forms', form, f'{skin}.png'), os.path.join(OUT, 'full', 'preview', f'{form}_{skin}.png'))
for skin in ('night', 'day'):
    for st in ('green', 'amber', 'red'):
        shutil.copyfile(os.path.join(RAW, 'rgy', f'{skin}_{st}.png'), os.path.join(OUT, 'full', 'rgy', f'rgy_{skin}_{st}.png'))
    for t in ('12.0', '13.0', '17.0'):
        shutil.copyfile(os.path.join(RAW, 'film', f'{skin}_t{t}.png'), os.path.join(OUT, 'full', 'film', f'film_{skin}_t{t}.png'))
print('copied full frames')
