# Glossary: Japanese (ja)

For the second reader. Names inside sentences: `scripts/crowns-cargo/lang/names.ja.json`. The keys `port.*`, `good.*`, `low.*`, `ship.*`, `gov.*`, `foe.*` in the tables are the glossary for the rest.

## 1. General rules

- Game text (houses, ledger, battle, hints): plain form (常体), short, no subject where it can be left out. "We" is not written; where it must be, 「こちら」 or 「わが船」.
- All system text, also saving, browser and settings, is in plain form: one level everywhere. です・ます only in the mouths of people (and in the voice of Annika).
- "If we answer every warning" is 敵の動きをすべて封じれば; "nothing worse" is ほかに罰はない; "does more / less" is 〜に弱い / 〜に強い; what a job can fail by: 失敗のもと.
- Buttons: a noun or the dictionary form of the verb. Never です・ます, never a request.
- Full-width punctuation, `「」` for speech, `『』` inside it or for a quoted word. A full-width space after ！ and ？ inside a line. `……` for a pause.
- Numbers in the stories: one to ten and round numbers (三十年, 二千) in kanji; exact numbers from 11 on, years, sums and every number from a list in digits (41脚, 39通, 23人, 1644年, 312). Numbers in game text: digits.
- Years: 1650年. `{year}年{date}`. ’48 is 1648年.
- 「彼」「彼女」 are avoided. Where a story is about somebody, the name, the office or nothing.
- Brothers and sisters: シマン 兄, ルジア 妹; the sister of Dona Branca 妹; the brother of Mrs Pike 弟; the brothers Leitão 弟さんたち (Tomé was the eldest); Gerrit 叔父.
- The name of the game stays "Crowns & Cargo" in Latin letters.

## 2. Goods, amounts, money

| English | Japanese |
|---|---|
| unit of a good | 荷 (「ワイン10荷」, 「あと{n}荷」). An old word for a load; never used for people |
| coins | 金貨, counted 枚 (「金貨{n}枚」); in buttons 「{n}枚」. The coin in the picture is gold |
| guilder | ギルダー |
| Wine, Salt, Olive oil, Saffron | ワイン, 塩, オリーブ油, サフラン |
| Wool cloth, Clocks, Glassware | 毛織物, 時計, ガラス器 |
| Tobacco, Emeralds, Cocoa, Sugar | タバコ, エメラルド, カカオ, 砂糖 |
| Pepper, Nutmeg, Tea, Silk, Porcelain, Copperware | 胡椒, ナツメグ, 茶, 絹, 磁器, 銅器 |

## 3. Ports, ships, houses

- Ports: リスボン, セビリア, ロンドン, アムステルダム, ヴェネツィア, ハバナ, カルタヘナ, ベラクルス, サルバドール, テーブル湾, ゴア, マラッカ, マカオ, 長崎.
- Types: カラベル, ピンネース, 貨物船 (fluyt: only three letters fit, and "フライト" reads as "flight"), ブリガンティン, フリゲート, ガレオン; pirates: スループ, ブリッグ, 重武装船, シーベック, 戦闘ジャンク, グラブ.
- Ships whose name is a real name: katakana (エストレーラ, コンスタンス, フレーデ, サウダーデ).
- Ships whose name says something (all pirates, the captains' own ships): the meaning, because the joke is in it and because four full-width letters are the room on the button. カササギ, 善意, 正直勘定, よき船路, 公明正大, お買い得, 名案.
- Alone (button, sign) the name stands without 号, in a sentence always with 号: `{ship}号`.
- Houses: 市場, 造船所, 総督府, 倉庫, 酒場, 金貸し.
- hold 船倉, hull 船体, sails 帆, guns 大砲 (counted 門), logbook 航海日誌, log 日誌, Ledger 帳簿, licence 許可証, pass 通行証, job 仕事, task 任務, board (jobs) 掲示板, bounty 賞金.
- **Standing** 評判. Levels: よそ者, 顔なじみ, 信用がある, 港の友.
- Officers 士官: 砲手, 船大工, 主計長, 水先人, 甲板長 (also "bosun"), 帆職人. mate 航海士, cook コック.

## 4. Battle

| English | Japanese |
|---|---|
| Round / Chain / Grape | 鉄弾 / 鎖弾 / 散弾 (same words in the tavern) |
| Repair / Board / Retreat / Stay | 修理 / 移乗 / 離脱 / 残る |
| Douse | 消火 |
| Resolve | 士気 |
| boarders | 斬り込み隊 |
| broadside | 斉射 |
| in front, behind | 前衛, 後衛 |
| Flee (before a battle) | 逃走 |
| Odds | 勝算: かなり有利, 有利, 五分, 不利, かなり不利 (the steps mirror each other); "about {n} in 10" 約{n}割 |

## 5. The four captains

| Captain | First person | Style |
|---|---|---|
| Inês | わたし | Plain form (だ), complete sentences, everyday words, a small turn at the end |
| Thomas | none in the log; 私 where somebody asks him in speech | Report: ends on nouns (「罷免。」「異議なし。」) or plain past, no particles for feeling, no ！. Quoted answers are one or two words |
| Annika | 私 | です・ます in the log, in speech, everywhere. Exact, balanced, never raised. Also from Veracruz on: the politeness is her distance, and it holds until the last page |
| Marco | ぼく | Plain form with 「〜なんだ」「〜だろう」, long runs, ！. Ashamed: short sentences, no ！ |

A line without a variant (`say.*` without `~`) can be spoken by another captain: these have no first person and no strong ending.

The game to the player on the last pages: あなた, plain form.

## 6. Who speaks how

船長 for women and men alike. Everybody says 「〇〇船長」 or 「船長」 to the captains, unless the table says otherwise.

| Speaker → listener | First person | Form | Address |
|---|---|---|---|
| Dom Álvaro → Inês and others | 私 | です・ます, slow, 「〜でしてね」 | 船長; アニカ: デ・ウィットさん; マルコ: ベッリーニさん |
| Sir Edmund → captains | 私 | です・ます, polished, never finishes the kind thing | ヘイル船長, デ・ウィットさん, ベッリーニさん |
| Doña Beatriz → captains | わたくし | です・ます with friendly commands (「お座りなさい」). 「チョコレートは？」 always the same | 船長 |
| Joost → captains, Annika | 私 | です・ます, official, exact; formal to the end | デ・ウィットさん |
| Ser Alvise → captains / Marco | 私 | です・ます, lively / plain, fatherly | 船長 / マルコ, きみ |
| Don Hernando, Don Mateo, Dona Leonor | 私 | です・ます: soft / slow, begins with …… / clear and hard | 船長 |
| Doña Isabel | わたし | です・ます, quick, short, now and then a plain ending | 船長 |
| Doña Luisa → all | 私 | Plain form, few words | ドゥアルテ船長 / (Annika) あなた |
| Kate → all | わたし | Plain form, correct, short, no role language | あんた is not used: あなた, Marco: 坊や |
| Shenvi → captains | 私 | です・ます, professional | 船長 |
| Gerrit → captains | 私 | Plain, soft (「〜だよ」「〜かな」). 「一杯どうだい？」 always the same | 船長, きみ |
| **Gerrit → Annika** | 私 | Plain, soft, family | アニカ, おまえ. **After `break`: です・ます, デ・ウィットさん.** After `drink` it stays family |
| Annika → Gerrit | 私 | です・ます throughout, 叔父 in the log | |
| Gerrit after the story | 私 | `after.malacca.annika.break` です・ます, official; `.drink` plain, family | デ・ウィットさん / アニカ, おまえ |
| Violante → captains / her children / Rui | 私 | です・ます, short / plain at once, before she is sure / plain, cool | 船長 / あなた |
| Kuwata Jinbei → all | 私（わたくし） | Highest register: ございます, ております, humble forms used correctly | 船長, デ・ウィット様, ベッリーニ様 |
| Lin Shouyi → captains | 私 | です・ます, business | あなた方 |
| Rui ↔ Inês | 俺 / わたし | Plain both ways, family | おまえ / 父さん. In the log 「父」. "You sail with me" is an order (「わたしの船に乗って。働いてもらう」) |
| Dona Branca → Inês (her sister: plain and warm) | わたし | です・ます, small sentences | 船長さん |
| Rook → Inês | 俺 | Plain, swagger; the three facts without it | ドゥアルテ |
| Kalfas → captains | 私 | Perfectly polite, sincere | 船長 |
| Fell → Hale | 私 | Plain, clipped, from above | ヘイル君 |
| Smythe → Hale | 自分 | です・ます, reported | |
| Agnese → Marco | 私 | Plain, precise, almost no particles | あなた |
| Esperança → Annika | わたし | Plain, short, leads. Never です・ます | あなた |
| Annika → Esperança | 私 | です・ます | |
| Tavern | various | Plain, 「〜だとさ」 now and then | 船長 |

## 7. Echoes and traps

| Echo | Japanese |
|---|---|
| The chairs | 椅子, 41脚. In the entry 「椅子、41脚。うち二脚は小さい」 |
| Your move | おまえの番 (Rui says it, so the titles have it too, as his words) |
| Four words | 一行 everywhere (words are not counted in Japanese) |
| Late. | 「遅刻。」 One word. The beat "Nine Years Late" is 九年の遅刻 |
| Small cross writing, saving paper | 小さく、不機嫌で、紙を惜しむ字 |
| You never asked | 訊かれなかった (Rook, Dom Álvaro), 私も、訊きませんでした (Annika) |
| His chin | 顎 |
| Fish. | 魚。 |
| In order | 規定どおり: title of Hale's story, his voice, the corridor, the ship Good Order; Gerrit's 「何もかも規定どおりだった」, and his 「書類は規定どおり」 after the break |
| One gun, English, tired | 大砲一門、英国製、くたびれ気味 |
| Receipts | 領収書 |
| Dear reader | 親愛なる読者よ |
| Nobody knows / Somebody lied / Somebody said no / Ask them. | 誰も知らない / 誰かが嘘をついた / 誰かが断った / その人たちに訊くこと。 |
| Crackling | カサカサ |
| & Son | `De Wit & Son` in Latin letters, with the meaning beside it at the first reading of a scene: （デ・ウィットと息子）. Later 「息子」 |
| wit, attempted | 冗談、未遂. The play on the name is gone |
| Tuition | 授業料 (an idiom in Japanese for exactly this) |
| note / bearer | 手形 / 持参人 (the legal word, says nothing about man or woman) |
| page | ページ in all places |
| A good note, on a good house | 確かな家の、確かな手形 |
| the back of it | 裏 |
| Received | 受領 in all three places |
| lamp | ランプ, also for the other one |
| sunset | 夕焼け; "included" 込み |
| A glass? | 一杯どうだい？ |
| More than that | それでは足りない |
| They all say it | みんなそう言う |
| What does the A stand for? For me. | 「Aは、何のAです？」「私です」 |
| wake | 航跡 |
| hand (handwriting) | 筆跡, 字 |
| the line | 戦列 (battle), 線 (form) |
| fathom | 尋 |
| Awake | 起きていた |

## 8. Annika from Veracruz on

- Our word for ourselves: 奴隷にされた人々. The game itself does not say it, as in English.
- 312 stands alone, without a counter: 「312という数」. In the list 「品目の欄は空白」.
- 「人でした。ここに書いておきます。あちらには書かれていないからです。」
- 「あなたの家の帳簿に、わたしたちはずっと載っていた。名前なしで。」
- 黒人: the ordinary modern word, in Esperança's own mouth.
- "buys himself free": 自分の自由を買い取る.
- "ashamed" once, from Gerrit: 恥ずかしくなって.
- Vicente is the elder: his brother is 弟. Everybody did it: みんながしていたこと (Gerrit), みんながしていること (`sugar.annika.again`).
- No word of forgiving, thanks or healing anywhere.

Names, one table (19, counted): マリア・サンバ. ンシンバ. ンズジ. カタリーナ・ルケニ. アントニオ・ンパンズ. グラサ・ンランドゥ. ペドロ・ンバンディ. ジョアナ・マカヤ. フランシスコ・ンカンガ. アナ・ンブンバ. ジョアン・ンサク. マルタ・ルゾロ. ミゲル・ンヴェンバ. テレザ・ンソナ. パウロ・ンザウ. ロザ・マトンド. ルイス・キルアンジ. ベント. ヴィセンテ.

## 9. Kept although the checker says "too long"

- Port names: リスボン, ロンドン, アムステルダム, ヴェネツィア, ベラクルス, サルバドール. These are the only usual names.
- Officers' names (グリート・マース and the others): full names, as in English.
- 折れた砂時計 is the pirates' flag everywhere.
- Annika's variants of the plain game line `gov.workText` stay in plain form: the game speaks there.
