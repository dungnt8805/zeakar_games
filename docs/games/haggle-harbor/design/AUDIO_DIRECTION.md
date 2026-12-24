# AUDIO_DIRECTION — Haggle Harbor

> Chủ: DS-FEEL. Luật chung: `features/audio-feedback/design.md`. Chuyển động đi kèm: `design/GAME_FEEL.md`, `design/COMBAT_PRESENTATION.md`. File này đủ để viết `fx/audio.js` mà không phải đoán.

## 1. Chất âm

- **Chất liệu:** gỗ khô, đồng xu, chiêng nhỏ, gió, nước. Không dùng tiếng "bíp" điện tử vuông (`square`) hay răng cưa (`sawtooth`).
- **Thứ bậc:** tiếng lãi và Chữ Tín là tiếng giàu nhất game. Tiếng trận đánh ngắn, đục và luôn nhỏ hơn tiếng lên bậc `trust_kin`.
- **Nguyên bản:** không nhạc nền, không giai điệu. Mỗi tiếng chỉ là một động tác âm thanh dưới 1,6 giây. Dev không được thêm nốt để biến nó thành câu nhạc, không trích hay mô phỏng giai điệu có sẵn.
- **Không bắt buộc nghe:** mọi thông tin trong tiếng đều có hình và chữ tương ứng. Tắt tiếng vẫn chơi trọn vẹn.

## 2. Danh sách 12 tiếng (đúng trần của PLAN)

ID theo GLOSSARY, nhóm hiệu ứng âm thanh.

"Một tiếng" là một công thức lớp cố định. Biến thể chỉ được đổi `rate` (nhân mọi tần số), `gain`, `dur` (nhân thời gian tắt dần), `only` (chọn lớp có sẵn) và lặp lại theo chuỗi. Thêm lớp mới là thêm tiếng mới, không được phép.

| ID | Nghe như | Phát khi |
|---|---|---|
| `sfx_tap` | gõ nhẹ lên gỗ | bấm nút hợp lệ không có tiếng riêng; đổi thế trận |
| `sfx_buy` | đặt thùng hàng xuống sàn, một xu lẻ | mua xong |
| `sfx_sell` | xu rơi thành chuỗi, ngân ấm khi lãi lớn | bán xong; nhận tiền thưởng |
| `sfx_trust` | đóng dấu rồi chiêng nhỏ ngân | tăng Chữ Tín, lên bậc, hoàn thành khế ước |
| `sfx_cast_off` | chuông thuyền rồi buồm no gió | nhổ neo; chuông báo chạm trán |
| `sfx_dock` | mạn thuyền chạm cầu, nước vỗ | cập bến; Thả Hàng |
| `sfx_cannon` | pháo nổ trầm, gọn | mỗi phát bắn |
| `sfx_hit` | gỗ nứt | đạn trúng |
| `sfx_skill` | gió dâng lên | dùng chiêu |
| `sfx_win` | hai nhịp trống, quãng mở | thắng trận |
| `sfx_lose` | tiếng thở dài cùng sóng | Được Kéo Về Bến |
| `sfx_deny` | hai tiếng gỗ trầm | thao tác bị từ chối; Chữ Tín giảm |

## 3. Trigger và tham số

Cột "Chuỗi" là đối số `steps` của `play(id, steps)`; bỏ trống nghĩa là `[{}]`. Tên sự kiện xem `design/GAME_FEEL.md` mục 3 và `design/COMBAT_PRESENTATION.md` mục 2.

| Tình huống | Tiếng | Chuỗi |
|---|---|---|
| Nút thường, mở lớp phủ | `sfx_tap` | |
| Nút quay lại, đóng lớp phủ | `sfx_tap` | `[{rate:0.8}]` |
| Sang câu thoại kế | `sfx_tap` | `[{rate:1.15,gain:0.5}]` |
| Bước tăng/giảm số lượng (kể cả giữ phím) | `sfx_tap` | `[{rate:1.25,gain:0.5}]` |
| `goodsBought` | `sfx_buy` | `[{rate:1.05-0.2*h}]`, `h` = tỉ lệ khoang đầy sau khi mua (0–1): khoang càng đầy tiếng càng trầm |
| Mua xong một nâng cấp, sửa thuyền | `sfx_buy` | `[{},{at:140,rate:1.15,only:['crate','wood']}]` |
| `goodsSold`, bậc `loss` | `sfx_sell` | `[{only:['dull']}]` |
| `goodsSold`, bậc `small` | `sfx_sell` | `[C(1,0)]` |
| `goodsSold`, bậc `good` | `sfx_sell` | `[C(1,0),C(1.189,75)]` |
| `goodsSold`, bậc `great` | `sfx_sell` | `[C(1,0),C(1.189,75),C(1.122,150),{at:150,only:['bloom']}]` |
| `goodsSold`, bậc `superb` | `sfx_sell` | `[C(1,0),C(1.189,75),C(1.122,150),C(1.498,225),{at:225,gain:1.3,only:['bloom']}]` |
| Nhận tiền thưởng ngoài bán hàng | `sfx_sell` | như bậc `good` |
| Chữ Tín tăng, chưa lên bậc | `sfx_trust` | `[{rate:2,gain:0.5,dur:0.35,only:['gong1','gong2']}]`; ngân sau 180 ms, lúc thanh đang chạy |
| Lên `trust_regular` | `sfx_trust` | `[{rate:1}]` |
| Lên `trust_friend` | `sfx_trust` | `[{rate:1.122,gain:1.05}]` |
| Lên `trust_kin` | `sfx_trust` | `[{rate:1.335,gain:1.15}]` |
| Dàn Xếp với trùm (`settled`), `n` = 5 lá cờ (COMBAT_PRESENTATION 11) | `sfx_trust` | mỗi cờ `i` từ 0: `{at:170*i,rate:1+0.06*i,gain:0.7,only:['stamp','paper']}`; sau cờ cuối: `{at:170*n-180,rate:1.335,only:['gong1','gong2','gong3']}` (trừ 180 vì lớp chiêng có sẵn `at: 180`); tất cả trong một lần `play` |
| Khế ước hoàn thành (chưa lên bậc) | `sfx_trust` | `[{only:['stamp','paper']},{gain:0.6,dur:0.5,only:['gong1','gong2']}]` |
| Nhận khế ước | `sfx_trust` | `[{gain:0.5,only:['stamp','paper']}]` |
| Chữ Tín giảm, khế ước lỡ hẹn | `sfx_deny` | `[{rate:0.85}]` |
| Bấm nút đang khoá | `sfx_deny` | `[{gain:0.7}]` |
| Nhổ neo | `sfx_cast_off` | `[{rate:1}]` thuận gió; `[{rate:0.94}]` ngang gió; `[{rate:0.88}]` ngược gió; `[{rate:0.8,gain:1.1}]` trong `phase_storm` |
| Chạm trán xuất hiện | `sfx_cast_off` | `[{rate:0.75,only:['bell1','bell2']},{at:260,rate:0.75,only:['bell1','bell2']}]` |
| Cập bến | `sfx_dock` | |
| `cargoJettisoned` (chạm trán), `jettison` (trong trận) | `sfx_dock` | `[{rate:0.9,only:['splash']},{at:110,rate:0.75,only:['bump','splash']}]` |
| Người chơi bắn | `sfx_cannon` | `[{rate:1.05,gain:0.7}]` |
| Người chơi bắn `skill_golden_shot` | `sfx_cannon` | `[{rate:0.9,gain:1}]`, 200 ms sau `sfx_skill` |
| Địch bắn thường | `sfx_cannon` | `[{rate:0.85,gain:0.55}]`; trùm: `rate:0.75` |
| Địch bắn phát nặng | `sfx_cannon` | `[{rate:0.65,gain:0.85}]` |
| Địch bắt đầu nạp phát nặng (`mode: charging`) | `sfx_cast_off` | `[{rate:0.75,gain:0.7,only:['bell1','bell2']}]` |
| `rage`, `phase2` | `sfx_skill` | `[{rate:0.55,gain:0.8,only:['air']}]` |
| Ba viên của `skill_volley` | `sfx_cannon` | `[{rate:1.05,gain:0.6},{at:120,rate:1,gain:0.6},{at:240,rate:0.95,gain:0.75}]`, một lần `play` |
| Địch trúng đạn | `sfx_hit` | `[{rate:1.25,gain:0.7}]` |
| Thuyền mình trúng đạn | `sfx_hit` | `[{rate:0.85,gain:1}]` |
| Đạn trượt | `sfx_dock` | `[{rate:1.4,gain:0.35,dur:0.5,only:['splash']}]` |
| Đổi sang `stance_close` / `stance_range` / `stance_withdraw` | `sfx_tap` | `rate` lần lượt `1.2` / `1` / `0.8`, `gain:1.2` |
| `skill_volley` | `sfx_skill` | `[{rate:0.75}]` |
| `skill_quick_patch` | `sfx_skill` | `[{rate:1}]` |
| `skill_smoke_veil` | `sfx_skill` | `[{rate:0.6,dur:1.5,only:['air']}]` |
| `skill_golden_shot` | `sfx_skill` | `[{rate:1.335,gain:1.2}]` |
| `skill_borrow_wind` | `sfx_skill` | `[{rate:0.85,dur:1.4,only:['air','rise']}]` |
| `win`; Dàn Xếp xong | `sfx_win` | `[{gain:0.9}]` |
| `rout` | `sfx_win` | `[{gain:0.6,only:['drum1','drum2','low']}]`, rồi `sfx_sell` bậc `good` khi túi tiền tới |
| Trả mãi lộ | `sfx_buy` | `[{rate:1.2,only:['coin']},{at:80,rate:1.1,only:['coin']}]`; trả thêm bằng hàng: `sfx_buy` `[{rate:0.8}]` ở 260 ms |
| Trả nợ (`coinChanged`, `cause` là `debt`) | `sfx_buy` | như trả mãi lộ, chỉ hai tiếng xu |
| `escape`, `timeout`, Né Tránh được, quay đầu trước trùm | `sfx_cast_off` | `[{rate:1.12,only:['sail']}]` |
| `lose` (`towed_home`) | `sfx_lose` | `[{gain:0.75}]` |

`C(rate, at)` là viết tắt của `{ at, rate, only: ['coin', 'ring'] }`.

**Trận ở tốc độ 2x:** không đổi cao độ, không tăng tốc tiếng. Tiếng bắn và trúng nhân `gain` 0,8; `gapMs` lo phần dồn.

**Biến thiên chống nhàm:** riêng `sfx_tap`, `sfx_cannon`, `sfx_hit`, nhân `rate` với số ngẫu nhiên trong `[0.96, 1.04]` do phần trình diễn tự sinh (`Math.random`). Không bao giờ lấy số từ bộ sinh ngẫu nhiên của mô phỏng. Không biến thiên `sfx_sell` và `sfx_trust`: người chơi học được bậc lãi qua cao độ.

**Một thao tác, một tiếng chính:** khi thao tác có tiếng riêng (mua, bán, chiêu…) thì không phát `sfx_tap`. Không phát tiếng khi rê chuột hoặc khi chuyển tiêu điểm.

## 4. Công thức tổng hợp và mã tham chiếu

Bao hình của mọi lớp: từ 0,0001 lên `peak` theo đường thẳng trong `a`, giữ trong `h`, rồi giảm theo hàm mũ về 0,0001 trong `d`. Tần số trượt theo hàm mũ từ `f0` đến `f1` trên toàn bộ thời gian của lớp.

```js
// Thứ tự trường: src, f0, f1 (Hz; với noise là tần số bộ lọc), at/a/h/d (ms), peak, ft/q (bộ lọc của noise)
const SFX = {
  sfx_tap: { prio: 1, max: 2, gapMs: 40, layers: {
    knock: { src: 'triangle', f0: 620, f1: 520, at: 0, a: 2, h: 0, d: 45, peak: 0.16 },
    tick:  { src: 'noise', ft: 'bandpass', q: 1.2, f0: 2400, f1: 2400, at: 0, a: 1, h: 0, d: 18, peak: 0.10 } } },
  sfx_buy: { prio: 2, max: 2, gapMs: 70, layers: {
    crate: { src: 'sine', f0: 190, f1: 95, at: 0, a: 3, h: 0, d: 110, peak: 0.34 },
    wood:  { src: 'noise', ft: 'bandpass', q: 1, f0: 900, f1: 700, at: 0, a: 1, h: 0, d: 45, peak: 0.22 },
    coin:  { src: 'triangle', f0: 1760, f1: 1760, at: 60, a: 2, h: 0, d: 90, peak: 0.07 } } },
  sfx_sell: { prio: 4, max: 5, gapMs: 60, layers: {
    coin:  { src: 'sine', f0: 1568, f1: 1568, at: 0, a: 2, h: 0, d: 170, peak: 0.17 },
    ring:  { src: 'sine', f0: 4327, f1: 4327, at: 0, a: 1, h: 0, d: 70, peak: 0.04 },
    bloom: { src: 'sine', f0: 392, f1: 392, at: 0, a: 20, h: 40, d: 420, peak: 0.15 },
    dull:  { src: 'triangle', f0: 330, f1: 262, at: 0, a: 4, h: 0, d: 160, peak: 0.20 } } },
  sfx_trust: { prio: 5, max: 1, gapMs: 120, layers: {
    stamp: { src: 'sine', f0: 130, f1: 58, at: 0, a: 2, h: 0, d: 220, peak: 0.50 },
    paper: { src: 'noise', ft: 'lowpass', q: 0.7, f0: 700, f1: 400, at: 0, a: 1, h: 0, d: 90, peak: 0.30 },
    gong1: { src: 'sine', f0: 220, f1: 219, at: 180, a: 8, h: 0, d: 1400, peak: 0.24 },
    gong2: { src: 'sine', f0: 326, f1: 325, at: 180, a: 6, h: 0, d: 900, peak: 0.12 },
    gong3: { src: 'sine', f0: 530, f1: 528, at: 180, a: 4, h: 0, d: 500, peak: 0.06 } } },
  sfx_cast_off: { prio: 3, max: 1, gapMs: 300, layers: {
    bell1: { src: 'sine', f0: 784, f1: 782, at: 0, a: 2, h: 0, d: 700, peak: 0.20 },
    bell2: { src: 'sine', f0: 1882, f1: 1878, at: 0, a: 1, h: 0, d: 260, peak: 0.07 },
    sail:  { src: 'noise', ft: 'bandpass', q: 0.8, f0: 350, f1: 1100, at: 120, a: 260, h: 60, d: 420, peak: 0.30 } } },
  sfx_dock: { prio: 3, max: 1, gapMs: 200, layers: {
    bump:   { src: 'sine', f0: 150, f1: 80, at: 0, a: 3, h: 0, d: 160, peak: 0.36 },
    splash: { src: 'noise', ft: 'lowpass', q: 0.7, f0: 1800, f1: 400, at: 0, a: 30, h: 0, d: 420, peak: 0.26 },
    rope:   { src: 'triangle', f0: 180, f1: 230, at: 140, a: 60, h: 0, d: 160, peak: 0.06 } } },
  sfx_cannon: { prio: 3, max: 3, gapMs: 90, layers: {
    blast: { src: 'noise', ft: 'lowpass', q: 0.7, f0: 1400, f1: 180, at: 0, a: 2, h: 0, d: 320, peak: 0.55 },
    boom:  { src: 'sine', f0: 120, f1: 42, at: 0, a: 2, h: 0, d: 260, peak: 0.50 },
    crack: { src: 'noise', ft: 'highpass', q: 0.7, f0: 2500, f1: 2500, at: 0, a: 1, h: 0, d: 40, peak: 0.08 } } },
  sfx_hit: { prio: 4, max: 2, gapMs: 80, layers: {
    split: { src: 'noise', ft: 'bandpass', q: 1.4, f0: 1500, f1: 500, at: 0, a: 1, h: 0, d: 130, peak: 0.50 },
    knock: { src: 'triangle', f0: 240, f1: 90, at: 0, a: 2, h: 0, d: 150, peak: 0.32 } } },
  sfx_skill: { prio: 4, max: 1, gapMs: 150, layers: {
    air:  { src: 'noise', ft: 'bandpass', q: 2, f0: 500, f1: 2200, at: 0, a: 120, h: 0, d: 220, peak: 0.28 },
    rise: { src: 'triangle', f0: 330, f1: 660, at: 0, a: 30, h: 0, d: 300, peak: 0.18 },
    glint:{ src: 'sine', f0: 990, f1: 990, at: 160, a: 4, h: 0, d: 260, peak: 0.08 } } },
  sfx_win: { prio: 5, max: 1, gapMs: 500, layers: {
    drum1: { src: 'sine', f0: 140, f1: 70, at: 0, a: 2, h: 0, d: 240, peak: 0.42 },
    drum2: { src: 'sine', f0: 140, f1: 70, at: 240, a: 2, h: 0, d: 240, peak: 0.42 },
    low:   { src: 'triangle', f0: 293.66, f1: 293.66, at: 240, a: 20, h: 120, d: 700, peak: 0.15 },
    mid:   { src: 'triangle', f0: 440, f1: 440, at: 240, a: 20, h: 120, d: 700, peak: 0.12 },
    top:   { src: 'triangle', f0: 587.33, f1: 587.33, at: 380, a: 20, h: 80, d: 760, peak: 0.11 } } },
  sfx_lose: { prio: 5, max: 1, gapMs: 500, layers: {
    sigh: { src: 'triangle', f0: 220, f1: 165, at: 0, a: 40, h: 100, d: 600, peak: 0.22 },
    deep: { src: 'sine', f0: 110, f1: 82, at: 0, a: 40, h: 100, d: 700, peak: 0.24 },
    wave: { src: 'noise', ft: 'lowpass', q: 0.7, f0: 500, f1: 300, at: 200, a: 300, h: 0, d: 700, peak: 0.30 } } },
  sfx_deny: { prio: 2, max: 1, gapMs: 150, layers: {
    no1: { src: 'triangle', f0: 196, f1: 194, at: 0, a: 3, h: 0, d: 90, peak: 0.24 },
    no2: { src: 'triangle', f0: 185, f1: 180, at: 110, a: 3, h: 0, d: 120, peak: 0.24 } } }
};

function makeNoise(ctx) {
  const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

// p = { rate: 1, gain: 1, dur: 1, only: null | ['tên lớp', ...] }; t0 là giây theo ctx.currentTime
function playLayers(ctx, bus, noise, def, p, t0) {
  let end = t0;
  for (const [name, L] of Object.entries(def.layers)) {
    if (p.only && !p.only.includes(name)) continue;
    const t = t0 + L.at / 1000, a = L.a / 1000, h = L.h / 1000, d = (L.d * p.dur) / 1000;
    const stop = t + a + h + d;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(L.peak * p.gain, t + a);
    g.gain.setValueAtTime(L.peak * p.gain, t + a + h);
    g.gain.exponentialRampToValueAtTime(0.0001, stop);
    let src, param;
    if (L.src === 'noise') {
      src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = L.ft; f.Q.value = L.q;
      src.connect(f).connect(g); param = f.frequency;
    } else {
      src = ctx.createOscillator(); src.type = L.src; src.connect(g); param = src.frequency;
    }
    param.setValueAtTime(L.f0 * p.rate, t);
    param.exponentialRampToValueAtTime(L.f1 * p.rate, stop);
    g.connect(bus);
    src.onended = () => g.disconnect();
    src.start(t); src.stop(stop + 0.01);
    end = Math.max(end, stop);
  }
  return end; // giây, để bộ quản lý biết khi nào trả chỗ
}

function makeOutput(ctx, destination) {
  const bus = ctx.createGain(), comp = ctx.createDynamicsCompressor(), master = ctx.createGain();
  comp.threshold.value = -14; comp.knee.value = 8; comp.ratio.value = 6;
  comp.attack.value = 0.004; comp.release.value = 0.16;
  bus.connect(comp).connect(master).connect(destination);
  return { bus, master };
}
```

Đã dựng thử cả 12 công thức này bằng `OfflineAudioContext` trong trình duyệt Chromium (44,1 kHz, `volume` = 1):

| Tiếng | Đỉnh (dBFS) | RMS lớn nhất trong 50 ms (dBFS) | Độ dài (s) |
|---|---|---|---|
| `sfx_tap` | -12,7 | -28,5 | 0,05 |
| `sfx_buy` | -6,4 | -18,3 | 0,15 |
| `sfx_sell` bậc `loss` / `small` / `good` | -11,1 / -10,7 / -10,2 | -21,7 / -21,1 / -21,1 | 0,16 / 0,17 / 0,25 |
| `sfx_sell` bậc `great` / `superb` | -9,5 / -8,3 | -15,9 / -13,9 | 0,63 / 0,70 |
| `sfx_trust` (`rate` 1) | -5,6 | -13,7 | 1,59 |
| `sfx_trust` lên `trust_kin` | -5,7 | -13,0 | 1,59 |
| `sfx_cast_off` | -8,4 | -15,9 | 0,86 |
| `sfx_dock` | -6,8 | -15,8 | 0,45 |
| `sfx_cannon` (`gain` 1) | -5,1 | -14,4 | 0,32 |
| `sfx_hit` (`gain` 1) | -6,9 | -18,8 | 0,15 |
| `sfx_skill` | -11,4 | -19,3 | 0,42 |
| `sfx_win` (`gain` 1) | -6,3 | -13,6 | 1,24 |
| `sfx_lose` (`gain` 1) | -6,0 | -12,3 | 1,20 |
| `sfx_deny` | -9,6 | -21,4 | 0,23 |
| Xấu nhất: 2 pháo, 2 trúng, chiêu và thắng cùng lúc | -2,5 | -12,9 | |

Số đo này gồm cả bù âm lượng tự động của `DynamicsCompressorNode`. Chưa ai nghe thử bằng tai; dev luồng 9 nghe trên loa điện thoại và tai nghe trước khi chốt. Được chỉnh `peak` tối đa ±30% mà không cần hỏi, miễn thứ bậc ở mục 1 giữ nguyên. Loa điện thoại hầu như không phát dưới 200 Hz, nên lớp nhiễu của pháo và dấu đóng là phần bắt buộc phải nghe rõ.

## 5. Bộ quản lý phát

```js
function createAudioEngine(getSettings) { // getSettings() → { soundOn: boolean, volume: 0..1 }
  let ctx = null, out = null, noise = null, askedAt = -1e9, live = [];
  const last = {};
  const AC = window.AudioContext || window.webkitAudioContext;
  const level = () => { const s = getSettings(); return s.soundOn ? 0.8 * s.volume * s.volume : 0; };

  // Gọi trong pointerup, click, keydown (capture) của window; giữ listener suốt phiên.
  function unlock() {
    if (!AC || level() === 0 || document.hidden) return;
    try {
      if (!ctx) { ctx = new AC(); out = makeOutput(ctx, ctx.destination); out.master.gain.value = level(); noise = makeNoise(ctx); }
      if (ctx.state !== 'running') { askedAt = performance.now(); ctx.resume().catch(() => {}); }
    } catch { ctx = null; }
  }

  // steps: [{ at: ms, rate, gain, dur, only }]; bỏ trống = một bước mặc định. Cả chuỗi tính là một tiếng.
  function play(id, steps = [{}]) {
    if (!ctx || level() === 0 || document.hidden) return false;
    const wall = performance.now(), def = SFX[id];
    if (ctx.state !== 'running' && (wall - askedAt > 300 || live.length > 0)) return false; // không dồn tiếng cũ
    if (wall - (last[id] ?? -1e9) < def.gapMs) return false;
    const now = ctx.currentTime;
    live = live.filter(v => v.end > now);
    const same = live.filter(v => v.id === id);
    if (same.length >= def.max) kill(same[0], now);
    if (live.length >= 8) {
      const weakest = live.reduce((a, b) => (b.prio < a.prio ? b : a));
      if (weakest.prio > def.prio) return false;
      kill(weakest, now);
    }
    last[id] = wall;
    const g = ctx.createGain(); g.connect(out.bus);
    let end = now;
    for (const s of steps) {
      const p = { rate: 1, gain: 1, dur: 1, only: null, ...s };
      end = Math.max(end, playLayers(ctx, g, noise, def, p, now + 0.01 + (s.at || 0) / 1000));
    }
    live.push({ id, prio: def.prio, end, g });
    setTimeout(() => g.disconnect(), (end - now) * 1000 + 400);
    return true;
  }
  function kill(v, now) { v.g.gain.setTargetAtTime(0, now, 0.008); live = live.filter(x => x !== v); }

  // Gọi khi đổi cài đặt âm thanh và khi visibilitychange.
  function refresh() {
    if (!ctx) return;
    out.master.gain.setTargetAtTime(level(), ctx.currentTime, 0.01);
    if (level() === 0 || document.hidden) setTimeout(() => { if (level() === 0 || document.hidden) ctx.suspend().catch(() => {}); }, 80);
    else if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }
  return { unlock, play, refresh, get liveCount() { return live.length; } };
}
```

Mã trên đã chạy thử với các ca: tắt tiếng, mở khoá, chặn lặp, trần 8 tiếng, tắt rồi bật lại. `fx/audio.js` xuất một thể hiện dùng chung của hàm này. Chữ ký cuối cùng (`renderSound`, `tap`, `state`, `liveCount()`) theo JSDoc của file đó. `audio.init` đổi trường `sound` của cài đặt thành `soundOn`, `volume` luôn là 1.

| Luật | Giá trị |
|---|---|
| Số tiếng cùng lúc | tối đa 8; từng tiếng theo `max` |
| Khoảng cách tối thiểu cùng một tiếng | `gapMs` trong bảng công thức |
| Hết chỗ | bỏ tiếng có `prio` thấp nhất; nếu mọi tiếng đang phát đều có `prio` cao hơn tiếng mới thì bỏ tiếng mới |
| Lấy chỗ | tắt dần khoảng 25 ms (hằng số 8 ms), không cắt đột ngột |
| Bảo vệ khoảnh khắc | trong 1200 ms sau khi phát `sfx_trust` lên bậc, bỏ qua `sfx_tap` |
| Âm lượng | `0.8 × volume²`; `volume` từ 0 đến 1, MVP chỉ có công tắc âm thanh (`shell.sound`), chưa có thanh âm lượng, nên `volume` là hằng số 1 |
| Nhiễu | một bộ đệm 1 giây dùng chung, tạo một lần |

## 6. Mở khoá, tắt tiếng, ẩn thẻ

1. **Mở khoá:** trình duyệt chặn âm thanh tới khi có thao tác thật. Gắn `unlock` ở `window` cho `pointerup`, `click`, `keydown` với `{ capture: true }`; các sự kiện này tới trước hàm xử lý của nút nên chính cú bấm đầu tiên đã có tiếng. Không tạo `AudioContext` lúc tải trang. Giữ listener suốt phiên vì iOS có thể ngắt context (cuộc gọi, khoá máy).
2. **Chưa mở được:** bỏ tiếng, không xếp hàng, không báo lỗi. Trong 300 ms sau `resume()` chỉ nhận một tiếng chờ. Không hiện hộp thoại xin bật âm thanh.
3. **Mặc định:** bật tiếng. Không có gì phát trước thao tác đầu tiên.
4. **Tắt tiếng:** âm lượng về 0 trong khoảng 40 ms, sau 80 ms gọi `suspend()`. Khi đang tắt, `play` trả `false` và không tạo nút âm thanh nào; nếu tắt từ trước khi vào game thì không tạo `AudioContext`. Bật lại: `refresh()` rồi phát `sfx_tap` để xác nhận. Tiếng bị bỏ khi tắt không phát bù.
5. **Ẩn thẻ** (`visibilitychange`): `refresh()`. Khi quay lại, không phát bù. Hải chiến vẫn ở trạng thái tạm dừng cho tới khi người chơi bấm tiếp tục.
6. **Mở `overlay_settings`:** không treo context, để nút trong lớp phủ vẫn có tiếng. Mô phỏng đang dừng nên trận không phát thêm tiếng.
7. **Không có Web Audio hoặc tạo lỗi:** game chạy câm, không lỗi console.
8. Tắt tiếng không tắt rung; giảm chuyển động không tắt tiếng. Ba cài đặt độc lập.

## 7. Rung thiết bị

`navigator.vibrate` chỉ gọi khi hàm tồn tại, cài đặt rung bật, `matchMedia('(pointer: coarse)')` đúng, thẻ đang hiện và người chơi đã thao tác ít nhất một lần. Bọc `try/catch`. iOS không hỗ trợ và coi như không có. Tối thiểu 400 ms giữa hai lần rung; mẫu sau bị bỏ, trừ mẫu lên bậc và `towed_home`.

| Tình huống | Mẫu (ms) |
|---|---|
| Lãi bậc `great` / `superb` | `12` / `[12,60,18]` |
| Lên bậc Chữ Tín | `[25,140,35]` |
| Thuyền mình trúng đạn (chỉ khi mất từ 10% `hull` tối đa) | `20` |
| `win` (trùm hay thường), Dàn Xếp | `[20,220,30]` |
| `towed_home` | `60` |

Không rung khi bấm nút, mua hàng, bắn pháo hay bị từ chối. Khi tắt cài đặt rung hoặc ẩn thẻ: gọi `navigator.vibrate(0)`.
