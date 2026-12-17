# 日间背景层方案 + 本地图像模型提示词包

> 用途：只做 4032×284 日间正极性（亮底深墨）背景底板，供本地高级图像模型出图。背景层不含文字、UI、车辆、建筑轮廓。
>
> 回归基线：日间信息层现样张主文字 12.99:1、次级 8.90:1、发丝线暗度差 202.3、带外越界 0。新背景不得把这些数值拉低。
>
> 状态：方向与阈值建议稿，不是验收记录。每张成图出图后单独填一条验收，不复用旧结论。

## 0. 共同硬约束（先看这一页）

| 项 | 口径 |
| --- | --- |
| 画幅 | 4032×284，精确宽高比 14.197:1（约 14.2:1） |
| 内容带 | y=48–236，高 188px；上下各 48px 为系统带 |
| 地平线 | y=172，即画高 60.6%；内容带内上方 124px、下方 64px |
| 主角位 | x=2016（画面 50%）；舞台区 x=1616–2416，宽 800px，约占画宽 19.8% |
| 左侧静区 | x=0–404、y=60–236；覆盖 BAY（0–300, 60–200）、车速覆盖区（57–243, 87–184）、BAR（40–404, 218–236）。只许低细节，不放高对比纹理 |
| luma 口径 | sRGB 8bit，Y′ = 0.2126R + 0.7152G + 0.0722B，0–255 |
| 亮度硬线 | 内容带中位 luma 195–235；清空区（本层无字，即整条内容带）最低 luma ≥195 |
| 层级硬线 | 舞台区局部对比低；中段/右翼中位比 ≤1.6×；舞台区不得形成独立视觉中心，全幅不得出现硬边、可命名的视觉焦点 |
| 视觉禁令 | 文字、UI、车辆/建筑轮廓；条纹、网格、点阵、规律重复纹理；霓虹辉光、发光粒子、光斑堆砌；暗角；硬边与硬切 |
| 第一法则 | 本层是 z0 静态底板，不新增时间事件、不做图层硬切。若后续让它参与动态，只允许整体亮度与色温的慢速呼吸，不做几何位移 |

本方案的核心方法只有一句：**层次来自光、材质和光学，不来自往画面里加东西。** 三个方向里的“暗部”都是相对低亮，仍须高于 195，不是深墨或阴影。

## 1. 三个方向速览

| 方向 | 一句话 | 层次来源 | 主亮部 | 相对暗部 | 与夜间皮的关系 |
| --- | --- | --- | --- | --- | --- |
| 晨雾漫射 / Morning Haze Diffusion | 光在薄雾里慢慢衰减 | 空气散射 + 清晰度梯度 | 右翼 x=2900–3500、y=70–150；地平线下 x=2600–3400 的淡次级提亮 | 左外翼与左下外翼 x=500–1200 | 夜间极光/柔光场的白天面：同一冷蓝—暖白语言，由“发光”改为“散射” |
| 棉纸侧光 / Raking Light on Cotton Paper | 贴近纸面的掠射光把纤维轻轻挑起 | 单一材质微浮雕 + 干爽侧光 | 右翼 x=2600–3400、y=70–165 | 左外翼与左下外翼 x=500–1300 | 夜间胶片颗粒的触觉转译：保留克制颗粒，把噪点换成纸纤维 |
| 薄水镜反 / Thin Water Film Skylight | 极薄水膜把天光摊成一整片宽缓反光 | 哑光矿物底 + 水膜反射的光学双层 | 右翼地平线下 x=2700–3600、y=176–206；右上 x=2900–3500 的淡天光 | 左上与左下外翼 x=500–1200 | 夜间湿地面/倒影母题的直系白天面：同一湿面反光语言，翻成正极性 |

选择建议：想要最稳、最接近夜间皮气质，先看**晨雾漫射**；想要“摸得到的质感”且不怕纸感，看**棉纸侧光**；想要最明确的昼夜对应、但能接受更高控制难度，看**薄水镜反**。

---

## 2. 方向一：晨雾漫射（Morning Haze Diffusion）

**层次怎么来的**：不靠任何物体，靠三个连续变化叠出纵深——光从右上方进入后随距离衰减、清晰度从右外翼向中心递减、色温从暖白极缓地降到冷雾灰。层次是“光的浓度差”，不是“画了远近景”。

**亮部**：右翼 x=2900–3500、y=70–150，暖白到浅米白，目标 luma 226–234；右翼地平线下方 x=2600–3400、y=176–205 有一片很淡的次级提亮，222–230。

**相对暗部**：左外翼 x=500–1100、y=70–150，目标 198–204；左下外翼 x=500–1200、y=185–230，目标 200–207。最左端 x=0–404、y=60–236 保持 202–212 的均匀平缓，不做暗角。

**舞台与地平线**：舞台 x=1616–2416 是整幅最平静的发光留白，目标 210–220；y=172 是上方空气与下方较沉雾层的柔和密度转折，不是线。

**气压与颗粒**：低压、潮湿、安静的清晨；极细、均匀、低幅度的胶片状空气颗粒，不结团、不成点阵。

**与夜间皮的关系**：是同一套光场语言的白天面。夜间用暗底上的冷蓝—暖白极光柔光带表达情绪；白天把同一条光场翻成高调，光源从“自己发光”变成“被雾散射”，方向与冷暖关系不变。

### 中文提示词（可直接复制）

```text
一幅 4032×284 像素（约 14.2:1）的超宽横向抽象背景底板；只表现连续的空气、薄雾与散射光，不出现任何可辨认的物体、文字、界面或轮廓。地平线固定在距画面顶部 172 像素处（画面高度的 60.6%；在 y=48–236 的内容带内，上方 124 像素、下方 64 像素）：上方是通透而略带湿度的晨间空气，下方是更沉、更密的低层雾面；交界不是硬线，而是一条非常柔和的密度与色温转折。主光从画面右上方之外以低角度进入，被薄雾充分散射：右翼 x=2900–3500、y=70–150 是整幅最宽的柔和亮区，呈暖白到浅米白，明亮但不过曝，没有局部焦点；右翼地平线下方 x=2600–3400、y=176–205 有一片很淡的次级提亮。相对暗部只在左外翼 x=500–1100、y=70–150 与左下外翼 x=500–1200、y=185–230，为低饱和冷雾灰，整体仍保持高调，绝不压向深灰或黑；整幅是浅亮底，没有暗区或阴影。画面中央 x=1616–2416 是整幅最平静的发光区，没有局部高对比细节；最左端 x=0–404、y=60–236 保持均匀低细节，不放纹理团或亮暗跳变。整体是低压、潮湿、安静的清晨空气感，像光在厚薄均匀的雾里慢慢衰减；色彩近中性，暖白与冷雾灰之间极缓过渡，饱和度很低。颗粒为极细、均匀、低幅度的胶片状空气颗粒，不形成点阵、条纹或重复纹理。画面一镜到底、连续无缝，不做暗角、不做光斑、不做发光粒子、不做任何规则图案；上下各 48 像素只延续同一材质，不放新细节。
```

### 英文提示词（可直接复制）

```text
A 4032×284 px (about 14.2:1) ultra-wide horizontal abstract background plate showing only continuous air, thin haze and diffused daylight; no recognizable objects, text, UI, silhouettes or symbols. The horizon sits exactly 172 px below the top edge (60.6% of frame height; within the active band y=48–236 it leaves 124 px above and 64 px below): above it is clear, slightly humid morning air, below it a denser, quieter low layer of haze; the meeting is a very soft shift in density and color temperature, never a hard line. Low-angle light enters from outside the upper-right edge and is fully scattered by the haze: the right wing around x=2900–3500, y=70–150 holds the broadest soft bright zone, warm off-white to pale cream, luminous but never blown out and with no local focal point; a faint secondary lift sits just below the horizon around x=2600–3400, y=176–205. Relative darks exist only in the outer left wing around x=500–1100, y=70–150 and lower-left around x=500–1200, y=185–230, as low-saturation cool mist grey that stays high-key and never drops toward charcoal; the entire frame is a bright pale base with no dark areas or shadows. The central 20% (x=1616–2416) is the calmest luminous zone, smooth and low in local contrast; the leftmost 10% (x<404) stays flat and quiet with no clustered texture or abrupt light/dark shifts. Low-pressure, humid, still early-morning air; light decays slowly through an even mist. Near-neutral palette, very low saturation, slow transition between warm white and cool mist grey. Ultra-fine, even, low-amplitude film-like atmospheric grain with no dot matrix, stripes or repeating pattern. One continuous seamless exposure; no vignette, no bokeh, no glowing particles, no regular pattern; keep the top and bottom 48 px as quiet continuations of the same material.
```

---

## 3. 方向二：棉纸侧光（Raking Light on Cotton Paper）

**层次怎么来的**：整幅只有一种材质——冷压未涂布棉纸。层次来自纸面细短纤维和极小凹坑在掠射光下的明暗微差，以及清晰度从右外翼向中心递减。不加入任何图案、压纹或第二材质。

**亮部**：右翼 x=2600–3400、y=70–165，纸纤维被侧光轻挑，形成暖中性纸白，目标 226–233。

**相对暗部**：左外翼 x=500–1200、y=70–170，目标 198–205；左下外翼 x=500–1300、y=180–230，目标 200–208。最左端 x=0–404、y=60–236 被光洗平，保持 202–212。

**舞台与地平线**：舞台 x=1616–2416 的纸面被柔光洗平，目标 209–221，摸得到材质但看不到明显起伏；y=172 只是上方偏冷受光纸面与下方略暖吸光纸面的柔和转折，不是折痕、不是线。

**气压与颗粒**：高压、干燥、清透的空气；颗粒不是数字噪点，而是随机、不重复的纸纤维与极细纸粉，尺度小、幅度低。

**与夜间皮的关系**：不是同一套光，而是同一套颗粒纪律的白天面。夜间靠胶片颗粒与湿地面建立触感；白天把“数字胶片噪点”换成“纸纤维触感”，从发光转向触觉层次，同样克制。

### 中文提示词（可直接复制）

```text
一幅 4032×284 像素（约 14.2:1）的超宽横向抽象背景底板，画面只有一整张连续的冷压未涂布棉纸的表面与掠过它的低角度光，不出现任何可辨认的物体、文字、界面或轮廓。地平线固定在距顶部 172 像素（60.6% 高度；在 y=48–236 的内容带内，上方 124 像素、下方 64 像素）：上方是干爽、略冷、受光更充分的纸面，下方是吸光略多、色温略暖、纹理更沉的纸面；y=172 处只有一条极柔和的受光与吸光转折，不是折痕、不是线。光从画面右上方以几乎贴面的掠射角自右向左扫过：右翼 x=2600–3400、y=70–165 的纸纤维被侧光轻轻挑起，形成暖中性纸白的亮部，明亮但克制；中央 x=1616–2416 的纸面被柔光洗平，摸得到材质但看不到明显起伏，是整幅最安静的区域。相对暗部在左外翼 x=500–1200、y=70–170 与左下外翼 x=500–1300、y=180–230，只是纸纤维微凹处的浅冷灰，整体仍保持高调，绝不压向深灰或黑；整幅是浅亮底，没有暗区或阴影；最左端 x=0–404、y=60–236 被光洗得均匀平缓，不出现高对比纤维团。纸面有细短、随机、不重复的棉纤维与极小凹坑，手感干、松、细腻，像高级艺术纸的冷压表面，而不是布纹、网格或颗粒噪点；纤维的清晰度从右外翼向中心递减，中心几乎只剩柔雾般的触感。整体是高压、干燥、清透、克制的空气感，光很干净，没有湿气；颜色为中性棉白到浅冷灰，略暖但不发黄、不做旧。颗粒是纸纤维本身的微起伏与极细的随机纸粉，尺度细小、幅度克制，绝不形成点阵或重复图案。一镜到底、连续无缝，不做暗角、不做高光点、不做任何规则纹理；上下各 48 像素只延续同一纸面，不放新细节。
```

### 英文提示词（可直接复制）

```text
A 4032×284 px (about 14.2:1) ultra-wide horizontal abstract background plate showing only one continuous sheet of cold-pressed uncoated cotton paper and low-angle raking light; no recognizable objects, text, UI, silhouettes or symbols. The horizon sits exactly 172 px below the top edge (60.6% of frame height; within the active band y=48–236 it leaves 124 px above and 64 px below): above it lies dry, slightly cooler paper that catches more light; below it a slightly warmer, more absorbent band of the same paper with a quieter surface; at y=172 there is only an extremely soft light-absorption turn, never a fold, crease or line. Light skims from just outside the upper-right edge at a very shallow grazing angle, traveling right to left: the paper fibers on the right wing around x=2600–3400, y=70–165 catch a gentle warm-neutral paper-white highlight, bright yet restrained; the central 20% (x=1616–2416) is washed smooth by the light, tactile but with almost no visible relief, the quietest zone in the frame. Relative darks appear only in the outer left wing around x=500–1200, y=70–170 and lower-left around x=500–1300, y=180–230, as pale cool-grey micro-shadows in the fiber valleys, staying high-key and never dropping toward charcoal; the entire frame is a bright pale base with no dark areas or shadows; the leftmost 10% (x<404) stays evenly washed and low-detail, with no high-contrast fiber clusters. The paper has fine, short, random, non-repeating cotton fibers and tiny pits, dry and softly toothy like premium cold-pressed art paper — not canvas weave, not linen, not a grid, not digital noise. Fiber definition fades gradually from the right outer wing toward the center, where it becomes an almost soft matte veil. High-pressure, dry, clear, restrained air; clean light with no humidity. Neutral cotton white to pale cool grey, barely warm, never yellowed or vintage. Micro-grain comes from paper tooth and ultra-fine random paper dust, small in scale and low in amplitude, with no halftone or repeating pattern. One continuous seamless exposure; no vignette, no specular spots, no regular texture; keep the top and bottom 48 px as quiet continuations of the same paper.
```

---

## 4. 方向三：薄水镜反（Thin Water Film Skylight）

**层次怎么来的**：两层光学结构——画面下方是一整片横向铺满、无墙沿的浅色哑光矿物面，上面覆一层极薄水膜，上方是清透天光。水膜厚度从右翼向中心连续变薄，把天光摊成一大片宽而柔的横向反射。纵深来自“表层反射”与“底层矿物”之间的光学差，不出现任何倒影轮廓、水珠或焦散网。

**亮部**：右翼地平线下方 x=2700–3600、y=176–206 是主亮部，冷白到浅银灰的宽缓亮坡，目标 226–234；右翼上方 x=2900–3500、y=70–145 有第二层更淡的天光，224–232。

**相对暗部**：左上外翼 x=500–1200、y=70–150，目标 198–205；左下外翼 x=500–1200、y=205–230 是露出水膜的哑光矿物面，目标 200–207。最左端 x=0–404、y=60–236 水膜最薄、反射最弱，保持 202–212。

**舞台与地平线**：舞台 x=1616–2416 是几乎无反射的哑光区，目标 208–220，只有宽阔明度过渡，没有局部亮点、焦散、水珠或涟漪。y=172 是空气与湿面的柔和交界，不是硬线，也不出现镜中物体。

**气压与颗粒**：雨后湿度仍高、气压回升，空气凉而干净，表面有轻微张力；颗粒是极细的矿物微粒与薄水汽随机绒感，不闪、不结网、不重复。

**与夜间皮的关系**：最直接的白天面。夜间核心母题是“湿地面 + 发丝地平线 + 天光倒影”；这一方向保留同一湿面反光语言，把暗底镜面翻成高调亮底，但去掉暗角、霓虹与点状高光。

### 中文提示词（可直接复制）

```text
一幅 4032×284 像素（约 14.2:1）的超宽横向抽象背景底板，画面只有连续、清透、明亮的雨后初亮天光与一整片横向铺满的浅色哑光矿物表面，矿物表面覆着极薄水膜，不出现任何可辨认的物体、文字、界面、倒影轮廓、水滴或墙沿。地平线固定在距顶部 172 像素（60.6% 高度；在 y=48–236 的内容带内，上方 124 像素、下方 64 像素）：上方是清透、微湿、明亮的天光与空气，下方是极薄水膜覆盖的平坦矿物面；y=172 是空气与湿面的柔和交界，不是硬线，也不出现镜中物体。天光从画面正上方偏右洒下，被水膜摊成一大片连续、柔和的横向反射：右翼地平线下方 x=2700–3600、y=176–206 是主要亮部，呈冷白到浅银灰的宽缓亮坡，明亮但不刺眼、不结亮点；右翼上方 x=2900–3500、y=70–145 有第二层更淡的天光亮部。相对暗部在左外翼 x=500–1200、y=70–150 的冷灰空气，以及左下外翼 x=500–1200、y=205–230 露出水膜的哑光矿物面，呈浅冷灰，整体仍保持高调，绝不压向深灰或黑；整幅是浅亮底，没有暗区或阴影；最左端 x=0–404、y=60–236 水膜最薄、反射最弱，保持均匀低细节，不放高对比水纹。中央 x=1616–2416 的水膜被处理成几乎无反射的哑光区，只有宽阔柔和的明度过渡，没有局部亮点、没有焦散、没有水珠或涟漪。水膜表面极平，反射是整片天光的模糊映射，边缘融进矿物底色，不形成具体形状；矿物底为细腻的浅米灰哑光质感，像磨细的石灰石粉刷面，横向铺满、无墙沿。整体是雨后湿度仍高、气压回升的清澈安静感，空气凉而干净，表面有轻微张力；色彩只在中性冷白、浅银灰、浅米灰之间移动，低饱和。颗粒是极细的矿物微粒与薄水汽的随机绒感，幅度很低，不形成亮点、不形成网络、不形成重复纹理。一镜到底、连续无缝，不做暗角、不做霓虹、不做光斑堆砌、不做任何规则图案；上下各 48 像素只延续同一材质与天光，不放新细节。
```

### 英文提示词（可直接复制）

```text
A 4032×284 px (about 14.2:1) ultra-wide horizontal abstract background plate showing only continuous clear bright post-rain skylight and a pale matte mineral surface stretching horizontally edge to edge, covered by an ultra-thin continuous film of water; no recognizable objects, text, UI, reflected silhouettes, droplets or wall edges. The horizon sits exactly 172 px below the top edge (60.6% of frame height; within the active band y=48–236 it leaves 124 px above and 64 px below): above it is clear, slightly humid bright air and skylight; below it is the flat mineral plane under the thin water film; y=172 is a soft meeting of air and wet surface, never a hard line, with no reflected objects. Skylight comes from high above, slightly right of center, and is spread by the water film into one broad, continuous, soft horizontal reflection: the main bright area is just below the horizon on the right wing around x=2700–3600, y=176–206, a cool-white to pale silver-grey luminous swell, bright but never glaring and never breaking into discrete highlights; a second, fainter skylight lift sits above it around x=2900–3500, y=70–145. Relative darks exist only in the cool-grey air of the outer left wing around x=500–1200, y=70–150 and in the matte mineral surface showing through at lower-left around x=500–1200, y=205–230, pale cool grey that stays high-key and never drops toward charcoal; the entire frame is a bright pale base with no dark areas or shadows; the leftmost 10% (x<404) has the thinnest film and weakest reflection, flat and quiet with no high-contrast ripples. The central 20% (x=1616–2416) is almost reflection-free and matte, the calmest zone with only broad soft tonal transitions — no local highlights, no caustics, no beads, no ripples. The film is mirror-flat; its reflection is a blurred, edge-free image of the sky that dissolves into the mineral base and never forms a shape. The mineral ground is finely milled pale warm-grey matte, stretching edge to edge with no wall edge. After-rain air with high humidity and rising pressure, cool, clean and still, a faint surface tension. Palette moves only between neutral cool white, pale silver grey and pale warm grey, very low saturation. Ultra-fine mineral dust and thin water-vapor grain, low amplitude, never sparkling, never a network, never repeating. One continuous seamless exposure; no vignette, no neon, no light-spot clusters, no regular pattern; keep the top and bottom 48 px as quiet continuations of the same material and light.
```

---

## 5. 通用负面提示词

所有方向共用同一段；中文和英文二选一即可，不要同时塞两套。

### 中文负面词

```text
文字，字母，数字，字体，界面，图标，按钮，仪表盘，HUD，标签，水印，签名，标志，车辆，汽车，建筑，天际线，道路，车道线，桥梁，电线杆，电线，树木，人物，山体轮廓，具体物体，硬边，硬切边，折痕线，面板接缝，竖向接缝，分屏，画框，边框，暗角，黑角，重阴影，低曝光，死黑，高对比，过曝死白，霓虹，霓虹辉光，灯带，光轨，镜头光晕，恶俗辉光，散景，光点，光斑堆砌，发光粒子，星点，萤火虫，LED 点阵，半调网点，条纹，横纹，竖纹，扫描线，网格，棋盘格，瓷砖，布纹，织物纹理，拉丝金属，规律波纹，重复图案，平铺重复，镜像重复，条形码，3D 渲染感，CGI，塑料感，卡通，插画，过度锐化，HDR，戏剧化布光，彩色滤光，渐变文字，复古做旧，泛黄，粗糙噪点，彩色噪点。
```

### 英文负面词

```text
text, letters, numbers, typography, UI, interface, icons, HUD, buttons, labels, dashboard, watermark, signature, logo, vehicles, cars, buildings, skyline, architecture, road, lane markings, bridge, utility poles, wires, trees, people, mountain silhouettes, recognizable objects, hard edges, hard cut, fold line, crease, panel seams, vertical seams, split screen, borders, frames, vignette, dark corners, heavy shadows, underexposed, crushed blacks, high contrast, blown-out white, clipped highlights, neon, neon glow, light bars, light trails, lens flare, cheap bloom, bokeh, glowing particles, fairy lights, sparkles, light-spot clusters, LED dot matrix, halftone dots, stripes, scanlines, grid, checkerboard, tiles, canvas weave, linen weave, brushed metal, regular waves, repeating pattern, tiled repetition, mirrored tiling, barcode, 3D render, CGI, plastic, cartoon, illustration, oversharpened, HDR, dramatic lighting, colored gel lighting, gradient text, sepia, vintage paper, yellow cast, coarse noise, color noise.
```

---

## 6. 参数建议（起点，不是模型真值）

先说明：以下数值不是任何本地模型的实测最优值。不同模型的 CFG、步数、负面词语义差别很大；拿不准就**按本地模型默认，只动“重点调”一列**。

| 可调项 | 起点 | 为什么 | 重点调什么 |
| --- | --- | --- | --- |
| 尺寸 / 长宽比 | 首选 4032×284（14.197:1）。若模型要求宽高为 8 或 16 的倍数：用 4032×288（14:1），提示词里的地平线改成 y=174（60.4%），生成后上下各裁 2px，回到 4032×284、地平线 y=172。不要压成 4:1 / 7:1 再非等比拉伸。若模型不支持 14:1，按本地最宽比例出图，再用同一提示词向左右延展；接缝不得镜像或平铺重复 | 284 不能被 8 整除，直接出 4032×284 容易被模型静默裁切或留边；保持比例才能保住地平线高度和颗粒形状 | 地平线位置、接缝、左右延展处是否有重复 |
| 采样步数 | 按本地模型默认。常规扩散模型若无推荐步数，可从 28–32 步试起；蒸馏或流匹配类模型保持默认低步数，不要硬拉到 30 | 步数只影响材质是否成立，不改构图和地平线；步数过高常凭空长出规则微纹理 | 材质发糊、像塑料时可加 3–5 步；一旦出现规律纹理，停止加步，先降 CFG 或换种子 |
| CFG / 引导系数 | 按本地模型默认。模型有 CFG 且无推荐值时，可从 5.0–6.0 试起，先低后高；带蒸馏引导的模型保持默认，不要硬套 10 以上 | 过低会灰、平、太素；过高会硬化对比，长出霓虹感、亮点和装饰纹，正好撞禁令 | 这是“太素 ↔ 太抢”的主要旋钮，每次只调 ±0.5 |
| 负面词权重 | 模型可调时从 1.0–1.2 试起；模型没有独立负面框时，跳过负面词或只在末尾加一句简短的 avoid 列表，不要同时贴中英两段 | 过高会把材质和柔光一起压死，过低则容易冒出文字、物体或重复纹 | 出现规律纹理、光斑、文字时，先单独加强对应词，不要整体拉高 |
| 种子 / 批量 | 每个方向固定一个种子，先出 4 个不同种子；不要只凭第一张定方向 | 把方向问题和随机种子问题分开，四张里通常能看出模型是否稳定理解构图 | 选图按第 7 节清单过线，不按“第一眼感觉” |
| 采样器 / 调度器 | 按本地模型默认 | 换采样器不解决构图和地平线，反而可能引入条带或纹理 | 只有在出现色带、条纹时再换默认备选 |
| 放大 / 细节增强 | 若模型原生宽度不足 4032，按同一 14:1 比例生成最大可用画幅，再等比放大；关闭强锐化、强细节增强 | 细节增强器最爱凭空补出重复纹理、光晕和假颗粒 | 一旦纹理变密、变规律，先关增强而不是继续加步 |
| 输出 | PNG、sRGB、8bit；不要叠加内置暗角、胶片 LUT、青橙调色预设 | 验收量的是原始 luma 与对比，预设会掩盖低于 195 或过曝的问题 | 输出后先看直方图，不急着调色 |

---

## 7. 验收清单（单张 5 分钟内量完）

**工具**：Photoshop（矩形选框 → 直方图，读中位数、平均值、标准差、最小值）或 Fiji / ImageJ（矩形选区 → Analyze → Measure 得 Mean、StdDev、Min、Max；中位数与分位数用 Histogram）。不需要写代码。
**口径**：luma 按第 0 节 Rec.709 公式在 sRGB 8bit 上量；选区用 x / y / 宽 / 高表示。本层没有文字，**整条内容带就是清空区**；如果量的是叠字后的成图，先把深墨字掩掉再量。若软件只给灰度/亮度直方图而不便按公式取值，记录软件名，并在阈值边界留 2 luma 余量；有条件的以公式结果为准。第 3、4 项的 σ 与 p95−p5 是本层新增的建议门槛；若 v16 已有更严口径，取更严者。第 5 步的右翼框 x=2816–3616 是本清单快检框；v16 若已有固定裁框，以 v16 为准。

| 步骤 | 用时 | 量什么 | 通过线 | FAIL 最小改法 |
| --- | --- | --- | --- | --- |
| 1. 尺寸与安全边 | 15s | 整图尺寸；y=0–47 与 y=236–283 是否只是干净延续 | 精确 4032×284；上下系统带无边框、无暗角、无硬接缝 | 重新按原生比例生成；若走 4032×288，确认上下各裁 2px；不要拉伸 |
| 2. 中位与最低 luma | 45s | 内容带：x=0, y=48, w=4032, h=188 | 中位 195–235；最低值 ≥195（建议 ≥198，留余量） | 中位 <195：整体提亮、去掉阴影/暗角；中位 >235：整体降 5–10 luma、压低右翼亮部；最低 <195：补亮暗部，重出 |
| 3. 舞台局部对比 | 40s | 舞台：x=1616, y=48, w=800, h=188；加测中心块 x=1952, y=96, w=128, h=128 | 舞台标准差 σ ≤6.0，p95−p5 ≤22；中心块 σ ≤3.5 | 在提示词里加强“中央 20% 最平静、低对比”；CFG 降 0.5；重新生成，不在中央补细节 |
| 4. 左侧静区 | 30s | BAY：x=0, y=60, w=300, h=140；车速区：x=57, y=87, w=186, h=97；BAR：x=40, y=218, w=364, h=18 | 三块各自 σ ≤3.5、p95−p5 ≤12；无纹理团、无亮暗跳变 | 把最左端 10% 洗平，把光与细节移到右外翼；负面词加左侧细节/clutter；重出 |
| 5. 亮度预算 | 20s | 中段取舞台中位；右翼：x=2816, y=48, w=800, h=188 | 两区中位比（大÷小）≤1.6×；目标 ≤1.2× | 比值超标通常说明最低 luma 已破或叠了暗层，先回查第 2 步；再平衡右翼亮部与左翼静区 |
| 6. 地平线位置 | 45s | 在图上画 y=172 参考线；用 x=800, y=48, w=2400, h=188 取行均值剖面（可辨台阶时取转折中点） | 视觉转折中心在 y=172±4；若行均值剖面能辨出台阶，转折中点在 y=168–176（不能辨台阶则记录“不可辨”，以目检为准）；y=120–225 内无第二条竞争性水平线/折痕 | 把地平线坐标句放到提示词最前重出；若走 288 画幅，确认生成时在 y=174 再裁；不要垂直拉伸 |
| 7. 规律纹理与禁令扫描 | 75s | 100% 视图看 4 个 1008px 分段；25% 视图看整体；可选：复制图层横移 504px 做差值，看有无鬼影重复 | 无文字/UI/车辆/建筑轮廓；无 200px 内 3 条以上平行纹；无网格、点阵、重复母题（周期 ≤300px）、镜像接缝；无暗角、霓虹辉光、光斑堆砌；薄水方向无水珠/焦散 | 记录是哪一个 1008px 分段、什么周期；换种子重出；只加强对应负面词；降 CFG；关闭放大/细节增强 |

**总用时约 4 分 30 秒**，留 30 秒缓冲。第 2 步或第 6 步一旦硬 FAIL，直接停，不必量完。旧日间提亮皮的 BAY/BAR 压黑口径（max luma ≤23）针对旧暗底版本，不适用于本正极性底板，不要混用。

**可选叠层回归（选定方向后再做，约 1 分钟）**：把信息层叠回背景，复核主文字对比度 ≥12.99:1、次级 ≥8.90:1、发丝线暗度差 ≥202.3、带外越界 0（读数允许 ±0.2 误差）。低于这些值，判背景在文字区过暗或过花。

### 逐图验收记录模板

```text
方向 / 图名：
尺寸 / 安全边 / 生成路径（284 原生 / 288 裁切 / 延展）：
中位 luma：____　最低 luma：____
舞台 σ：____　p95−p5：____　中心 128 块 σ：____
BAY σ：____　车速区 σ：____　BAR σ：____
中段中位：____　右翼中位：____　比值：____
地平线 y：____　依据：目检 / 行均值剖面　第二水平线：有 / 无
规律纹理 / 禁止项：有 / 无（位置：____）
结论：PASS / FAIL
FAIL 元素 + 坐标 + 实测数值 + 最小改法：
```

---

## 8. 未验边界

- 本方案未对任何本地模型实测；第 6 节参数是起点，模型真实行为以本地出图为准。
- 图面 luma、对比度与纹理验收不等于真车效果：背光、反射、实际字重、动态 60fps 均未验。
- 本文件只针对静态背景底板，不新增时间事件；动态表现留待背景层接入后再单独验收。
