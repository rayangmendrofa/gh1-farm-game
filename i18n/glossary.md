# GH-1 Farm translation glossary

Every translation chunk uses this file. Languages: `en` (source), `id` Bahasa Indonesia, `ms` Bahasa Melayu
(Malaysia), `fil` Filipino, `th` Thai. Files: `i18n/<lang>/<chunk>.json`; fill in `tr` only. Check your file with
`py tools/i18n_check.py --lang <lang> --chunk <chunk>` (no errors allowed).

## How an entry reads

```json
{"en": "Bring {n} {unit} of {product}", "ref": "site/app.js:2302", "who": null, "mood": null, "max": null, "tr": ""}
```

* `en` is the key. Never edit it. `ref` says where it is used. `who` / `mood` are the speaker and their mood
  (see Voices). `max` is a length budget in visible cells (Thai counts 0.85 a cell): stay under it.
* `one` (when present) is the singular of a counted string; `en` is the plural. id, ms, th and fil give one form:
  a plain string in `tr`. A client string may also take `{"one": "...", "other": "..."}`, but none of ours needs it.
* `ctx: "px"` means the text is drawn in the pixel font: id/ms/fil use only A-Z, 0-9 and `. , · : / % + - = ! ? ~ < > ' ( ) #`
  (accents are dropped automatically, so `Ñ` shows as N). Thai is drawn by the fallback path.
* `stale: true` means the English changed after it was translated; `was` is the old English. Retranslate, then
  delete `stale` and `was`. A stale entry is not shipped (the game shows the English until then).

## Rules for every language

* Placeholders `{name}` are named: keep every one, exactly, and move them where your grammar wants them. Never add
  braces. Keep `<b> </b> <i> </i> <br>` in the same order. Keep the count of `%`, `▸`, `×`, `♪` and line breaks.
* Never build a sentence from pieces: if a string reads wrong in your language because it is half a sentence, say
  so in a `"note"` field rather than forcing it.
* Numbers: Arabic digits in every language (Thai too). The game formats them (`1.234` in id, `1,234` in ms/fil/th).
* Keep the game's voice: short, dry, warm, the punchline last.
* UPPERCASE source headings (`MORE`, `SPEED`): write your translation in uppercase too (Thai has no case).
* The English already mixes Indonesian words (kopi, bakso, kangkung, kemarau, pancaroba, hujan, cucu, sayang, Bos,
  Haiya). Keep them in every language. In id/ms they are just words (drop the English gloss: "Kemarau. The dry
  season..." becomes "Kemarau."). In fil/th keep the gloss pattern. Never "fix" them into local equivalents (no
  local festivals, no local foods).
* **Forbidden**: the real-world name of the island the setting is drawn from, and the name of its language, never
  appear in any language, not even in a gloss (for example explaining Ya'ahowu as a "greeting from <island>").
  `tools/i18n_check.py` fails on them (the exact words are in `FORBIDDEN`, tools/i18n_extract.py).

## Do not translate (DNT)

The full list is `i18n/dnt.txt` (the validator checks it: a term in the English must be in your text, exactly,
accents included: Molaö, Faogöli, Fanuwö). In short:

* People and honorifics: Pak, Bu, Kak, Koh, Ci, Bang, Ama, Ina, Nenek, Kakek, Papa, Mama, Akong, Pendeta, Pak Imam,
  Bu Guru, dr., Pak Gubernur, Kapten, Si (Si Gajah, Si Biru, Si Tua), and every name (Sari, Darto, Yuni, Faogöli,
  Yasokhi, Dodo, Zebua, Ita, Marta, Yoel, Hendra, Mawar, Jeremi Gulö, Halawa, Ndruru, Lase, Zalukhu, Ernita, Rina,
  Budi Santoso, Aminah, Ahmad, Mendrofa...). Exception: "Little Dodo" may be localized; one form per language:
  id **Dodo Kecil**, ms **Dodo Kecil**, fil **Munting Dodo**, th **Dodo น้อย**.
* Places: Hulayo, Hulayo Utara, Molaö, Talewu, Fanuwö, Gawalo, Toyawa, Tanjung Faya, Sungai Maö, Pasar Molaö,
  Gereja Molaö, Masjid Talewu, SD Molaö, Puskesmas Molaö, Balai Desa, Toko Hendra, Samudera Hindia, Jakarta, Medan,
  Klaten, Batam, Pekanbaru, Sabah.
* Festivals, customs, island words: Hari Sowaya, Hari Ulayang, Hari Sowuli, Pekan Talewu, Malam Sinaru, Olayo,
  Sotali, Löwatö, Ya'ahowu, Hadia duria, Saohagölö, Kawöla, Ladunö, Odulö, Böi, Mofanö, köfö, tölu, löma, gotong
  royong, surat kuasa, Assalamualaikum, Alhamdulillah, Natal.
* PLC and panel words: PLC, HMI, ST, RESET, START, STOP, AUTO, MAN, E-stop, alarm codes (A00-A99), tags (P-201,
  XV-201, LT-201, LSL-201, TT-501, FT-201, F-602, ST-101, Z1-Z4, -K0), units (kg, L, %, °C, mS/cm, pH, EC),
  GH-1/2/3, T-101.
* Diegetic Indonesian signs in the pixel font: BAKSO, AMBIL, PANCING, BUNGA, HULAYO, HULAYO UTARA, MOLAO, TALEWU,
  FANUWO, SAMUDERA HINDIA, TOYAWA, 1959, BUS. Translated signs: MARKET, FRESH, SALE, FOR SALE, HOUSE, MUSHROOM, ZOO,
  BUILDING, BAGLOGS (keep the word baglog), `build {house}`. `LV{n}` stays `LV{n}`.
* Cheats are never in a catalog.

## 7.1 Game terms

| en | id | ms | fil | th |
|---|---|---|---|---|
| Farm (dock) | Kebun | Ladang | Bukid | ฟาร์ม |
| Story (dock) / Story book | Cerita / Buku cerita | Cerita / Buku cerita | Kuwento / Aklat ng kuwento | เรื่องราว / สมุดเรื่องราว |
| Market | Pasar | Pasar | Palengke | ตลาด |
| Map | Peta | Peta | Mapa | แผนที่ |
| Trees (crop / upgrade tree) | Pohon (pohon tanaman / pohon peningkatan) | Pokok (pokok tanaman / pokok naik taraf) | Puno (crop tree / upgrade tree) | แผนผัง (ผังพืช / ผังอัปเกรด) |
| More | Lainnya | Lagi | Iba pa | เพิ่มเติม |
| Grandpa's notebook / page / chapter | buku catatan Kakek / halaman / bab | buku nota Kakek / halaman / bab | kuwaderno ni Lolo / pahina / kabanata | สมุดบันทึกของคุณตา / หน้า / บท |
| Keepsake | kenang-kenangan | cenderamata | alaala | ของที่ระลึก |
| Letter | surat | surat | liham | จดหมาย |
| Hearts (friendship) | hati | hati | puso | หัวใจ |
| Neighbours | Tetangga | Jiran | Kapitbahay | เพื่อนบ้าน |
| Greenhouse | rumah kaca | rumah hijau | greenhouse | โรงเรือน |
| Bed (growing bed) | bedengan | batas | taniman | แปลง |
| Harvest | panen | tuai | ani | เก็บเกี่ยว |
| Seeds | bibit | benih | binhi | เมล็ดพันธุ์ |
| Coins | koin | syiling | coins | เหรียญ |
| XP / Level | XP / Level | XP / Tahap | XP / Level | XP / เลเวล |
| Upgrade | peningkatan (short: upgrade) | naik taraf | upgrade | อัปเกรด |
| Tool / Part | alat / suku cadang | alat / alat ganti | gamit / piyesa | เครื่องมือ / อะไหล่ |
| Order / Buyer / Deliver | pesanan / pembeli / antar | pesanan / pembeli / hantar | order / buyer / i-deliver | ออร์เดอร์ / ผู้ซื้อ / ส่ง |
| Basket | keranjang | bakul | basket | ตะกร้า |
| Pen (animals) | kandang | kandang | kulungan | คอก |
| Mushroom house / baglog | rumah jamur / baglog | rumah cendawan / baglog | bahay-kabute / baglog | โรงเห็ด / baglog |
| Festival | perayaan | perayaan | pista | เทศกาล |
| Village project / stage / fund | proyek desa / tahap / danai | projek kampung / peringkat / biayai | proyekto ng baryo / yugto / pondohan | โครงการหมู่บ้าน / ขั้น / ลงทุน |
| Endeavour (venture) | usaha | usaha | negosyo | กิจการ |
| Problem / Repair / Technician / Call out | masalah / perbaiki / teknisi / panggil | masalah / baiki / juruteknik / panggil | problema / ayusin / technician / tumawag | ปัญหา / ซ่อม / ช่าง / เรียกช่าง |
| Hand over (button) | Serahkan | Serahkan | Iabot | ส่งมอบ |
| Next ▸ / Chat ▸ | Lanjut ▸ / Ngobrol ▸ | Seterusnya ▸ / Sembang ▸ | Susunod ▸ / Kuwentuhan ▸ | ถัดไป ▸ / คุย ▸ |
| Season: dry / rains coming / wet / rains ending | Kemarau / Pancaroba: hujan datang / Musim hujan / Pancaroba: hujan reda | Kemarau / Pancaroba: hujan datang / Musim hujan / Pancaroba: hujan reda | Tag-init (kemarau) / Pancaroba: paparating ang ulan / Tag-ulan (hujan) / Pancaroba: humuhupa ang ulan | หน้าแล้ง (kemarau) / Pancaroba: ฝนกำลังมา / หน้าฝน (hujan) / Pancaroba: ฝนกำลังหมด |
| Hands-off (runs itself) | jalan sendiri | berjalan sendiri | kusang tumatakbo | ทำงานเอง |
| Language (More menu) | the heading stays `LANGUAGE · BAHASA · WIKA · ภาษา` in every language; the five names stay English, Bahasa Indonesia, Bahasa Melayu, Filipino, ไทย | | | |

Family words: Grandpa / Grandma in the English are Kakek / Nenek. id, ms: *Kakek* / *Nenek*. fil: *Lolo* / *Nenek*
(Nenek is her name). th: คุณตา / Nenek. Papa stays *Papa* everywhere.

## 7.2 PLC terms (F1 and every technical tip)

DNT: PLC, HMI, ST, RESET, START, STOP, AUTO, MAN, E-stop, alarm codes, tags, units. Translate the words:

| en | id | ms | fil | th |
|---|---|---|---|---|
| pump | pompa | pam | bomba | ปั๊ม |
| valve | katup | injap | valve | วาล์ว |
| tank | tangki | tangki | tangke | ถัง |
| sensor / transmitter | sensor / transmitter | penderia / pemancar | sensor / transmitter | เซนเซอร์ / ทรานสมิตเตอร์ |
| fault | gangguan | kerosakan | sira (fault) | ความผิดปกติ |
| alarm / trip | alarm / trip | penggera / trip | alarm / trip | สัญญาณเตือน / ทริป |
| interlock | interlock | interlock | interlock | อินเตอร์ล็อก |
| setpoint | setpoint | titik set | setpoint | ค่าตั้ง |
| wiring / wire break | kabel / kabel putus | pendawaian / wayar putus | wiring / putol na wire | การเดินสาย / สายขาด |
| fuse / relay / contactor | sekering / relai / kontaktor | fius / geganti / penyentuh | fuse / relay / contactor | ฟิวส์ / รีเลย์ / คอนแทกเตอร์ |
| drip line / dripper | selang tetes / penetes | paip titis / penitis | drip line / dripper | สายน้ำหยด / หัวน้ำหยด |
| stock solution / acid | larutan stok / asam | larutan stok / asid | stock solution / asido | สารละลายเข้มข้น / กรด |
| inspect / diagnose | periksa / diagnosis | periksa / diagnosis | suriin / i-diagnose | ตรวจสอบ / วินิจฉัย |

## 7.3 Voices (speaker id -> tone; M/F is for the Thai particles)

| who | Name | M/F | Voice | Calls the player |
|---|---|---|---|---|
| me | the farmer (player) | neutral | city grandchild, wry, warming up | (Thai: เรา, no particles) |
| aminah | Nenek | F | loving, teasing letters, Muslim greetings | cucu |
| ahmad | Papa | M | guarded, few words | by name / nak |
| faogoli | Ama Faogöli | M | elder, ceremonial, slow, proverbs; no slang | child, cucu |
| sari | Bu Sari | F | brisk, practical, "Sensible." | cucu |
| darto | Pak Darto | M | gentle beekeeper, rambles | nak |
| yuni | Kak Yuni | F | electrician, fast, technical, big-sister | you, adik |
| yasokhi | Ama & Ina Yasokhi | M+F | bickering old couple, deaf jokes | cucu |
| dodo | Ama Dodo | M | fisherman, sea metaphors | nak |
| zebua | Pak Zebua (+ Ita F, Marta F, Yoel M) | M | laconic, "Hm.", "Ask Ita." | Mendrofa |
| hendra | Koh Hendra | M | salesman, exclamations, "I never round", Haiya | Bos |
| mawar | Ina Mawar | F | gossip, market banter, sayang | sayang |
| jeremy | Pak Jeremi | M | retired radio DJ, loud, broadcast patter, Bang Jeremi | listener / friend |
| halawa | Pak Halawa | M | bus driver, timetable jokes | passenger |
| ndruru | Pak Ndruru | M | postman, gossip relay | |
| lase | Pendeta Lase | M | pastor, kind, choir jokes; formal | |
| zalukhu | Pak Imam Zalukhu | M | imam, peacemaker, measured; formal | |
| ernita | Bu Guru Ernita | F | teacher, explains, exclamation marks | |
| rina | dr. Rina | F | young doctor, homesick, precise | |
| budi | Pak Budi | M | resort agent, polite, corporate | Mas/Mbak: keep the English "you" |

## Grammar and register

* **id (Bahasa Indonesia)**: no plural after numbers ("3 bedengan"). UI is imperative and neutral ("Panen",
  "Beli bibit"); no "Anda" on buttons, "kamu" in tips. The player: "aku" with peers (Kak Yuni, Ita, Dodo, Koh
  Hendra), "saya" with elders, officials and Pak Budi. NPCs call the player "kamu", elders "cucu" / "nak". Spoken
  particles (kok, sih, dong, ya, lho) at most one per line, never in Ama Faogöli's or Pak Imam's lines. PLC terms
  stay English; pompa, katup, tangki, sensor, sekering, relai.
* **ms (Bahasa Melayu, Malaysia)**: translate from the English; the id file is only a reference for names and
  jokes. Do not copy Indonesian. Watch *percuma*, *boleh*, *kereta* (car), *bas*, *teksi*, *kedai*, *jam* vs
  *pukul*, *pejabat*, *wang*, *cendawan*, *syiling*, *tahap*, *naik taraf*, *jiran*, *pam*, *injap*, *fius*,
  *geganti*. Pronouns: "saya/awak" for player and peers, "kamu" from elders, "cucu". Institution names (SD,
  Puskesmas, Balai Desa) stay as they are.
* **fil (Filipino)**: standard Filipino with the Taglish Philippine games use for tech and UI (PLC, sensor, valve,
  upgrade, level, coins, order). The player uses *po/opo* and *kayo* with elders and officials, *ka/ikaw* with
  peers. *apo* only where the English has "cucu", at most once a scene (keep "cucu" itself). No "mga" after
  numerals. Safe counted patterns: "Mag-ani nang {n} beses", "{unit}: {n}". ñ only in Spanish-derived words.
* **th (Thai)**: no spaces between words; a space marks a clause or sentence break; put a space on each side of a
  `{placeholder}`. No plural; counts take the classifier that comes in `{unit}` ("{product} {n} {unit}").
  Particles follow the speaker's gender (Voices): male ครับ, female ค่ะ/คะ, in polite speech to elders and strangers;
  elders speaking down and close friends drop them (warm elder women: นะ, จ้ะ). The player is gender-neutral: no
  ครับ/ค่ะ, first person เรา, soften with นะ. UI text: neutral, no particles. Names and honorifics stay in Latin
  script (Pak Darto). Use the source's quote marks.

## Length budgets (`max`, in visible cells)

| Context | Budget |
|---|---|
| Dock labels (Farm, Story, Market, Map, Trees, More) | 8 |
| HUD slot names, `short` fields (crops, items, pens) | 7-9 |
| Popup titles (MORE, BUYER'S ORDER) | 18 |
| Menu buttons (Next morning, Show farmer) | 16 |
| Fanfare ribbon title / page text | 22 / 2 lines of 30 |
| Crop tree node | 2 lines of 17 |
| Speech box buttons (Next ▸, Chat ▸) | 10 |
| Toasts | 44 (soft) |
