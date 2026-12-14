# Music

GH-1 Farm has four looping background tracks. This page explains which one plays when, how the volume works, how the
files are loaded, and where the music came from. The code is the music block in `site/app.js` (search for
`const MUS =`).

## 1. The tracks

All files are in `site/music/`. Each track ships in two formats:

| Track | Plays | Ogg (Opus) | M4A (AAC) | Loop length |
|---|---|---|---|---|
| `day` | The farm by day | `day.ogg` | `day.m4a` | about 116 s |
| `night` | The farm by night | `night.ogg` | `night.m4a` | about 116 s |
| `story_good` | Story scenes | `story_good.ogg` | `story_good.m4a` | about 86 s |
| `story_sad` | Story scenes once a sad line is spoken | `story_sad.ogg` | `story_sad.m4a` | about 86 s |

The page uses Ogg Opus when the browser can play it (`canPlayType('audio/ogg; codecs="opus"')`), and M4A otherwise.
The M4A copies are for Safari before 18.4, which has no Ogg Opus.

## 2. When each track plays

`musicTrack()` picks the track; `musicTick()` runs once a second (and when the tab is shown or hidden) and switches to
it.

| Situation | Track |
|---|---|
| A story scene is on screen (the body has the class `staging` or `cine`, or `#cine` is visible) | `story_good` |
| ...and a scene line with the mood `sad` or `crying` has come up | `story_sad`, until the scene ends |
| Otherwise, game clock from 18:30 to 06:00 | `night` |
| Otherwise | `day` |

The day and night switch follows the **game** clock (`S.clock_min`), not the real time.

Switching is a crossfade of about 3 seconds: each track has its own gain node, the new one rises and the old one
falls, and the old `<audio>` element is paused after 4 seconds.

Music is silent:

* before the game has started (no `S.farm` yet);
* while the tab is hidden;
* when the music volume is 0;
* when **Sound** is off, because music goes through the same output as the sound effects (`SND.out`), which is
  muted then.

## 3. Volume

Open **More**. The slider under the sound button sets the music volume from 0 to 100 % in steps of 5. The label reads
"Music: {v}%".

* The value is saved in `localStorage` under `gh1-music`. The default is 60.
* The **Sound** button (saved as `gh1-sound`) mutes all audio, music included.

To reset the music volume, delete `gh1-music` in devtools (Application, Local storage) and reload.

## 4. Loading

Music is never loaded until it can play:

* Nothing is downloaded while the music volume is 0. (With **Sound** off but the volume above 0, the wanted track
  is still fetched and plays into the muted output.)
* A track is fetched only when it is the one wanted, so a short visit by day never downloads the night or story
  tracks.
* On iOS an `<audio>` element may only play later if it was first started inside a tap. On each tap the page starts
  the currently wanted track silently, one track per tap, so there is no burst of several megabytes on mobile data.
* If the browser refuses to play (no tap yet), the next tick tries again.

The music files are not in the service worker's pre-cache list (`SHELL` in `site/sw.js`). Like the game's other
files they are fetched network first and saved to the cache only when the whole file comes back (status 200).
Partial range responses (206), which browsers often use for audio, are not cached, so music may be missing when
playing offline.

## 5. Provenance

The full record is [site/music/PROVENANCE.md](../site/music/PROVENANCE.md). In short:

* All four tracks were generated on 2026-12-12 with Higgsfield (Plus plan), using the ElevenLabs Music v2.5 model.
  They are instrumental, one take each.
* The prompts describe a style only. No existing game, song or composer is named.
* The briefs: `day` is a soothing daytime farm chiptune (F major, 88 BPM); `night` a calm night chiptune (D major,
  70 BPM); `story_good` a chill, whimsical story moment (C major, 84 BPM, light swing); `story_sad` a wistful story
  moment (A minor, 66 BPM).
* `story_good` is a second take; the first take was kept aside unused.
* PROVENANCE.md lists the Higgsfield job id of every take.
* The generated masters (120 s for day and night, 90 s for the story tracks) were cut into loops locally with
  ffmpeg: cut at a bar line, with the end blended into the start. That is why the shipped files are a few seconds
  shorter. The masters themselves are not in the repository; only the encoded `.ogg` and `.m4a` loops are.

## 6. Replacing or adding a track

1. Make a seamless loop and encode it as both Ogg Opus and AAC in M4A, with the same base name, in `site/music/`.
2. To add a track rather than replace one, teach `musicTrack()` when to return its name. Also add it to the
   `MUS_TRACKS` list next to it, which names the tracks (nothing reads that list at the moment).
3. Record where it came from in `site/music/PROVENANCE.md`.
4. Bump `CACHE` in `site/sw.js` so installed copies drop any cached old file.

See also [DEBUGGING.md](DEBUGGING.md) for the service worker and `localStorage` keys, and
[ARCHITECTURE.md](ARCHITECTURE.md) for how the page and the simulation fit together.
