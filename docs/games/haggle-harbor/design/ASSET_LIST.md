# ASSET_LIST

> Chủ: DS-ART. Mọi hình của game: ID, khung, dáng, cách dựng, mã. Luật chung và màu mực: `design/ART_DIRECTION.md`. Kích thước hiển thị do DS-UX quyết (`design/UI_COMPONENTS.md` mục 6).

## 1. Cách dùng

Dev không phải vẽ: các khối `js` trong file này là mã chạy được, **ghép theo đúng thứ tự** thành một ES module hoàn chỉnh. Nếu TL tách thành nhiều file trong `art/` thì mỗi mục một file, mục 2 là file chung. ID thực thể lấy nguyên từ GLOSSARY. Tên `ico_*`, `draw`, `LOGO` là ID hình do DS-ART đặt, không phải thực thể game.

| Loại | Số hình | viewBox | Gọi |
|---|---|---|---|
| Hàng hoá | 10 | 48×48 | `draw.good(id)` |
| Huy hiệu phe | 4 | 48×48 | `draw.badge(id)` |
| Thuyền người chơi | 3 | 160×120 | `draw.ship(id, dark)` |
| Thuyền địch | 4 | 160×120; trùm 240×180 | `draw.ship(id, dark)` |
| Chân dung | 7 | 96×96 | `draw.face(id)` |
| Cuốn sổ trong hội thoại | 1 | 96×96 | `draw.face('ledger')` |
| Cảnh bến | 5 (× 3 pha, không vẽ thêm) | 360×220 | `draw.port(id, phase)` |
| Dấu bến nhỏ | 5 (dùng lại đảo trên hải đồ) | 88×76 | `draw.mark(id)` |
| Hải đồ | 1 (× 3 pha) | 480×360 | `draw.map(phase)` |
| Bậc Chữ Tín | 1 (4 mức) | 72×20 | `draw.trust(1..4)` |
| Dấu hiệu tiêu đề | 1 | 160×120 | `draw.logo()` |
| Ảnh bìa | 1 | 360×189 | `draw.cover()`, chỉ dùng lúc chụp |
| Biểu tượng giao diện | 49 | 24×24 | `draw.icon(id, px)` |
| **Tổng** | **92** | | |

Cột "Số màu" đếm cả mực, là số thật của mã bên dưới; trần theo loại ở ART_DIRECTION mục 2.

**Bản vẽ tạm.** `placeholder(id, w, h)` ở mục 2: khối `coi` viền `ink` ghi ID, đúng viewBox. Mọi hàm nhận ID trong `draw` tự trả về khối này khi ID chưa có hình (`draw.good('zzz')`), không ném lỗi. `draw.map` và `draw.port` với pha lạ dùng `phase_south_wind`; `draw.trust` kẹp về 1–4.

## 2. Mực và hàm chung

Mỗi hình là một danh sách mảnh vẽ lần lượt. Một mảnh là `[đường, màu, cờ]`; ý nghĩa bốn dạng ghi trong chú thích.

```js
const K='#16233F'; // mực chàm
const P={ink:K,lam:'#1F4E9C',ngoc:'#9FD0C6',vo:'#F6FAF4',son:'#D8402A',den:'#F6B23C',sen:'#EE9CA7',la:'#3F8F63',que:'#A8623A',coi:'#E8CB7A',may:'#6E7299',bien:'#3E8E9B',da1:'#E0A578',da2:'#C2814F',dong:'#DE8E52'};
const C=(x,y,r)=>`M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0z`;
const E=(x,y,a,b)=>`M${x-a} ${y}a${a} ${b} 0 1 0 ${2*a} 0a${a} ${b} 0 1 0 ${-2*a} 0z`;
const R=(x,y,w,h)=>`M${x} ${y}h${w}v${h}h${-w}z`;
const D=(x,y,n,dx,dy,f)=>Array.from({length:n},(_,i)=>f(x+i*dx,y+i*dy)).join('');
// một mảnh: [d,màu] = màu + nét | [d,màu,0] = chỉ màu | [d,0] = nét trong (mảnh hơn) | [d,1] = mực đặc
const ink=(parts,w,o)=>parts.map(([d,f,m])=>f===1?`<path d="${d}" fill="${K}"/>`:
 (f?`<path d="${d}" fill="${f}" transform="translate(${o} ${o})"/>`:'')+
 (m===0?'':`<path d="${d}" fill="none" stroke="${K}" stroke-width="${f===0?+(w*.64).toFixed(2):w}"/>`)).join('');
// viền vỏ sò quanh vật, dùng khi nền tối (phase_storm)
const halo=(parts,w)=>`<path d="${parts.filter(p=>p[1]&&p[1]!==1&&p[2]!==0).map(p=>p[0]).join('')}" fill="none" stroke="${P.vo}" stroke-width="${w}"/>`;
// hình chưa có hoặc ID lạ: khối tạm ghi ID, không ném lỗi
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const placeholder=(id,w,h=w)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><path d="M2 2h${w-4}v${h-4}h${4-w}z" fill="${P.coi}" stroke="${K}" stroke-width="2"/><text x="${w/2}" y="${h/2}" font-size="${Math.min(12,w/6)}" text-anchor="middle" fill="${K}">${String(id).replace(/[&<>]/g,'')}</text></svg>`;
const safe=(o,w,h,fn)=>(id,...x)=>has(o,id)?fn(id,...x):placeholder(id,w,h);
const svg=(vb,body,attr='')=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vb}" ${attr}><g stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;
// vết đục: n vệt nhọn đầu, cách nhau (dx,dy), dài l, dày h; l âm = đục từ mép phải vào
const G=(x,y,n,dx,dy,l,h=2)=>D(x,y,n,dx,dy,(a,b)=>`M${+a.toFixed(1)} ${+b.toFixed(1)}l${l} ${h*.6}l${-l} ${h*.4}z`);
// phóng to và dời path chỉ gồm lệnh tuyệt đối M L Q C Z
const tx=(d,s,x,y)=>{let i=0;return d.replace(/-?\d*\.?\d+/g,n=>+(n*s+(i++%2?y:x)).toFixed(1))};
```

## 3. Thuyền và địch

| ID | Dáng nhận ra | Dựng từ khối đơn giản | Màu chính | Số màu | Khác biệt ở cỡ nhỏ |
|---|---|---|---|---|---|
| `reed_skiff` | Ghe nhỏ, mui khum, một buồm vá | Thân lưỡi liềm; mui nửa vòm; buồm tứ giác 2 thanh ngang, miếng vá vuông | `la` `son` `que` `coi` `lam` | 7 | Mui tròn phía lái, mũi đỏ |
| `swallow_runner` | Thân kim, hai buồm cánh én, đuôi chẻ | Lưỡi liềm mảnh; 2 cung nhọn vuốt về lái; đuôi chữ V | `vo` `son` `lam` | 4 | Hai mũi nhọn ngả về sau |
| `whale_barge` | Bụng tròn, đuôi cá voi, một buồm lớn | Bán nguyệt sâu, nửa dưới trắng có rãnh; 2 thuỳ đuôi; 2 kiện hàng | `bien` `vo` `den` `que` | 5 | Đuôi cá voi dựng ở lái |

| `reef_raider` | Ghe thấp, buồm rách tam giác, mũi san hô | Lưỡi liềm; tam giác mép răng cưa; chùm gai ở mũi | `que` `may` `son` | 5 | Mép buồm răng cưa, gai đỏ |
| `black_wave_cutter` | Cánh buồm là một con sóng cuộn đen | Thân lưỡi liềm; đường sóng `WAVE`, vệt bọt `FOAM` | `ink` `may` `vo` | 4 | Móc sóng khép kín |
| `copper_star_enforcer` | Khối hộp vuông, vách gạch đồng, buồm vuông có sao | Đa giác góc gãy; lưới tấm ghép, đinh tán; buồm chữ nhật | `dong` `lam` `den` | 6 | Toàn góc vuông |
| `black_wave_flagship` | Ba con sóng đen trên thân hai tầng | Khung 240×180; `WAVE` ở 3 cỡ; đài lái đỏ, 2 đèn, 4 cửa pháo vàng | `ink` `may` `son` `den` `vo` | 5 | To gấp rưỡi, ba móc sóng |

Mốc để ghép chuyển động (toạ độ trong viewBox của hình; "mảnh" là chỉ số trong mảng, từ 0):

| ID | Mảnh buồm | x cột buồm | y mặt nước | Miệng pháo |
|---|---|---|---|---|
| `reed_skiff` | 1–3 | 92 | 96 | (118, 84) |
| `swallow_runner` | 1–3 | 70; 112 | 94 | (122, 86) |
| `whale_barge` | 1–2 | 84 | 99 | (118, 82) |
| `reef_raider` | 1–2 | 82 | 96 | (104, 92) |
| `black_wave_cutter` | 1–2 | 88 | 96 | (118, 88) |
| `copper_star_enforcer` | 1–3 | 80 | 96 | (98, 83) |
| `black_wave_flagship` | 1–6 | 66; 124; 184 | 146 | (88, 112, 136, 160; 122) |

- Buồm căng hoặc xẹp: vẽ riêng các mảnh buồm bằng `ink(mảnh, 3.2, 2.6)` và co giãn theo trục x quanh cột buồm.
- Che phần dưới mặt nước bằng một dải nước vẽ đè từ y mặt nước.
- Nâng cấp không đổi hình thuyền; cấp hiện bằng 3 ô ở Xưởng Thuyền.
- Ghe Cói xanh lá, mũi đỏ là thuyền người chơi đầu tiên; không dùng xanh lá cho thân thuyền địch.

```js
// ---- thuyền 160x120, mũi hướng phải, nét 3.2, lệch bản 2.6 ----
const eye=(x,y,s=1)=>[[E(x,y,7*s,5*s),P.vo],[C(x+1.5*s,y,2.6*s),1]];
const mean=(x,y,s=1)=>[[tx('M-8 -5 L8 -1 Q6 6 -1 5 Q-7 3 -8 -5Z',s,x,y),P.den],[C(x+1.5*s,y+1.5*s,2*s),1]];
const WAVE='M56 78 Q32 24 92 9 Q134 4 136 34 Q134 47 121 45 Q126 32 110 31 Q95 33 97 52 Q100 68 118 78Z';
const FOAM='M64 70 Q46 28 94 15 Q74 30 76 50 Q78 64 88 72Z';
const SHIPS={
reed_skiff:[["M92 82 L92 10",0],["M66 24 L112 13 Q122 38 116 64 L72 68 Q78 46 66 24Z",P.coi],["M72 37 L117 28 M75 51 L118 45",0],["M95 47 L108 45 L108 57 L95 59Z",P.lam],["M32 82 Q34 56 54 56 Q72 56 74 84Z",P.que],["M42 60 Q38 70 39 82 M54 56 L54 83 M65 60 Q69 70 68 83",0],["M16 76 Q40 84 80 84 Q120 84 148 64 Q142 100 106 104 L56 104 Q28 102 16 76Z",P.la],["M24 88 Q60 96 110 94",0],[G(104,99,3,-18,0,-14,3),1],["M148 64 Q142 100 106 104 Q112 92 113 80 Q132 76 148 64Z",P.son],...eye(127,86)],
swallow_runner:[["M70 84 L70 20 M112 82 L112 26",0],["M78 80 Q88 36 34 5 Q54 40 42 78Z",P.lam],["M122 76 Q132 42 86 15 Q100 44 90 80Z",P.lam],["M49 20 Q66 44 62 79 M100 28 Q112 48 106 78",0],["M8 78 L-0 62 L18 72 L24 58 L28 82Z",P.son],["M8 78 Q60 90 104 84 Q136 78 158 54 Q152 88 116 100 L44 100 Q18 96 8 78Z",P.vo],[G(96,86,3,-20,1,-15,2.5),1],["M13 86 Q60 97 108 91 Q134 86 152 72 Q142 92 116 100 L44 100 Q22 97 13 86Z",P.son],...eye(134,79,.9)],
whale_barge:[["M84 74 L84 6",0],["M50 14 L116 7 Q130 32 122 56 L56 60 Q64 36 50 14Z",P.den],["M57 29 L124 22 M59 45 L125 40",0],["M17 66 Q4 50 0 30 Q15 32 20 44 Q28 33 42 34 Q38 54 28 68Z",P.bien],["M46 70 L46 60 L62 60 L62 72Z",P.que],["M62 72 L62 52 L78 52 L78 74Z",P.que],["M10 60 Q36 74 84 72 Q130 70 154 52 Q158 106 108 110 L58 110 Q12 108 10 60Z",P.bien],[G(112,78,4,-20,.5,-15,3),1],["M15 84 Q46 94 84 94 Q124 94 151 80 Q144 108 108 110 L58 110 Q22 108 15 84Z",P.vo],["M34 91 Q38 102 48 108 M60 94 L66 109 M86 95 L88 109 M112 93 L108 109 M134 88 Q130 100 122 106",0],...eye(131,74,1.15)]
};
const ENEMIES={
reef_raider:[["M82 84 L82 8",0],["M86 10 L132 60 L120 58 L114 70 L102 61 L94 74 L84 64 L68 76 Q82 44 86 10Z",P.may],["M95 38 L106 36 L110 48 L98 50Z",P.son],["M28 72 L62 84 L104 82 L130 66 L130 74 L156 72 L132 86 Q124 102 100 104 L56 104 Q34 100 28 72Z",P.que],["M34 88 Q70 95 118 90",0],[G(98,98,3,-17,0,-13,3),1],["M130 66 L142 58 L140 68 L158 60 L148 72 L156 76 L130 82 L122 74Z",P.son],["M28 72 L18 58 L36 64Z",P.que],...mean(112,90,.95)],
black_wave_cutter:[["M88 86 L88 12",0],[WAVE,P.ink],[FOAM,P.vo,0],["M14 68 Q60 88 106 84 Q136 78 156 52 Q152 96 116 104 L48 104 Q22 100 14 68Z",P.may],["M20 82 Q60 97 108 93 Q136 88 152 74 Q144 98 116 104 L48 104 Q28 102 20 82Z",P.ink],...mean(130,80)],
copper_star_enforcer:[["M80 66 L80 2",0],["M42 10 L118 10 L118 58 L42 58Z",P.lam],["M80 13 L86 28 L102 34 L86 40 L80 55 L74 40 L58 34 L74 28Z",P.den],["M80 2 L98 5 L80 9Z",P.son],["M10 58 L38 58 L42 74 L114 74 L122 58 L156 58 L142 104 L28 104Z",P.dong],["M12 66 L40 66 M17 76 L150 76 M23 90 L146 90 M56 76 L56 90 M88 76 L88 90 M72 90 L72 104 M104 90 L104 104 M42 90 L42 104",0],[C(62,83,3.5)+C(98,83,3.5)+C(78,83,3.5),1],["M118 82 L130 76 L142 82 L130 88Z",P.vo],[C(131,82,2.6),1]]
};
const FLAG=[ // 240x180
["M66 120 L66 34 M124 120 L124 14 M184 116 L184 40",0],
[tx(WAVE,.78,2,42),P.ink],[tx(FOAM,.78,2,42),P.vo,0],[tx(WAVE,1.2,16,6),P.ink],[tx(FOAM,1.2,16,6),P.vo,0],[tx(WAVE,.72,120,42),P.ink],[tx(FOAM,.72,120,42),P.vo,0],
["M14 84 L62 84 L70 112 L176 112 Q212 106 236 72 Q236 140 186 158 L72 158 Q20 150 14 84Z",P.may],
["M22 122 Q90 138 176 132 Q212 124 232 104 Q222 146 186 158 L72 158 Q32 150 22 122Z",P.ink],
["M14 84 L62 84 L66 98 L16 98Z",P.son],["M22 78 L22 66 L32 66 L32 78Z M44 78 L44 66 L54 66 L54 78Z",P.den],["M27 84v-6M49 84v-6",0],
[D(88,122,4,24,0,(x,y)=>C(x,y,5)),P.den],...mean(204,118,1.5)];
```

## 4. Chân dung

| ID | Dáng nhận ra | Dựng từ khối đơn giản | Màu chính | Số màu | Khác biệt ở cỡ nhỏ |
|---|---|---|---|---|---|
| `captain_mai` | Tóc ngang vai, bút cài tai, khăn ca rô | Mái tóc hình chuông; khăn cong kẻ ô | `sen` `la` | 6 | Bút vàng chéo; nền hồng |
| `captain_khoi` | Búi tó, băng trán đỏ đuôi bay, hàm vuông | Đầu đa giác; băng chữ nhật; sẹo 2 nét | `den` `lam` `son` | 6 | Đuôi băng đỏ; nền vàng |
| `captain_ba_sau` | Nón lá rộng, tóc trắng hai bên | Tam giác phẳng 2 vành; mắt cười | `ngoc` `coi` `may` | 6 | Tam giác nón; nền ngọc |
| `npc_keeper_tu` | Râu trắng dài, mũ tròn, lồng đèn bên cạnh | Râu hình giọt; mũ nửa tròn; đèn trên đĩa sáng | `lam` `vo` `den` `son` | 7 | Râu trắng; nền lam |
| `npc_broker_sen` | Búi tóc cài hoa sen, khuyên tai | Vòng tròn búi; hoa 3 cánh; một mày nhướng | `vo` `sen` `den` | 5 | Hoa sen hồng; nền trắng |
| `npc_heir_dong` | Tóc vuốt nhọn sang phải, cổ áo đồng dựng | Mái nhọn; 2 tam giác cổ áo; ghim sao | `coi` `dong` `lam` | 6 | Hai mũi cổ áo; nền cói |
| `npc_wave_lord` | Mũ là con sóng cuộn, râu đen có bọt trắng | Cung sóng phủ nửa trán; một mắt vàng, một mắt nhắm | `son` `ink` `may` | 6 | Mũ sóng; nền đỏ |

**Cuốn sổ** (`ledger`, dùng khi người nói là cuốn sổ, cỡ 72–96): bìa `son` hình chữ V, hai trang `vo` cong, trái ba dòng chữ, phải một vệt gió xoáy, dải đánh dấu `den`; nền `bien` không trùng nền nhân vật nào. 5 màu. Gọi như một chân dung nên hội thoại không cần nhánh riêng. `ico_ledger` 24 px vẫn dùng cho dock.

Mẫu chung: thân, cổ, tai, đầu theo `bust()`; mắt ở y 44–48. Chỉ một biểu cảm cho mỗi người. Muốn thử màu da hay áo thì đổi hai tham số của `bust(da, áo)`.

```js
// ---- chân dung 96x96, nét 3, lệch bản 2 ----
const HEAD='M29 40 Q29 18 48 18 Q67 18 67 40 Q67 62 48 68 Q29 62 29 40Z', NECK='M39 58 L39 76 L57 76 L57 58Z', BODY='M8 98 Q12 76 38 70 L58 70 Q84 76 88 98Z';
const dots=(y=44)=>[[C(40,y,2.4)+C(56,y,2.4),1]], nose=["M48 45 L45 52 L49 53",0];
const bust=(skin,cloth)=>[[BODY,cloth],[NECK,skin],[G(57,66,3,0,3.5,-12,2),1],[C(29,46,4.5)+C(67,46,4.5),skin],[HEAD,skin]];
const FACES={
captain_mai:{bg:P.sen,p:[["M22 66 Q14 10 48 10 Q82 10 74 66 L62 70 L34 70Z",1],...bust(P.da1,P.la),["M28 42 Q28 18 50 17 Q68 18 68 42 Q56 38 48 28 Q42 38 28 42Z",1],...dots(47),["M36 40 Q40 37 43 40 M53 40 Q56 37 60 40",0],nose,["M39 56 Q48 60 57 55 Q55 65 48 65 Q41 65 39 56Z",P.vo],["M26 72 Q48 84 70 72 L76 82 Q48 98 20 82Z",P.vo],["M34 76 L30 87 M44 79 L42 91 M54 79 L56 91 M63 76 L68 87 M24 77 Q48 91 73 77",0],["M66 40 L82 22 L85 25 L70 43Z",P.den]]},
captain_khoi:{bg:P.den,p:[["M48 2 Q58 4 56 14 L40 14 Q38 4 48 2Z",1],["M66 32 L90 24 L84 34 L92 42 L66 38Z",P.son],["M8 98 Q12 76 38 70 L58 70 Q84 76 88 98Z",P.lam],["M36 56 L36 76 L60 76 L60 56Z",P.da2],["M28 36 L30 56 L40 69 L56 69 L66 56 L68 36 Q66 14 48 14 Q30 14 28 36Z",P.da2],["M27 34 Q28 12 48 12 Q68 12 69 34 L60 26 L36 26Z",1],["M27 29 L69 29 L69 37 L27 37Z",P.son],["M34 42 L45 44 M62 42 L51 44",0],...dots(48),["M48 48 L45 54 L50 55",0],["M41 62 L55 62",0],["M60 51 L64 59 M59 57 L65 53",0],["M32 74 L48 88 L64 74 L72 78 L48 98 L24 78Z",P.vo]]},
captain_ba_sau:{bg:P.ngoc,p:[["M26 40 Q18 56 26 66 L70 66 Q78 56 70 40Z",P.vo],...bust(P.da1,P.may),["M4 40 L48 4 L92 40 Q48 50 4 40Z",P.coi],["M18 32 Q48 40 78 32 M32 20 Q48 25 64 20",0],["M34 52 Q39 46 44 52 M52 52 Q57 46 62 52",0],["M31 56 L27 54 M31 59 L28 60 M65 56 L69 54 M65 59 L68 60",0],["M48 51 L46 56 L50 57",0],["M38 60 Q48 66 58 60",0],["M42 62 L42 60",0],["M34 72 L48 90 L62 72",0],["M48 90v8",0]]},
npc_keeper_tu:{bg:P.lam,p:[[C(80,30,18),P.den,0],["M80 2v14",0],["M72 16 L88 16 Q94 26 88 36 L72 36 Q66 26 72 16Z",P.son],["M77 17 Q73 26 77 35 M84 17 Q87 26 84 35",0],...bust(P.da2,P.bien),["M27 34 Q26 12 48 12 Q70 12 69 34 Q48 28 27 34Z",P.den],["M27 34 Q48 27 69 34 L68 40 Q48 34 28 40Z",P.vo],...dots(48.5),["M32 43 Q38 37 45 42 L44 45 Q38 42 33 46Z M64 43 Q58 37 51 42 L52 45 Q58 42 63 46Z",P.vo,0],["M29 50 Q38 58 48 54 Q58 58 67 50 Q70 78 48 94 Q26 78 29 50Z",P.vo],nose,["M42 60 Q48 64 54 60 M40 70 Q42 78 47 84 M56 70 Q55 77 51 82",0]]},
npc_broker_sen:{bg:P.vo,p:[[C(48,14,13),1],["M24 60 Q20 14 48 14 Q76 14 72 60Z",1],...bust(P.da1,P.sen),["M29 42 Q30 20 48 20 Q66 20 67 42 Q62 30 48 27 Q34 30 29 42Z",1],["M60 20 Q58 6 68 2 Q78 6 76 20Z",P.sen],["M58 22 Q50 14 54 6 Q64 8 68 22Z M78 22 Q86 14 82 6 Q72 8 68 22Z",P.sen],...dots(46),["M35 39 L43 40 M53 38 Q57 34 62 37",0],nose,["M41 58 Q49 63 57 56",0],[C(27,55,3)+C(69,55,3),P.den],["M36 71 L58 98 M60 71 L46 88",0]]},
npc_heir_dong:{bg:P.coi,p:[["M8 98 Q12 80 36 74 L60 74 Q84 80 88 98Z",P.lam],["M38 58 L38 78 L58 78 L58 58Z",P.da1],["M32 36 Q32 18 49 18 Q66 18 66 36 Q66 60 50 72 Q33 60 32 36Z",P.da1],["M30 42 Q22 20 38 12 Q58 -2 84 10 Q74 12 70 20 Q70 32 66 42 Q64 28 50 26 Q36 28 34 42Z",1],["M36 40 L46 42 M53 36 Q58 32 63 36",0],["M37 46 L45 46 M54 46 L62 46",0],[C(42,47,2)+C(58,47,2),1],["M49 45 L46 53 L50 54",0],["M44 62 Q52 63 58 57",0],["M22 62 L38 80 L48 98 L20 98Z M74 62 L60 80 L48 98 L76 98Z",P.dong],["M70 82 L72 87 L77 89 L72 91 L70 96 L68 91 L63 89 L68 87Z",P.vo]]},
ledger:{bg:P.bien,p:[["M6 28 L48 36 L90 28 L90 80 L48 90 L6 80Z",P.son],["M12 22 Q32 14 48 28 L48 82 Q32 70 12 75Z",P.vo],["M84 22 Q64 14 48 28 L48 82 Q64 70 84 75Z",P.vo],["M19 33 Q31 30 41 36 M19 44 Q31 41 41 47 M19 55 Q31 52 41 58",0],["M56 60 Q53 40 65 34 Q78 33 78 44 Q75 52 68 48 Q70 42 65 43 Q60 47 63 55 Q70 61 79 57",0],["M66 70 L76 72 L76 93 L71 87 L66 91Z",P.den]]},
npc_wave_lord:{bg:P.son,p:[["M8 98 Q12 76 38 70 L58 70 Q84 76 88 98Z",P.may],...bust(P.da2,P.may).slice(1),["M29 50 Q48 58 67 50 Q68 72 48 78 Q28 72 29 50Z",P.ink],["M33 57 q5 -4 10 0 t10 0 t10 0",0],["M36 60 Q42 55 48 60 Q54 55 60 60 L59 63 Q54 58 48 63 Q42 58 37 63Z",P.vo,0],["M2 42 Q12 6 52 5 Q92 6 94 28 Q92 42 80 38 Q84 28 74 27 Q64 29 66 42 Q34 34 2 42Z",1],["M14 32 Q26 12 54 11 Q38 18 36 31 Q26 29 14 32Z",P.vo,0],[E(57,46,4.6,3),P.den],[C(57.5,46,1.7),1],["M51 41 L63 39",0],["M34 44 L45 47",0]]}
};
```

## 5. Hàng hoá và huy hiệu phe

| ID | Dáng nhận ra | Dựng từ khối đơn giản | Màu chính | Số màu | Khác biệt ở cỡ nhỏ |
|---|---|---|---|---|---|
| `sticky_rice` | Thúng xôi đầy ngọn | Nửa hình tròn trên hình thang; 2 vành đan, vài hạt gạo | `vo` `coi` | 3 | Vòm tròn trên đáy thúng |
| `fish_sauce` | Chum bụng tròn, nắp nón | Hình trứng, băng ngang, giọt; nắp nửa tròn | `que` `coi` `son` `den` | 5 | Băng đỏ ngang bụng |
| `sea_salt` | Đống muối nhọn cạnh ống tre | Tam giác hai mặt sáng tối trên mâm; ống chữ nhật miệng bầu dục | `vo` `ngoc` `la` `coi` | 5 | Tam giác nhọn, thứ duy nhất nhọn đỉnh |
| `white_pepper` | Chuỗi hạt rủ dưới lá | 9 vòng tròn, 7 hạt so le; một lá, cuống cong | `vo` `la` | 3 | Chuỗi hạt tròn, thứ duy nhất toàn chấm |
| `cinnamon_bark` | Bó ba thanh quế dựng đứng | 3 hình chữ nhật cao thấp, đầu bầu dục sáng, lạt lá buộc ngang | `dong` `coi` `la` | 4 | Ba sọc đứng màu cam, lạt xanh |
| `agarwood` | Khúc gỗ thấp, cuộn khói lớn như đám mây | Đa giác bẹt, mặt cắt sáng; một mảng khói uốn dấu phẩy | `que` `coi` `ngoc` | 4 | Mảng khói xanh ngọc chiếm nửa trên |
| `blue_ceramics` | Bình cổ hẹp, nửa dưới lam | Bầu tròn, cổ chữ nhật, mép sóng | `vo` `lam` | 3 | Cổ hẹp, sóng lam |
| `lotus_silk` | Tấm lụa treo, gấu lượn | Trục ngang trắng, chữ nhật gấu sóng, hoa sen 3 cánh | `sen` `vo` | 3 | Hồng, gấu lượn sóng |
| `sedge_mats` | Cuộn chiếu sọc nằm chéo | Hình bình hành, 2 sọc, đầu bầu dục có xoáy | `coi` `son` `vo` | 4 | Sọc đứng và xoáy ở đầu |
| `pearls` | Trai mở, viên ngọc giữa | Quạt 5 múi, bát dưới, hình tròn | `sen` `bien` `vo` | 5 | Hình quạt |

Hai cặp dễ lẫn đã được tách: `sticky_rice` ngọn tròn còn `sea_salt` đỉnh nhọn; `cinnamon_bark` là bó sọc đứng màu cam còn `agarwood` là khối nâu bẹt dưới cuộn khói xanh ngọc.

| ID | Dáng nhận ra | Dựng từ khối đơn giản | Màu chính | Số màu | Khác biệt ở cỡ nhỏ |
|---|---|---|---|---|---|
| `silver_net_guild` | Hình thoi | Vuông xoay 45°, lưới chéo, cá | `ngoc` `vo` | 3 | Khung thoi |
| `copper_star_house` | Bát giác | Vuông vát góc, sao 4 cánh lỗ vuông | `lam` `den` `vo` | 4 | Khung bát giác |
| `lantern_wardens` | Đèn lồng có tua trên dưới | Thân phình, 2 băng ngang, giọt lửa | `son` `vo` `den` | 4 | Có que nhô trên và dưới |
| `black_wave_band` | Hình tròn | Tròn, sóng cuộn đặc mực, vệt bọt | `may` `ink` `vo` | 3 | Khung tròn, gần đen |

Bốn huy hiệu có bốn khung khác nhau, đọc được khi in đen trắng ở 20 px.

```js
// ---- hàng hoá 48x48, nét 2.4, lệch bản 1.6 ----
const GOODS={
sticky_rice:[["M9 22 Q12 7 24 7 Q36 7 39 22Z",P.vo],["M6 22 L42 22 L36 41 L12 41Z",P.coi],["M8 28 L40 28 M10 34.5 L38 34.5 M17 22 L19 41 M31 22 L29 41",0],["M17 15l3 -3M24 13l3 3M29 17l4 -2M19 19l3 -1",0]],
fish_sauce:[["M17 15 L31 15 Q43 21 41 32 Q39 42 31 42 L17 42 Q9 42 7 32 Q5 21 17 15Z",P.que],["M10 15 Q12 5 24 4 Q36 5 38 15Z",P.coi],["M8 25 L40 25 L40 33 L8 33Z",P.son],["M24 26 Q30 29 24 33 Q18 29 24 26Z",P.den,0]],
sea_salt:[["M31 9 L42 9 L42 38 L31 38Z",P.la],["M31 18.5h11M31 28h11",0],[E(36.5,9,5.5,3),P.vo],["M4 38 L20 8 L36 38Z",P.vo],["M20 8 L36 38 L25 38Z",P.ngoc,0],["M20 8 L36 38",0],["M2 37 L40 37 L36 44 L6 44Z",P.coi],[G(12,33,3,3,-6,6,1.5),1]],
white_pepper:[["M25 3 Q20 9 23 16",0],["M25 9 Q32 -1 45 6 Q38 19 25 9Z",P.la],["M27 9 L40 7.5",0],...[[19,17],[28,19],[18,25],[27,27],[19,33],[27.5,35],[22,42]].map(([x,y])=>[C(x,y,4.8),P.vo]),[[[19,17],[28,19],[18,25],[27,27],[19,33],[27.5,35],[22,42]].map(([x,y])=>C(x+1.4,y+1.4,1)).join(''),1],[C(39,40,4.8),P.vo],[C(8,40,4.2),P.vo]],
cinnamon_bark:[["M7 14 L17 14 L17 43 L7 43Z",P.dong],["M31 11 L41 11 L41 40 L31 40Z",P.dong],["M18 8 L30 8 L30 45 L18 45Z",P.dong],[E(12,14,5,4),P.coi],[E(36,11,5,4),P.coi],[E(24,8,6,4.5),P.coi],["M24 8h2.5",0],["M4 25 L44 23 L44 31 L4 33Z",P.la]],
agarwood:[["M21 27 Q9 21 16 11 Q23 1 35 5 Q45 10 40 18 Q35 23 30 18 Q34 13 29 12 Q22 14 26 21 L27 27Z",P.ngoc],["M3 43 L7 30 L17 26 L25 30 L35 25 L45 33 L43 43Z",P.que],["M7 30 L17 26 L14 43 L3 43Z",P.coi],["M20 37 Q29 32 39 36",0]],
blue_ceramics:[["M19 5 L29 5 L28 14 Q42 20 40 31 Q38 42 30 43 L18 43 Q10 42 8 31 Q6 20 20 14Z",P.vo],["M8.5 27 Q14 21 19 27 T29 27 T39.7 27 L39.5 34 Q34 38 24 38 Q14 38 9 34Z",P.lam,0],["M8 28 Q14 21 19 28 T29 28 T40 28",0],["M18 10 L30 10",0]],
lotus_silk:[["M8 14 L40 14 L40 42 Q36 37 32 42 Q28 46 24 42 Q20 37 16 42 Q12 46 8 42Z",P.sen],["M4 5 L44 5 L44 15 L4 15Z",P.vo],["M10 5v10M38 5v10",0],["M24 34 Q12 32 13 24 Q19 24 21 28 Q20 22 24 18 Q28 22 27 28 Q29 24 35 24 Q36 32 24 34Z",P.vo],["M24 34 Q20 30 21 28 M24 34 Q28 30 27 28",0]],
sedge_mats:[["M12 13 L42 8 L42 32 L12 39Z",P.coi],["M20 11.7 L25 10.8 L25 36 L20 37.200Z",P.son,0],["M32 9.7 L37 8.8 L37 33.2 L32 34.400Z",P.son,0],["M20 11.700v25.5M25 10.800v25.200M32 9.700v24.700M37 8.800v24.4",0],[E(11,26,7,13),P.vo],["M11 17 Q16 18 15.5 26 Q15 34 11 34 Q7 33 7.5 26 Q8 21 11 22 Q13 24 11.5 27",0]],
pearls:[["M7 27 Q1 21 6 15 Q7 8 14 8 Q18 3 24 5 Q30 3 34 8 Q41 8 42 15 Q47 21 41 27Z",P.sen],["M19 24 L14 9 M24 22 L24 6 M29 24 L34 9 M14 26 L7 17 M34 26 L41 17",0],["M4 27 Q24 34 44 27 Q41 44 24 44 Q7 44 4 27Z",P.bien],["M14 36 Q24 40 34 36",0],[C(24,27,6.5),P.vo],[E(26,29,2,1.5),P.ngoc,0]]
};
// ---- huy hiệu phe 48x48 ----
const BADGES={
silver_net_guild:[["M24 2 L46 24 L24 46 L2 24Z",P.ngoc],["M13 13 L35 35 M35 13 L13 35 M24 2.5 L45 24 M7.5 18.5 L29.5 40.5 M18.5 7.5 L40.5 29.5 M40.5 18.5 L18.5 40.5 M29.5 7.5 L7.5 29.5",0],["M10 24 Q20 13 31 23 L39 17 L39 31 L31 25 Q20 35 10 24Z",P.vo],[C(17,22.8,1.7),1]],
copper_star_house:[["M15 3 L33 3 L45 15 L45 33 L33 45 L15 45 L3 33 L3 15Z",P.lam],["M24 7 L28.5 19.5 L41 24 L28.5 28.5 L24 41 L19.5 28.5 L7 24 L19.5 19.5Z",P.den],["M21 21h6v6h-6z",P.vo]],
lantern_wardens:[["M24 1 L24 6 M24 42 L24 47",0],["M14 6 L34 6 Q46 15 44 24 Q46 33 34 42 L14 42 Q2 33 4 24 Q2 15 14 6Z",P.son],["M14 6 L34 6 L34 11 L14 11Z M14 37 L34 37 L34 42 L14 42Z",P.vo],["M24 14 Q33 23 30 29 Q27 34 24 34 Q21 34 18 29 Q15 23 24 14Z",P.den]],
black_wave_band:[[C(24,24,21),P.may],["M4 32 Q8 9 27 9 Q40 10 40 21 Q39 28 32 27 Q35 19 27 18 Q20 19 21 27 Q24 36 42 35 Q36 45 24 45 Q10 45 4 32Z",1],["M10 30 Q13 14 26 13 Q16 20 17 29 Q18 38 28 40 Q14 41 10 30Z",P.vo,0]]
};
```

## 6. Cảnh bến và ba pha gió

| ID | Dáng nhận ra | Dựng từ khối đơn giản | Màu chính | Số màu | Khác biệt ở cỡ nhỏ |
|---|---|---|---|---|---|
| `lantern_wharf` | Tam giác ánh đèn: hải đăng sọc, đèn treo toả hai bên | Hình thang cao, 2 mái cong, 4 dây cong, 12 đèn; cầu gỗ | `vo` `son` `lam` `den` | 12 | Sọc đỏ trắng giữa khung |
| `lotus_float` | Thấp và ngang, một bông sen khổng lồ | 2 nhà thang ngược mái cong; bè; sen 3 cánh; 3 lá nổi | `que` `coi` `sen` `la` | 12 | Bông sen cao hơn nhà |
| `salt_dune` | Dãy nón trắng và cối quay gió | 4 tam giác hai mặt; cối 4 cánh; ruộng ô; thúng chai có người | `vo` `ngoc` `coi` `que` | 13 | Tam giác trắng |
| `blue_kiln` | Ba lò hình chai trước rừng răng cưa | 3 thân chai băng lam, miệng lửa, khói xoắn; chum lam | `vo` `lam` `la` `den` | 11 | Ba cái chai có khói |
| `agar_bay` | Hai vách đá kẹp một cây trầm | 2 khối đá vòm; cây tán mây; nhà sàn; dải sương ngang | `may` `la` `que` `vo` | 12 | Khe chữ V giữa hai vách |

Lớp từ sau ra trước: `sky(phase)` → `sea(phase)` → `PORTS[id]` → `rain` (chỉ `phase_storm`). Hành trình tái dùng `sky` cho lớp xa, `sea` cho lớp gần: dải trời lặp mỗi 180 đơn vị, mép nước sâu lặp mỗi 120 đơn vị, nên trôi vòng không lộ mối nối khi dời đúng một chu kỳ.

Chuyển động nền duy nhất mà GAME_FEEL cho phép: `lantern_wharf` các đèn, bốn bến còn lại mép nước sâu.

```js
// ---- pha gió, cảnh bến 360x220 ----
const PHASE={
phase_south_wind:{sky:'#FFE2AE',band:'#FBC98F',disc:'#F08A3C',sea:'#8FCCC1',deep:'#5FAFA9'},
phase_north_wind:{sky:'#DCE9F3',band:'#BCD3E8',disc:'#F6FAF4',sea:'#86ADD3',deep:'#4F7FB5'},
phase_storm:{sky:'#8A8DB2',band:'#6E7299',disc:'#F6B23C',sea:'#4C6595',deep:'#33487A'}};
const w1=(x,y,l,h)=>`M${x} ${y}q${l/2} ${-h} ${l} 0q${-l/2} ${-h*.35} ${-l} 0z`;
const sky=(p,W=360,H=220,cx=180,gust=1)=>{const c=PHASE[p];let s=`<path d="M-400 -600h${W+800}v${H+600}h${-W-800}z" fill="${c.sky}"/>`+
 `<path d="M-360 92q45 -14 90 0${"t90 0".repeat(11)}V${H}H-360z" fill="${c.band}"/>`+
 `<path d="${C(cx+62,58,30)}" fill="${c.disc}"/>`;
 if(p==='phase_south_wind')s+=`<path d="${G(cx+30,66,3,4,7,64,2.6)}" fill="${c.band}"/><path d="${C(cx+59,55,30)}" fill="none" stroke="${K}" stroke-width="2"/><path d="${gust?"M40 62q26 -10 40 -2t30 -8M58 74q18 -6 28 -1":""}M250 26q24 -9 36 -2t28 -6" fill="none" stroke="${P.vo}" stroke-width="4"/>`;
 if(p==='phase_north_wind')s+=`<path d="${C(cx+59,55,30)}M${cx+36} 55a23 23 0 0 0 23 23" fill="none" stroke="${K}" stroke-width="2"/><path d="M30 20l46 26l-50 -20zM84 14l46 26l-50 -20zM296 62l46 26l-50 -20zM18 62l46 26l-50 -20zM312 20l40 23l-44 -17z" fill="${P.lam}"/>`;
 if(p==='phase_storm')s+=`<path d="M190 60q0 -20 22 -18q8 -18 30 -10q18 -14 34 4q24 -2 22 20q-4 12 -20 10h-72q-16 0 -16 -6zM20 40q4 -16 22 -12q12 -16 32 -4q22 -4 22 14q-2 10 -16 10h-46q-14 0 -14 -8z" fill="${P.ink}"/><path d="M214 56q-2 -10 10 -9M250 40q8 -8 18 0M46 38q2 -8 12 -5" fill="none" stroke="${P.vo}" stroke-width="2.2"/>`;
 return s};
const rain=`<path d="${[[30,70],[70,110],[110,62],[150,30],[196,90],[240,84],[290,96],[330,70],[20,140],[346,130],[92,30],[310,40]].map(([x,y])=>`M${x} ${y}l-9 24l5 -23z`).join('')}" fill="${P.vo}"/>`;
const sea=p=>{const c=PHASE[p];return `<path d="M-360 168h1080v400h-1080z" fill="${c.sea}"/><path d="M-360 190q30 -9 60 0${"t60 0".repeat(17)}v400h-1080z" fill="${c.deep}"/><path d="M-360 168H720" stroke="${K}" stroke-width="2.2"/><path d="${[[14,180,34],[92,177,26],[236,179,34],[312,177,28],[40,204,40],[140,210,44],[224,206,36],[300,211,42]].map(([x,y,l])=>w1(x,y,l,6)).join('')}" fill="${K}"/><path d="${[[26,186,22],[104,183,18],[248,185,22],[322,183,18],[52,211,26],[156,217,28],[236,213,24],[314,217,26],[190,186,20],[8,212,18]].map(([x,y,l])=>w1(x,y,l,4)).join('')}" fill="${P.vo}"/>`};
const lantern=(x,y,r,f)=>[[`M${x-r*.55} ${y-r}h${r*1.1}q${r*.9} ${r} 0 ${2*r}h${-r*1.1}q${-r*.9} ${-r} 0 ${-2*r}z`,f]];
const PORTS={
lantern_wharf:[ // hải đăng và dây đèn toả thành tam giác
["M-360 168 L-360 150 Q-260 130 -150 148 Q-70 158 0 146 Q40 128 84 146 L108 168Z",P.la],["M252 168 Q290 126 360 142 Q450 158 540 144 Q640 130 720 150 L720 168Z",P.la],[G(18,152,4,14,1.5,9,2.5)+G(284,152,5,14,1,9,2.5)+G(296,160,4,14,0,9,2.5),1],
["M180 44 Q110 104 34 128 M180 44 Q250 104 326 128 M180 74 Q128 118 82 140 M180 74 Q232 118 278 140M34 122v18M326 122v18M82 134v18M278 134v18",0],
["M154 168 L166 60 L194 60 L206 168Z",P.vo],["M163.5 84 L196.5 84 L199 106 L161 106Z",P.son],["M158.5 128 L201.5 128 L204 150 L156 150Z",P.son],
[G(196,78,2,.7,4,-11,2)+G(200,112,3,.7,5,-14,2)+G(204,156,2,0,5,-12,2),1],["M148 62 Q164 58 164 52 L196 52 Q196 58 212 62 Z",P.lam],["M168 30 L192 30 L194 52 L166 52Z",P.den],["M156 32 Q174 28 180 12 Q186 28 204 32Z",P.lam],["M180 12v-8M176 30v22M184 30v22",0],["M174 168 L174 154 Q180 147 186 154 L186 168Z",1],
...[[148,71],[118,94],[86,111],[52,124]].flatMap(([x,y],i)=>[...lantern(x,y+6,8,i%2?P.den:P.son),...lantern(360-x,y+6,8,i%2?P.son:P.den)]),
...[[142,108],[112,127]].flatMap(([x,y])=>[...lantern(x,y+6,6.5,P.den),...lantern(360-x,y+6,6.5,P.den)]),
["M100 162 L260 162 L268 172 L92 172Z",P.que],["M112 172v20M146 172v22M180 172v22M214 172v22M248 172v20",0]],
lotus_float:[
["M-360 168 L-360 150 Q-180 136 0 148 Q60 136 130 150 T360 146 Q540 136 720 150 L720 168Z",P.la],[G(8,154,4,14,0,9,2.5)+G(300,158,4,14,-.5,9,2.5),1],
["M224 168 Q222 128 236 96",0],["M236 96 Q196 92 186 58 Q214 60 226 76 Q222 48 240 28 Q258 48 254 76 Q266 60 294 58 Q284 92 236 96Z",P.sen],["M236 96 Q218 72 240 28 Q262 72 236 96Z",P.vo],["M236 96 Q206 86 186 58 M236 96 Q272 86 294 58",0],
["M70 124 L78 164 L132 164 L140 124Z",P.que],["M56 126 Q74 116 82 94 Q105 86 128 94 Q136 116 154 126 Q105 114 56 126Z",P.coi],["M82 106 Q105 98 128 106 M72 116 Q105 106 138 116",0],["M97 164v-24h16v24z",1],["M82 134h9v10h-9zM119 134h9v10h-9z",P.den],
[G(137,132,4,-1.2,6,-10,2),1],["M150 136 L155 164 L190 164 L196 136Z",P.que],["M140 138 Q154 130 158 114 Q173 108 188 114 Q192 130 206 138 Q173 128 140 138Z",P.coi],["M167 164v-16h12v16z",P.den],
["M50 164 L212 164 L206 174 L56 174Z",P.vo],["M60 169h142",0],
["M218 172 Q256 156 300 172 Q256 186 218 172Z M258 172 L292 162",P.la],["M12 176 Q36 166 60 178 Q34 190 12 176Z",P.la],["M150 194 Q190 180 232 194 Q190 208 150 194Z M190 194 L170 186",P.la],["M258 172L240 164M34 178L22 172",0]],
salt_dune:[
["M-360 168 L-360 146 Q-180 128 0 140 Q60 120 140 134 T270 126 Q320 122 360 136 Q540 128 720 146 L720 168Z",P.coi],[G(284,136,5,14,1.5,10,2.5)+G(296,146,4,14,0,10,2.5)+G(6,148,2,10,0,8,2.5),1],
["M248 146 L256 66 L264 66 L272 146Z",P.que],[G(270,118,4,.6,6,-13,2.5),1],["M260 66 L250 20 L268 22Z M260 66 L306 56 L304 74Z M260 66 L270 112 L252 110Z M260 66 L214 76 L216 58Z",P.vo],["M260 66 L259 22 M260 66 L304 65 M260 66 L261 110 M260 66 L216 67",0],[C(260,66,5),P.son],
["M64 160 L104 76 L146 160Z",P.vo],["M120 162 L152 96 L186 162Z",P.vo],["M30 162 L56 108 L84 162Z",P.vo],["M176 164 L198 118 L222 164Z",P.vo],
["M104 76 L146 160 L124 160Z M152 96 L186 162 L168 162Z M56 108 L84 162 L69 162Z M198 118 L222 164 L210 164Z",P.ngoc,0],["M104 76 L146 160 M152 96 L186 162 M56 108 L84 162 M198 118 L222 164",0],
["M20 162 L340 162 L340 172 L20 172Z",P.vo],["M70 162v10M120 162v10M170 162v10M220 162v10M270 162v10",0],
["M130 192 Q132 206 156 206 Q180 206 182 192Z",P.que],[E(156,191,26,5.5),P.coi],["M150 188 Q150 176 158 176 Q166 176 166 188Z",P.lam],[C(158,171,6),P.da2],["M148 169 L158 160 L168 169Z",P.coi]],
blue_kiln:[
["M-360 168 L-360 118 L-344 92 L-327 116 L-311 84 L-295 120 L-278 98 L-262 114 L-245 88 L-229 118 L-213 92 L-196 116 L-180 84 L-164 120 L-147 98 L-131 114 L-115 88 L-98 118 L-82 92 L-65 116 L-49 84 L-33 120 L-16 98 L0 114 L14 96 L28 118 L42 88 L58 116 L74 82 L92 116 L108 92 L124 120 L240 120 L254 88 L270 114 L288 80 L306 112 L322 90 L338 116 L350 98 L360 112 L376 92 L393 116 L409 84 L425 120 L442 98 L458 114 L475 88 L491 118 L507 92 L524 116 L540 84 L556 120 L573 98 L589 114 L605 88 L622 118 L638 92 L655 116 L671 84 L687 120 L704 98 L720 114 L720 168Z",P.la],
[[[14,96],[42,88],[74,82],[288,80],[322,90]].map(([x,y])=>G(x+9,y+22,4,1,11,-10,3)).join(""),1],
["M150 164 L154 116 Q166 100 168 64 L192 64 Q194 100 206 116 L210 164Z",P.vo],["M166 64 L194 64 L194 74 L166 74Z",P.lam],["M154 116 Q180 124 206 116 L208 132 Q180 140 152 132Z",P.lam],["M170 164 L170 150 Q180 138 190 150 L190 164Z",P.den],
["M92 164 L95 128 Q104 116 106 90 L124 90 Q126 116 135 128 L138 164Z",P.vo],["M104 90h22v8h-22z",P.lam],["M95 128 Q115 135 135 128 L136 141 Q115 148 93 141Z",P.lam],["M107 164v-10q8 -10 16 0v10z",P.den],
["M224 164 L227 128 Q236 116 238 90 L256 90 Q258 116 267 128 L270 164Z",P.vo],["M236 90h22v8h-22z",P.lam],["M227 128 Q247 135 267 128 L268 141 Q247 148 225 141Z",P.lam],["M239 164v-10q8 -10 16 0v10z",P.den],
["M180 60 Q160 48 176 36 Q194 26 178 10 Q206 20 194 38 Q184 48 190 60Z",P.vo],["M115 86 Q104 76 114 68 Q124 62 116 52 Q134 62 126 72 Q118 78 121 86Z",P.vo],["M247 86 Q236 76 246 68 Q256 62 248 52 Q266 62 258 72 Q250 78 253 86Z",P.vo],
["M20 162 L340 162 L340 172 L20 172Z",P.que],[G(207,146,3,.5,5,-13,2.5)+G(137,150,2,.5,5,-8,2)+G(269,150,2,.5,5,-8,2),1],["M282 162 Q274 150 284 142 L298 142 Q308 150 300 162Z M306 162 Q300 152 308 146 L318 146 Q326 152 320 162Z M44 162 Q36 150 46 142 L60 142 Q70 150 62 162Z",P.lam],["M284 142h14M46 142h14",0]],
agar_bay:[
["M-360 168 L-360 100 Q-300 60 -250 96 Q-210 40 -150 60 Q-110 74 -100 100 Q-60 30 0 60 Q20 36 34 58 Q46 20 70 26 Q92 34 92 84 Q110 96 112 130 L122 168Z",P.may],["M720 168 L720 100 Q660 60 610 96 Q570 40 510 60 Q470 74 460 100 Q420 20 360 46 Q340 30 328 50 Q312 6 288 18 Q262 34 264 84 Q246 100 244 132 L236 168Z",P.may],
["M34 58 Q32 80 40 98 M70 26 Q76 60 70 88 M92 84 Q86 100 94 122 M328 50 Q332 76 322 92 M288 18 Q280 54 288 80 M264 84 Q270 104 262 126",0],
[G(110,130,5,1.8,7,-22,3)+G(90,56,4,.5,8,-13,2.5)+G(356,60,5,0,9,-16,3)+G(290,96,4,0,9,-14,2.5),1],["M44 34 Q56 14 78 24 Q94 28 90 40 Q66 34 44 34Z",P.la],["M266 32 Q276 8 298 14 Q314 18 312 32 Q290 24 266 32Z",P.la],
["M172 164 Q180 134 166 116 Q150 112 142 98 Q160 104 170 104 Q172 88 160 76 Q178 82 184 98 Q194 84 210 82 Q198 96 194 112 Q190 138 200 164Z",P.que],
[G(196,122,5,.5,8,-13,2.5),1],["M124 92 Q120 76 138 76 Q146 60 162 70 Q178 52 194 68 Q214 60 218 76 Q236 80 228 92 Q214 100 200 92 Q184 102 170 92 Q150 104 124 92Z",P.la],
["M-360 112 Q40 94 96 110 Q128 116 140 112 Q120 128 60 124 Q20 122 -360 128Z M720 106 Q320 90 270 108 Q238 118 222 114 Q246 130 300 122 Q340 118 720 124Z M-360 146 Q60 134 120 146 Q90 156 -360 154Z M720 144 Q300 134 246 146 Q290 156 720 152Z",P.vo,0],
["M122 162 L238 162 L246 173 L114 173Z",P.que],["M134 173v18M180 173v20M226 173v18",0],["M208 162v-20h22v20z",P.den],["M200 144 L219 128 L238 144Z",P.son]]
};
const port=(id,p)=>svg('360 220',sky(p)+sea(p)+ink(PORTS[id],2.2,2)+(p==='phase_storm'?rain:''),'preserveAspectRatio="xMidYMax meet" overflow="visible"');
```

## 7. Hải đồ

Năm đảo là bản rút gọn của cảnh bến, giữ đúng dấu hiệu: hải đăng, nhà cạnh sen, nón muối, lò chai, hai vách đá. Tuyến là đường khâu nét đứt; mỗi `<path>` có `data-route` là ID tuyến để tô đậm tuyến đang chọn (nét 5, liền, màu `son`). Gai đỏ cạnh tuyến `salt_dune__agar_bay` là vùng rạn, chỉ để trang trí. Bến chưa mở: đặt `filter: grayscale(1)` lên dấu bến và chồng `ico_lock`; không giấu đảo.

Tâm nút bến, thay cho giá trị mặc định ở SCREEN_SPECS (DS-UX cho phép DS-ART chỉnh). Phần trăm tính theo **khung 4:3 của hình**, không theo ô chứa: đặt nút trong một thẻ `aspect-ratio: 4/3; height: 100%; max-width: 100%; margin: auto` trùng với `<svg>`. Ở ô thấp nhất 302×176, khung là 235×176 và hai tâm gần nhau nhất cách 88 px, trên mức 60 px DS-UX yêu cầu.

| Bến | x % | y % |
|---|---|---|
| `blue_kiln` | 18,75 | 23,33 |
| `agar_bay` | 82,08 | 22,78 |
| `lantern_wharf` | 50,00 | 50,56 |
| `lotus_float` | 19,17 | 79,44 |
| `salt_dune` | 81,25 | 79,44 |

Toạ độ trong `NODES` phục vụ hình; số ngày đi lấy từ bảng của BA-1, không suy từ độ dài đường.

```js
// ---- hải đồ 480x360 ----
const NODES={blue_kiln:[90,84],agar_bay:[394,82],lantern_wharf:[240,182],lotus_float:[92,286],salt_dune:[390,286]};
const ROUTES={lantern_wharf__lotus_float:'M240 182Q190 254 92 286',lantern_wharf__salt_dune:'M240 182Q290 254 390 286',lantern_wharf__blue_kiln:'M240 182Q196 104 90 84',lantern_wharf__agar_bay:'M240 182Q286 102 394 82',lotus_float__salt_dune:'M92 286Q240 334 390 286',lotus_float__blue_kiln:'M92 286Q36 184 90 84',salt_dune__agar_bay:'M390 286Q448 184 394 82'};
const ISLE={ // đảo quanh gốc 0,0
blue_kiln:[["M-34 12 Q-38 -4 -20 -8 Q-4 -18 14 -10 Q36 -8 34 10 Q16 22 -8 18 Q-26 22 -34 12Z",P.la],["M-14 8 L-12 -8 Q-7 -14 -7 -24 L7 -24 Q7 -14 12 -8 L14 8Z",P.vo],["M-12 -8 Q0 -4 12 -8 L13 0 Q0 4 -13 0Z",P.lam],["M14 8v-8q7 -8 14 0v8z",P.lam]],
agar_bay:[["M-36 10 Q-34 -2 -18 -2 L18 -2 Q36 -2 34 12 Q12 22 -10 18 Q-30 20 -36 10Z",P.la],["M-28 8 Q-30 -26 -18 -26 Q-6 -24 -6 8Z",P.may],["M6 8 Q4 -34 18 -34 Q30 -30 30 8Z",P.may],["M-34 -4 Q-10 -12 8 -4 Q24 0 36 -8 Q24 8 6 4 Q-14 0 -34 -4Z",P.vo,0]],
lantern_wharf:[["M-40 12 Q-40 -4 -20 -6 Q4 -14 24 -6 Q42 0 38 14 Q14 24 -12 20 Q-34 22 -40 12Z",P.la],["M0 -36 Q-14 -14 -34 -4 M0 -36 Q14 -14 34 -4",0],["M-9 12 L-5 -24 L5 -24 L9 12Z",P.vo],["M-7 -8h14l1 9h-16z",P.son],["M-6 -34h12v10h-12z",P.den],["M-11 -33 L0 -44 L11 -33Z",P.lam],[C(-17,-14,4)+C(17,-14,4)+C(-29,-6,4)+C(29,-6,4),P.son]],
lotus_float:[["M-38 8 Q-20 -6 0 4 Q-14 18 -38 8Z",P.la],["M-6 14 Q14 2 36 12 Q16 24 -6 14Z",P.la],["M-28 6v-14h26v14z",P.que],["M-35 -6 Q-25 -14 -15 -22 Q-5 -14 5 -6Z",P.coi],["M18 10 Q0 -2 4 -14 Q12 -12 14 -6 Q14 -18 20 -24 Q26 -18 26 -6 Q30 -12 36 -14 Q38 -2 18 10Z",P.sen]],
salt_dune:[["M-38 12 Q-34 -4 -10 -2 Q20 -8 38 8 Q30 20 0 18 Q-26 22 -38 12Z",P.coi],["M-28 10 L-13 -22 L3 10Z",P.vo],["M-4 12 L10 -14 L24 12Z",P.vo],["M-13 -22 L3 10 L-6 10Z M10 -14 L24 12 L16 12Z",P.ngoc,0],[C(29,6,4),P.vo]]};
const at=(id,s)=>`<g transform="translate(${NODES[id]}) scale(1.15)">${s}</g>`;
const map=p=>{const c=PHASE[p],a={phase_south_wind:0,phase_north_wind:180,phase_storm:0}[p];
 let scale='';for(let y=-110;y<480;y+=30)for(let x=(y/30&1)*22-120;x<600;x+=44)scale+=w1(x,y,20,5);
 const gust=p==='phase_storm'?`<path d="M240 40a14 14 0 1 1 -14 14M240 46a8 8 0 1 0 8 8M176 330a10 10 0 1 1 -10 10M22 178a10 10 0 1 1 -10 10M462 150a10 10 0 1 1 -10 10" fill="none" stroke="${P.vo}" stroke-width="4"/>`:
 `<g transform="rotate(${a} 240 180)" fill="none" stroke="${P.vo}" stroke-width="3.5">${[[166,236],[314,236],[24,214],[456,300],[180,90]].map(([x,y])=>`<path d="M${x} ${y}q-10 -18 0 -34t0 -32m-7 9l7 -10l8 8"/>`).join('')}</g>`;
 return svg('480 360',`<path d="M-400 -400h1280v1160h-1280z" fill="${c.sea}"/><path d="${scale}" fill="${c.deep}"/>${gust}<g fill="none" stroke="${p==='phase_storm'?P.vo:K}" stroke-width="3" stroke-dasharray="7 7">${Object.entries(ROUTES).map(([k,d])=>`<path data-route="${k}" d="${d}"/>`).join('')}</g><path d="M382 200l5 -14l6 9l6 -15l5 13l7 -6l1 13z" fill="${P.son}" stroke="${K}" stroke-width="2"/>${Object.keys(ISLE).map(k=>at(k,ink(ISLE[k],2.2,2))).join('')}<g transform="translate(240 268)">${ink([["M0 -22Q8 -8 0 0Q-8 -8 0 -22Z",P.son],["M22 0Q8 8 0 0Q8 -8 22 0Z M0 22Q-8 8 0 0Q8 8 0 22Z M-22 0Q-8 -8 0 0Q-8 8 -22 0Z",P.vo]],2,1.5)}</g>`,'overflow="visible"')};
const mark=id=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-44 -47 88 76"><g stroke-linejoin="round" stroke-linecap="round">${ink(ISLE[id],3.4,2)}</g></svg>`;
```

## 8. Biểu tượng, bậc Chữ Tín, dấu hiệu, ảnh bìa

- **Tiền và thời gian** (7): `ico_tide_coin`, `ico_day`, `ico_phase_south_wind`, `ico_phase_north_wind`, `ico_phase_storm`, `ico_wind_change`, `ico_great_fair`
- **Dịch vụ và dock** (6): `ico_market`, `ico_shipyard`, `ico_guild_hall`, `ico_sea_map`, `ico_ledger`, `ico_rumor`
- **Chỉ số thuyền, dùng luôn cho nhánh nâng cấp** (4): `ico_hull`, `ico_speed`, `ico_hold`, `ico_firepower`
- **Chạm trán** (4): `ico_enc_parley`, `ico_enc_evade`, `ico_enc_fight`, `ico_jettison`
- **Thế trận** (3): `ico_stance_close`, `ico_stance_range`, `ico_stance_withdraw`
- **Chiêu** (5): `ico_skill_volley`, `ico_skill_quick_patch`, `ico_skill_smoke_veil`, `ico_skill_golden_shot`, `ico_skill_borrow_wind`
- **Khế ước** (4): `ico_contract_deliver`, `ico_contract_procure`, `ico_contract_rush`, `ico_contract_consign`
- **Nhóm hàng (khung tròn, tam giác, vuông)** (3): `ico_cat_provisions`, `ico_cat_spices`, `ico_cat_fine`
- **Trạng thái** (8): `ico_trend_up`, `ico_trend_flat`, `ico_trend_down`, `ico_ok`, `ico_bad`, `ico_warn`, `ico_lock`, `ico_crack`
- **Hệ thống** (5): `ico_menu`, `ico_pause`, `ico_close`, `ico_sound_on`, `ico_sound_off`

Biểu tượng một màu `currentColor`, vẽ cho 24 px, đọc được từ 20 px. Bậc Chữ Tín đếm bằng số nút thắt trên dây (hải ước buộc bằng nút): một đến bốn hình thoi, nút thứ tư màu `den`; bậc luôn kèm tên bằng chữ.

```js
// ---- biểu tượng 24x24, nét 2 currentColor; 'F' ở cuối = mảng đặc ----
const ICONS={
ico_tide_coin:[C(12,12,9)+'M7 14q2.5 -4 5 -1t5 -2M9 9h6'],ico_day:['M4 12a8 8 0 0 1 16 0M2 16h20M7 20h10'],
ico_phase_south_wind:['M12 21V5M6 11l6 -7l6 7M5 20q3 -3 3 -6M19 20q-3 -3 -3 -6'],ico_phase_north_wind:['M12 3v16M6 13l6 7l6 -7M5 4q3 3 3 6M19 4q-3 3 -3 6'],ico_phase_storm:[C(12,12,4)+'M16 12q0 -9 -11 -9M8 12q0 9 11 9'],
ico_market:['M12 3v18M7 21h10M4 7l16 -2M4 7l-2 7h5zM20 5l-3 7h5z'],ico_shipyard:['M4 20L14 10M11 5l8 8l2 -4l-6 -6z'],ico_guild_hall:['M2 10Q9 9 12 3Q15 9 22 10M5 10v10M19 10v10M3 20h18M10 20v-6h4v6'],ico_sea_map:['M3 6l6 -2l6 3l6 -2v13l-6 2l-6 -3l-6 2zM9 4v13M15 7v13'],ico_ledger:['M12 6Q8 3 3 4v15q5 -1 9 2q4 -3 9 -2V4q-5 -1 -9 2zM12 6v15M6 9h3M15 9h3M6 13h3'],
ico_hull:['M2 11h20q-2 9 -8 9h-4q-6 0 -8 -9zM12 11V4M8 15h8'],ico_speed:['M7 21V3Q19 8 18 17H7M2 8h3M1 13h4'],ico_hold:['M3 8l9 -5l9 5v9l-9 5l-9 -5zM3 8l9 5l9 -5M12 13v9'],ico_firepower:[C(11,14,7)+'M15 8l3 -3M18 2v2M21 5h-2M20 8l1 1'],
ico_enc_parley:['M3 4h13v9H9l-4 4v-4H3zM19 9h2v9h-2v3l-4 -3h-4'],ico_enc_evade:['M3 19Q14 20 13 12T21 5M15 4l6 1l-2 6M3 13h4M3 8h6'],ico_enc_fight:['M4 4l13 13M20 4L7 17M14 19l5 -5M5 14l5 5M18 18l3 3M6 18l-3 3'],ico_jettison:['M8 3h8v8H8zM8 3l8 8M2 16q3 -3 5 0t5 0t5 0t5 0M5 21h14M12 13v0'],
ico_stance_close:['M2 12h7M6 8l4 4l-4 4M22 12h-7M18 8l-4 4l4 4M12 4v16'],ico_stance_range:['M3 6v12M21 6v12M6 12h12M8 9l-3 3l3 3M16 9l3 3l-3 3'],ico_stance_withdraw:['M21 4v16M17 12H4M9 6l-6 6l6 6'],
ico_skill_volley:[C(5,6,2.5)+C(5,18,2.5)+C(9,12,2.5)+'M10 6h11M10 18h11M14 12h8'],ico_skill_quick_patch:['M4 6h16v12H4zM8 9v6M12 9v6M16 9v6M4 12h16'],ico_skill_smoke_veil:['M5 18a4 4 0 0 1 0 -8a6 6 0 0 1 11 -3a5 5 0 0 1 3 11zM8 14q2 -2 4 0t4 0'],ico_skill_golden_shot:[C(12,12,5)+'M12 1v4M12 19v4M1 12h4M19 12h4'],ico_skill_borrow_wind:['M2 9h12a3.5 3.5 0 1 0 -3 -5M2 14h17a3 3 0 1 1 -3 4M2 19h8'],
ico_contract_deliver:['M3 9h11v11H3zM3 14h11M17 14h5M19 11l3 3l-3 3M8 9V5h9'],ico_contract_procure:['M3 10h18l-3 11H6zM7 10l4 -7M17 10l-4 -7M12 13v5M9.5 15.5h5'],ico_contract_rush:['M6 3h12M6 21h12M7 3q0 6 5 9q-5 3 -5 9M17 3q0 6 -5 9q5 3 5 9'],ico_contract_consign:['M2 15q5 -4 9 0h5q3 0 2 3H9M2 21h13l7 -6M9 4h8v7H9z'],
ico_cat_provisions:[C(12,12,9)+'M12 18V8M12 11q-4 0 -4 -4M12 11q4 0 4 -4M12 15q-4 0 -4 -3M12 15q4 0 4 -3'],ico_cat_spices:['M12 2L22 20H2zM12 9v7M9 14l3 2l3 -2'],ico_cat_fine:['M3 3h18v18H3zM12 7l4 5l-4 5l-4 -5z'],
ico_great_fair:['M12 1v3M8 4h8M8 18h8M8 4q-10 7 0 14M16 4q10 7 0 14M12 18v5M4.5 8.5h15M4.5 13.5h15'],ico_pause:['M8 5v14M16 5v14'],ico_wind_change:['M5 2v20M5 3h14l-4 5l4 5H5'],ico_crack:['M13 2l-4 7l6 4l-5 9M9 9l-5 2M15 13l5 -1'],ico_trend_flat:['M4 9h16M4 15h16'],ico_close:['M6 6l12 12M18 6L6 18'],ico_trend_up:['M12 4L21 19H3zF'],ico_trend_down:['M12 20L3 5h18zF'],ico_ok:['M4 13l5 5L20 6'],ico_bad:['M5 5l14 14M19 5L5 19'],ico_warn:['M12 3v11M12 19v1.5'],ico_lock:['M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4'],ico_sound_on:['M3 9h4l6 -5v16l-6 -5H3zM17 8q3 4 0 8M20 5q5 7 0 14'],ico_sound_off:['M3 9h4l6 -5v16l-6 -5H3zM17 9l5 6M22 9l-5 6'],ico_menu:['M4 6h16M4 12h16M4 18h16'],ico_rumor:['M4 9h4l9 -5v15l-9 -5H4zM7 14l1 6h3l-1 -5M20 8q2 3 0 7']};
const icon=(id,s=24)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[id].map(d=>d.endsWith('F')?`<path d="${d.slice(0,-1)}" fill="currentColor"/>`:`<path d="${d}"/>`).join('')}</svg>`;
// bậc Chữ Tín: 1..4 nút thắt trên dây
const trust=n=>svg('72 20',`<path d="M2 10H70" stroke="${K}" stroke-width="2"/>`+[0,1,2,3].map(i=>{const x=10+i*17.3;return i<n?ink([[`M${x} 3L${x+7} 10L${x} 17L${x-7} 10Z`,i===3?P.den:P.son]],2,1.2):`<path d="${C(x,10,4)}" fill="${P.vo}" stroke="${K}" stroke-width="2"/>`}).join(''));
// ---- dấu hiệu tiêu đề: thuyền cán cân (cột buồm = trụ cân, hai buồm = hai đĩa cân) ----
const LOGO=[["M80 92 L80 8",0],[C(80,9,5),P.son],["M20 28 L140 18 L140 25 L20 35Z",P.que],["M26 34 L18 46 M26 34 L62 46 M134 26 L96 38 M134 26 L142 38",0],
["M8 45 L70 43 Q79 63 72 84 L14 82 Q20 63 8 45Z",P.vo],["M88 38 L148 34 Q157 54 150 71 L92 82 Q98 60 88 38Z",P.den],
[C(46,63,12.5),P.den],["M38 65q4 -7 8 -1t8 -2",0],["M111 48 L138 46 L138 65 L111 68Z",P.son],["M124.5 47v20M111 58l27 -2",0],
["M8 84 Q40 98 80 98 Q124 98 154 72 Q148 112 110 116 L52 116 Q20 114 8 84Z",P.son],["M16 98 Q46 109 82 109 Q122 108 150 90 Q140 114 110 116 L52 116 Q26 114 16 98Z",P.lam],...eye(130,92,1.05)];
// ---- ảnh bìa 1200x630 (khung 360x189) ----
const cover=()=>{const p='phase_south_wind',L=PORTS.lantern_wharf.slice(1);return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 189"><g stroke-linejoin="round" stroke-linecap="round">${sky(p,360,220,240,0)}<g transform="translate(0 -8)">${sea(p)}${ink([["M-6 168 L-6 150 Q70 134 150 150 L190 168Z",P.la],[G(20,154,6,14,.5,9,2.5),1]],1.7,1.6)}<g transform="translate(95 11.8) scale(.93)">${ink(L,1.8,1.7)}</g></g><g transform="translate(16 93) scale(.82)">${ink(SHIPS.reed_skiff,2.3,2)}</g><path d="${w1(14,181,62,7)}${w1(86,184,66,7)}" fill="${P.vo}"/></g></svg>`};
```

## 9. Hàm xuất

```js
const fleet={...SHIPS,...ENEMIES,black_wave_flagship:FLAG};
const phaseOf=p=>has(PHASE,p)?p:'phase_south_wind';
const draw={
good:safe(GOODS,48,48,id=>svg('48 48',ink(GOODS[id],2.4,1.6))),
badge:safe(BADGES,48,48,id=>svg('48 48',ink(BADGES[id],2.4,1.6))),
ship:safe(fleet,160,120,(id,dark)=>svg(id==='black_wave_flagship'?'240 180':'160 120',(dark?halo(fleet[id],9):'')+ink(fleet[id],3.2,2.6))),
face:safe(FACES,96,96,id=>svg('96 96',`<path d="M0 0h96v96H0z" fill="${FACES[id].bg}"/>`+ink(FACES[id].p,3,2))),
port:safe(PORTS,360,220,(id,p)=>port(id,phaseOf(p))),
mark:safe(ISLE,88,76,mark),
map:p=>map(phaseOf(p)),
icon:(id,s=24)=>has(ICONS,id)?icon(id,s):placeholder(id,24).replace('<svg ',`<svg width="${s}" height="${s}" `),
trust:n=>trust(Math.max(1,Math.min(4,n|0))),
cover,logo:()=>svg('160 120',ink(LOGO,3.2,2.6))};
export {draw,placeholder,P,PHASE,NODES,ROUTES,SHIPS,ENEMIES,FLAG,ink,halo,sky,sea,rain};
```

## 10. Thêm hoặc sửa hình

1. Phác bằng 3–5 khối lớn trong đúng viewBox; tô đen toàn bộ, thu về cỡ nhỏ nhất: phải nhận ra và không trùng hình cùng loại.
2. Viết từng mảnh theo thứ tự xa đến gần, mỗi mảnh một đường khép kín và một màu mực.
3. Thêm nét trong `[d,0]` rồi vết đục `G(...)` ở mép phải. Dừng khi còn đọc được ở cỡ nhỏ.
4. Đặt cạnh mẫu neo và kiểm: cỡ lớn, cỡ nhỏ, đen trắng, ba pha gió.
