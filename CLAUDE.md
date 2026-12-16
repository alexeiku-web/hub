# Hub: how to update it

Alexei's personal dashboard, served by GitHub Pages from the default branch root. He tells Claude an update in conversation; Claude edits `data.json` and pushes.

## Rules
- The repo and site are PUBLIC, and Alexei has accepted that (Nov 16 2026): his to-dos, work checklist and project notes go in `data.json` so they update automatically. Still keep out anything that would do real harm if public: account or ID numbers, passwords, addresses, health details, and anything about other people beyond a first name in a to-do. If an item seems too sensitive, say so and offer the app's "Paste an update from Claude" box instead: `{"todos":[{"cat":"General","text":"..."}],"checklists":{"tvc":["..."]},"lists":[{"list":"books","title":"...","by":"..."}]}`.
- The paste box also takes a private day-count reminder, kept on his phone only and shown on the front page just under the quote: `{"since":{"date":"YYYY-MM-DD","label":"since ...","stages":[{"from":<days>,"title":"...","text":"..."}]}}`. The app counts days from `date` and shows only the number, inside a ring that fills toward the next milestone (7, 14, 30, 60, 90, 180, then years), with milestone markers beside it; the label and stage text are no longer displayed (Dec 8 2026). `{"since":null}` removes it. Never put the date or the stage text in this repo.
- Notes (Dec 11 2026): the front page has a Notes card (one-line jot box plus the newest three) and a `#notes` page where he writes, searches, pins, edits, deletes and files notes into folders he names. Notes live on his phone only (`S.notes` in `index.html`: `{id,text,folder,pinned,at,edited?}`); never put his notes in `data.json`. To hand him notes, give a paste-box block: `{"notes":[{"text":"First line is the title\nrest","folder":"Ideas","pinned":false}]}`.
- Project checklists (the Vancouver Clinic card) are `todos` entries with `cat` set to `p:<project id>`, for example `p:tvc`.
- Never change the `id` of an existing item: ticks on his phone are keyed by id. New items get new unique ids.
- Set `updated` to today's date on every content change.
- No due dates on cards. Order projects with `urgency` (1 is most urgent). The workout tile is always pinned first by the app.
- Quiet projects move from `projects` to `other` (name plus a one-line note). "Bring X back" moves it the other way.
- In `think`, mark Claude's own suggestions `"by":"claude"` and his notes `"by":"me"`.
- Plain text only in `data.json`; the app does not render HTML or markdown.

## data.json shape
- `workoutTrip`: `{date:"YYYY-MM-DD",name}` the trip the workout builds toward. The subtitle beside the date on the front page and on the workout page counts down to it ("8 weeks 2 days until Red Rock Canyon, Feb 12", days only in the last two weeks, nothing once it has passed). A trip date saved in the app on his phone takes precedence over `date`.
- `mantras`: `{id,text,by?,small?}` daily mantras or quotes (`small:true` shows the text smaller). The front page shows one under the title and moves to the next each day, in order, looping. An "Another" link on it steps to the next one for that day only (kept on his phone); the next day the daily order resumes. Add new ones to the end.
- `math`: `{id,q,a?}` Henry's math problem of the day, shown as the last card on the front page. Advanced 4th grade level, one or two short lines each (he copies them onto a small dry erase board), `a` is the answer behind a "Show answer" link. The app moves on one problem each day and on "Next problem", looping; the place is kept on his phone. Add new ones to the end.
- `notices`: `{id,byDay:{"<0-6, Sunday is 0>":"text"},href?}` (or `days:[0-6]` with one `text`) one small muted line under the weather on the front page, shown only on those weekdays; keep each to a single short line (for example the open gym reminder linking to the CYO card).
- `habits`: `{id,label,days:[0-6, Sunday is 0],period:"day"|"week",hideWhenDone}`
- `projects`: `{id,name,urgency,status,next:[{id,text}],think:[{by,text}],refs:[{title,body:[...]}|{title,url}],checklist:true?}`
- `projects[].until` (optional): `"YYYY-MM-DD"` last day the card shows on the front page; after that date the app hides it. Remove the project and its `p:<id>` todos from `data.json` once it has passed.
- `projects[].feature` (optional): `{title,items:[{value,label,sub?}],note?}` a highlighted card of big numbers (`sub` adds a small second line under the label and switches the card to two columns) shown right under "Where it stands" on the project page (for example the spice blend on cider).
- `projects[].links` (optional): `[{title,items:[{title,url,note?}]}]` each group shows as its own headed card of links on the project page, above Reference (for example "Keezer setup items" on cider).
- `todoCats`, `todos`: `{id,cat,text}`
- `dated`: `{id,date:"YYYY-MM-DD",text,url?,link?}` (`url` adds a link after the text, labelled `link`, default "Open") one-off tasks that appear in the Today area on their date and carry over until ticked. Remove old ones once their date is well past.
- `other`: `{name,note}`
- `recipes`: `{id,title,note?,sections:[{title,items:[...],ordered?}]}` each opens as its own page from the Recipes link on the front page (`ordered:true` numbers the items, for steps). Write the steps in your own words rather than copying a published recipe's text.
- `lists`: `{id,name,items:[{id,title,by?,note?}]}` with ids `books`, `films`, `kidfilms`

## Checking a change
Serve the folder (`python3 -m http.server`) and open it; `?date=YYYY-MM-DD` previews another day. Bump `VERSION` in `sw.js` only when `index.html` changes in a way that must replace cached copies.

## Weather
The line under the date and the `#weather` page show a Portland, Oregon forecast fetched in the browser from Open-Meteo (`WX_URL` in `index.html`, city-level coordinates, no key). The last forecast is cached on the phone and shown with its time when it is over 3 hours old. Keep the Open-Meteo credit on the weather page.

## Workout schedule
On any day whose session mentions the treadmill, the workout tile shows a "Start treadmill timer" button under the steps. One tap runs every segment back to back (for example 5 min easy, 6 rounds of 1 min hard and 2 min easy, 5 min easy) with the phase label, round number, countdown, what is next, and beeps at each change. The segments are read from the step text (`tmSegments` in `index.html`): keep steps in the forms "N min easy.", "R rounds: A min hard, B min easy." and "Treadmill: N–M min ..." so the timer keeps working. Timer state is on his phone only.

On any day with a board session, the workout tile shows a "Start Beastmaker timer" button under the board rows (Dec 15 2026). One tap runs the whole session: a 10 s lead-in, then every hang, rest and change of hold back to back, showing the hold, Hang or Rest, the countdown, the hang or set number and what is next, with beeps, a spoken cue ("Voice on/off" link) and Pause, Skip ahead and Stop. Board rows tick themselves as each one finishes. The segments are read from the row text (`bmSegments` in `index.html`): keep rows in the forms "N × S s ...", "N × A–B s ...", "N repeater sets ...", "N × R pull-ups" or "N × R scapular pulls", joined by ", then " when one hold has two parts; "X min rest" in a row sets the rest between its hangs. Defaults are the `BM_` constants: repeater 7 s on, 3 s off, six times, 3 min between sets; 1 min between single hangs (3 min on M4 max hangs); 90 s between pull-up sets; 2 min when changing holds (3 min after repeaters or max hangs). Timer state is on his phone only (`S.bm`, `S.bmVoice`).

The 8-week plan, the trip-prep phase after week 8 (two rope days, one board day) and the 7-day taper before the trip are built into `index.html` (`DAYS`, `PREP`, `TAPER`). Gym climbing is held back until `GYM_FROM` (45) days before the trip (Dec 12 2026): until then Saturday is at home (`satBoard` easy endurance hangs, Strength C, stretch) and the plan repeats week 8 rather than entering trip prep; from then Saturday is `GYM_SAT` (easy for two weeks, then harder), and trip prep follows once the 8 weeks are done. The start date and trip date are set by Alexei in the app and stored on his phone, not in this repo.
