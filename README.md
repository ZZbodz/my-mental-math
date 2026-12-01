# Zetamac_for_me
My personal zetamac tracker to improve in basic arithmetics.

**Play:** https://zzbodz.github.io/my-mental-math/

A Zetamac-style arithmetic speed game that tracks your progress in Google Sheets.

- Zetamac defaults: addition (2–100) + (2–100), multiplication (2–12) × (2–100), with subtraction and division as their reverses, over 120 seconds.
- Answers are accepted as soon as they're correct, so you never press Enter.
- Every problem is timed. After each run you see average time per operation and your slowest problems.
- The Stats page shows your best score, the average of your last 10 runs, a score chart, your all-time weak spots, and your full history.
- Runs are always saved in the browser. If you connect a Google Sheet, each run is also added as a row there, so your history follows you across devices.
- Export CSV downloads your history for Excel or Apple Numbers.

## 1. Host it on GitHub Pages

1. In this repo on GitHub, go to **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to *Deploy from a branch*, set **Branch** to `main`, set the folder to `/ (root)`, and click **Save**.
3. After about a minute the game is live at https://zzbodz.github.io/my-mental-math/.

On a phone, open that link and use **Share → Add to Home Screen** so it opens like an app.

## 2. Connect a Google Sheet (one-time, about 5 minutes)

1. Create a new Google Sheet (for example, "Mental Math Log").
2. Open **Extensions → Apps Script**, delete the sample code, and paste in the contents of [`apps-script/Code.gs`](apps-script/Code.gs).
   - Optional: set `const TOKEN = 'some-secret';` near the top.
3. Click **Deploy → New deployment**. Click the gear icon, choose **Web app**, and set:
   - **Execute as:** Me
   - **Who has access:** Anyone

   Then click **Deploy** and authorize the script when Google asks. Google will warn that the app is unverified, because it's your own script. Click *Advanced → Go to … (unsafe)*.
4. Copy the **Web app URL**. It ends in `/exec`.
5. In the game, open **Settings → Google Sheets sync**, paste the URL (and your token, if you set one), and click **Save & test**.

Do this once on each device or browser you play on. The URL is stored only in your browser and never in this repo. Keep it private, because anyone who has it can add rows to your sheet. The optional token adds a second layer of protection.

The script creates a `Runs` tab with these columns: `id, date, score, duration_s, ops, default_settings, avg_ms, add_avg_ms, sub_avg_ms, mul_avg_ms, div_avg_ms, problems`. The `problems` column holds every problem from the run with its time in milliseconds.

### Daily tab

The script also builds a `Daily` tab. Type a date in the yellow cell `B1` (it defaults to today) to see:

- that day's **top 3 scores**, with the time of day, average time per problem, and seconds per problem for each operation
- the average for each operation across those 3 runs
- your **weakest operation** (slowest on average) and your **strongest** one

Only runs with the default settings are included, so a 30-second or custom-range practice run doesn't show up in your top 3.

### Updating the script

When `Code.gs` changes in this repo:

1. Paste the new version over the old one in **Extensions → Apps Script**, and save.
2. Pick `setup` in the function dropdown at the top and click **Run**. This repairs old rows and rebuilds the `Daily` tab. It's safe to run again.
3. Go to **Deploy → Manage deployments**, click the pencil icon, set **Version** to *New version*, and click **Deploy**. This keeps the same URL, so you don't need to change anything in the app.

## Files

- `index.html`: the whole app (no build step and no dependencies)
- `apps-script/Code.gs`: the Google Sheets bridge
