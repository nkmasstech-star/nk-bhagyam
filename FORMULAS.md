# Malabar Results – NK prediction formulas (Nehru's rules)

All predictions are made automatically from past 1st prizes. Code: `src/data/predictions.js`.

## Monthly Analysis
- Take the last 30 draws' 1st prize **last 4 digits**.
- Count each digit 0–9.
- Sort by count: **Top 4**, **Mid 3**, **Low 3**.
- Updates after every verified result.

## Board Numbers (ABC board)
1. Seven digits = Monthly Analysis **Top 4 + Mid 3**.
2. For column **A**: take the A digit (1st of the last 3) from the 1st prize of the **last 3 draws**, and remove those digits from the seven.
3. Pick **3 digits at random** from what remains (top to bottom in column A).
4. Do the same for **B** and **C** using their own positions.

## 3 Digit Numbers
- 3 sets. Each set takes one digit from A, one from B and one from C.
- A column digit is never used twice, so every set is a different order.
- Example: board A 4 6 5, B 3 0 7, C 0 9 6 gives 406 · 639 · 570.

## BC Numbers
- The last 2 digits of the 3 sets of 3 Digit Numbers.

## 4 Digit Numbers
- The same 3 sets in the same order.
- Each set gets one of its own 3 digits, chosen at random, added in front (406 → 6406).

## All Board & Box
- **All Board**: the 2 digits that repeat most among the 9 board digits. Ties are broken at random.
- **Box**: the most repeated digits as 3 digits. If only 2 repeat, the third is a random board digit. The order is kept.

## Power Numbers (last 3 digits)
1. On the 1st of every month, take the previous calendar month's 1st prize last 4 digits.
2. From those, take **Top 4 + Mid 3** (7 digits).
3. Make **30 random 3-digit numbers** from those 7 digits. Repeats are allowed.
4. Show them sorted. They stay the same all month.

## Win checks (Winnings card shows only the hits)
- **Board (chart)**: a column wins if it contains the result digit for that position, in any row. The chart counts as a win only when at least 2 columns win.
- **All Board**: either digit appears anywhere in the last 3.
- **Box**: 2 or more of the last 3 digits are in the box.
- **3 Digit**: an exact last-3 match, or a last-2 match.
- **BC**: the last 2 digits match.
- **4 Digit**: a straight match with the last 4 digits only.
- **Power**: the last 3 digits are among that month's 30 numbers.

## 4D page (₹5,000 and below prizes)
- **Top 6 digits** come from the last 30 draws' ₹5,000 and ₹2,000 prize numbers. If a draw has no ₹2,000 prize, its ₹1,000 numbers are used.
- **4 Digit Predictions**: 12 numbers. Each of the positions A, B, C, D is one of the top 6 digits, mixed.
- **4D Lucky boxes**: 12 boxes, made of the top 6 digits plus 6 more chosen at random from those same digits.
- **NK Lucky boxes**: the top 7 digits from the last 30 draws' 1st prize last 4 digits, plus 5 more chosen at random from those 7.

## When results are used (verification order)
1. 3:00 PM onward: live numbers come in (shown on the result page only).
2. All numbers are out → main site marks the result complete.
3. Final check: the backup site shows the same result (2 sites), or the main site shows the same complete result on two checks in a row (1 site) → **Verified**.
4. Only after Verified: NK predictions (Winnings), community posts, saved posts, My picks, Lucky numbers, ticket checks and the next day's Monthly Analysis use the result.
5. 12:00 AM: the new day's draw card (date, game, draw number) and all its predictions appear at once.

## Push notifications (to build in the Firebase stage) — exactly 3 a day
1. **9:00 AM** — "Today's predictions are ready" (NK Guessing + 4D for today's draw: game name and draw number).
2. **3:00 PM** — "Live result starting soon" (today's game and draw number, open the app to follow it live).
3. **About 10–15 minutes after the full result is out and checked** (usually before 6:00 PM) — "Today's full result is updated", plus which predictions won: NK page items (ABC Board, 3 Digit, BC, 4 Digit, All Board, Box, Power) and 4D page wins with the prize. If nothing won, just the result update.
No other notifications. All notification text is in English only (whatever language the app is set to).

## Data on the phone
- The phone downloads only the last 30 days (data/recent.json). Older days are fetched one month at a time (data/m/YYYY-MM.json) only when a page needs them: an old result from Search date, an older Monthly Chart, 4D Analytics (all months), and last month for Power Numbers.
- Home shows the last 30 draws as cards.

## Notifications (updated 30 Nov): 4 app messages a day + player activity
App messages (English only, never mention "entertainment"):
1. 9:00 AM — "🎯 {Game} {Code} · predictions are ready" / "Today's ABC Board, 3 Digit, BC, 4 Digit and 4D numbers are waiting. Did yesterday's numbers hit? Open and check before the 3 PM draw."
2. 3:00 PM — "🔴 {Game} {Code} goes live in a few minutes" / "The draw starts at 3:00 PM. Watch every prize come in live and check your numbers the moment they appear."
3. ~10–15 min after the full result (all checks done) — with wins: "🏆 {Game} {Code} · full result is out — we have wins!" / "Matched today: NK ABC Board, 3 Digit, 4D ₹500 prize. Tap to see…"; without: "✅ {Game} {Code} · full result is updated".
4. 7:30 PM — "🔮 Predictions for {Next game} {Code} are ready" / "New numbers for {date} are up: ABC Board, 3 Digit, BC, 4 Digit, Box and 4D. Take a look before tomorrow's draw."
Player activity (push when the app is closed, bell dot + list when open; tap opens the post / comments / profile): likes, comments, new followers, shares.
Settings → Notifications: master switch + each of the 8 kinds on/off.

## Prediction day
Predictions are for today's draw until 7:30 PM; from 7:30 PM (after today's full result) they switch to the next draw (date, game, draw number).

## Community posting window (one post per draw)
- Today's draw: posting open until 2:00 PM (1 hour before the draw). Edit once / edit or delete until 1:00 PM on the draw day.
- 2:00 PM until the full result is in (and at least 6:00 PM): posting closed. Likes, comments and reading still work.
- From 6:00 PM, once today's full result is in: new posts are for the next draw (date, game, draw number set automatically).
- Win checks on posts: only wins are shown (number, prize). Nothing is shown when a post did not win.
- Captions and comments: bad words in English, Tamil, Malayalam and Hindi (native script and English letters) are caught while typing — the box turns red and Post/Send stays disabled.
