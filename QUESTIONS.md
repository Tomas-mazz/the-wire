# Project kickoff questions

Each answer is recorded under its question (→ Answer:).

## 1. Goal and usage
1. What will the website be called?
   → Answer: **The Wire** (the name stays in English in both languages). It was originally "El Telegrama / The Wire", simplified when the style became futuristic.
2. Roughly how many people will use it?
   → Answer: Me and some friends. It starts basic, but must be ready to scale if it ever gets a lot of traffic.
3. Where will you view it most: phone, computer or both?
   → Answer: Both equally (responsive design).
4. What language should the news and site be in: Spanish, English or both?
   → Answer: Both, user-selectable. Defaults to the browser language.
   Implementation (step 3): language in the URL (`/es`, `/en`); `/` redirects based on the browser language. Library: next-intl.
5. When during the day will you open it (morning, all day)?
   → Answer: Several times a day. A single daily news update is still enough (prices are live).

## 2. Topics and news
6. Which topics for the first version? (stocks, crypto, programming, others?)
   → Answer: Stocks, Crypto, Programming and Economy/politics.
7. How many stories per topic per day is ideal?
   → Answer: 5 per topic: the 3 most important ones, large and prominent, plus 2 smaller extras below.
8. How long should the short summary be? And the "read more"?
   → Answer: 2–3 line summary. "Read more" shows 1 paragraph, 3 key points and the source link. No photos.
9. Any sources you like or want to avoid?
   → Answer: No preference. Reliable, free sources that can be read automatically (RSS or APIs).
10. Should news be global, from Argentina, from Denmark/Europe, or a mix?
    → Answer: Global for everyone, plus one country chosen by each user. Countries in v1: Argentina, United States and Spain/rest of Europe.
11. Keep old news (history) or only today's?
    → Answer: Keep everything. Browse by date plus keyword search (search comes in v2; data is stored from day one).
12. Does each user pick their topics, or does everyone see the same thing?
    → Answer: Each user picks, without an account. Saved in their browser.

## 3. Live prices (carousel)
13. Which stocks or indices in the stocks carousel?
    → Answer: US indices, big tech, Europe/Denmark and Argentina. It also adapts to the country each user selects.
14. Which cryptocurrencies?
    → Answer: Bitcoin, Ethereum and the top 10 by default. Each user can build their own list.
15. Are stock prices delayed by a few minutes OK, or do you need exact real time?
    → Answer: Delay is fine (free APIs). Crypto is real time (Binance).
16. Which currency for prices (USD, EUR, DKK, ARS)?
    → Answer: Each user chooses, with automatic conversion.
17. Is a ready-made widget OK (e.g. TradingView), or a 100% custom carousel?
    → Answer: 100% custom design.

## 4. Talks and events calendar
18. What kind of events interest you? (tech conferences, company earnings, central bank meetings, crypto events, others?)
    → Answer: All of them: company earnings, central banks/macro, tech conferences and crypto events.
19. Are events loaded automatically, added by hand, or both?
    → Answer: Automatic only (APIs, with AI picking what matters). It doesn't have to be a literal calendar: an interactive, easy-to-read view of what matters this week and the next two. Future idea: paid login to build your own calendar.
20. Do you want reminders before an event?
    → Answer: An "add to my calendar" button (Google Calendar / .ics file).

## 5. Chatbot
21. What should the chatbot do: explain today's news, answer general questions, or both?
    → Answer: First, questions about the news. In the future, also explain concepts.
22. Which AI (Claude, other)? Willing to pay a few dollars a month for the API?
    → Answer: Claude via API; I'll pay a few dollars a month. Future experiment: a local AI (Ollama) on a spare always-on computer.
23. Should the chatbot have a per-person message limit?
    → Answer: Yes, about 20 per day.

## 6. Visual style
> **Change (2026-11-11):** the "old stock exchange" style (paper tape, newspaper serif type) was replaced by a **futuristic, clean** style inspired by starknet.io. The full guide is in `STYLE.md`.

24. What image do you have in mind?
    → Answer: Futuristic and clean, like starknet.io (without copying it).
25. Only gray and black, or an accent color?
    → Answer: Only white and grays, no gradient. The only color is green/red for gains and losses.
26. Light paper-like background or dark?
    → Answer: Dark only (near-black). No light mode.
27. What typography?
    → Answer: A modern, clean sans-serif (Inter), and monospace for prices and numbers.
28. Any extra details?
    → Answer: A subtle background of tickers and numbers (AAPL, BTC, +1.2%…) in the hero, line icons per topic and subtle animations.
29. Any reference website or image you like?
    → Answer: starknet.io (overall style). From Yahoo Finance, the type of content but not the clutter: information should open up progressively.

## 7. Access and users
30. Is the site public, or password / login protected for your friends?
    → Answer: Public.
31. Does each person need their own account (to save topics and favorites)?
    → Answer: Not in v1: preferences are saved in the browser. In the future, paid login for a personal calendar.

## 8. Technical
32. Which languages or frameworks do you know or want to learn with this project?
    → Answer: HTML/CSS/JS, React and Next.js, with TypeScript, plus Tailwind CSS. Intermediate level.
33. Something simple without a database at first, or full setup from the start?
    → Answer: A simple database from the start (free cloud Postgres: Supabase or Neon).
34. Where do you want to host it? Custom domain?
    → Answer: Vercel. Custom domain later.
35. What time should news update each day? (Denmark time)
    → Answer: 08:00.
36. Do you use GitHub? Store the project there?
    → Answer: Yes, public repo. API keys are never committed. Everything in the repo (code, commits, README, docs) is in English.

## 9. Scope and timing
37. What's the minimum the first version needs for you to start using it?
    → Answer: Summarized news by topic, the custom price carousel and country/currency/topic selection.
38. How much time per week can you dedicate?
    → Answer: Under 5 hours.
39. How much are you willing to spend per month (APIs, hosting, domain)?
    → Answer: USD 0–5.
40. How will you know the site works well for you?
    → Answer: I get informed in under 5 minutes, I open it every day, and it runs on its own.

## 10. Portfolio (decided 2026-11-14)
41. What happens to the news site?
    → Answer: Paused. The code stays in the repo to resume later.
42. What is the new project?
    → Answer: A personal investment portfolio under the same brand (The Wire). I log my stock and crypto buys and sells and see how much I have invested, my profit and the % of each asset (donut chart), with live prices.
43. Same app or a separate project?
    → Answer: Same Next.js app and Vercel deploy, as a new section (`/portfolio`). It shares the design, fonts, languages and header.
44. Who can see the portfolio and where is the data stored?
    → Answer: Only me, with login. Data lives in a cloud database so it syncs between phone and computer.
45. Database and login provider?
    → Answer: Supabase (Postgres + Auth). Row Level Security so each row is only readable by its owner. (This also settles question 33: Supabase over Neon.)
46. What does the home page show?
    → Answer: A The Wire landing with two cards: Portfolio (active) and News ("coming soon").
47. Display currency?
    → Answer: USD by default, with a selector to switch currency (converted with daily exchange rates).
48. Which assets?
    → Answer: Crypto and US stocks/ETFs. Any stock or crypto I own can be added (symbol search).
49. What does each buy/sell record store?
    → Answer: Asset, side (buy/sell), quantity, price, date, fee and broker/exchange.

## 11. Investment tracker spec (decided 2026-11-15)
The portfolio grows into a full investment tracker (a ledger, not a broker: no orders, no wallet connect, no trading APIs). This section refines decisions 41–49.
50. Users?
    → Answer: Every user creates their own account. Login (Supabase Auth: magic link) is built first, before the tracker. Replaces 44 ("only me").
51. What is it for?
    → Answer: See my diversification and my average buy price (e.g. BTC), and whether I'm up (green) or down (red), in money and %.
52. Current holdings to load?
    → Answer: BTC, NVIDIA, AMD, Tesla, GoPro, Google.
53. How are holdings organized?
    → Answer: In "projects" (like photo albums): the user creates and names as many as they want, each with its own transactions. Optional fields: description, default broker, strategy, horizon, tags. Projects can be archived without losing history.
54. Views?
    → Answer: A main overview of everything (totals and diversification %), plus separate views per asset class (crypto only, stocks only) and per project.
55. Base currency?
    → Answer: USD for everyone in v1. Other currencies later.
56. Transfers between projects?
    → Answer: No. A sale is logged as a sell.
57. Assets?
    → Answer: US stocks/ETFs and all cryptos in v1; non-US stocks maybe later. Stablecoins count as cash. Fractional quantities are supported.
58. Missing or delisted price?
    → Answer: The user can enter the price manually.
59. Data entry?
    → Answer: Manual entry first. Right after, in v1: import from a screenshot, PDF or broker statement/CSV (Nordnet, Binance, Coinbase…), parsed by Claude (Haiku) and always shown in a review table before saving. This is also how the initial history gets loaded.
60. Cost basis method?
    → Answer: Weighted average cost only. No FIFO, no tax report.
61. Fees?
    → Answer: Optional field. When entered, buy fees add to cost basis and sell fees reduce proceeds.
62. Dividends and staking rewards?
    → Answer: Yes, in v1.
63. Stock splits?
    → Answer: Not in v1: trades are entered with the split-adjusted numbers the broker shows today. A "split" transaction type comes in v2.
64. Prices?
    → Answer: Crypto live via Binance (CoinGecko fallback), US stocks via Finnhub free tier (up to 15 min delay is fine). Latest prices are stored; daily price history comes with insights.
65. Insights?
    → Answer: In v2, for every crypto (and stock) the user holds: as complete as possible without overloading the screen. Methodology and a short disclaimer on each insight panel, full disclaimer in the footer. Never phrased as advice.
66. Numbers and dates?
    → Answer: Exact decimals (Postgres `numeric` + decimal.js, never floats). Dates stored in UTC and shown in the user's time zone, selectable by country in settings.
67. Offline?
    → Answer: Not needed.
68. Export?
    → Answer: CSV export in v1.
69. Design?
    → Answer: Same dark, clean style, plus a subtle blue glow when hovering cards. Charts in v1 (allocation donut). Desktop-first with a good mobile version.
70. Workflow?
    → Answer: Commit at the end of each step without asking. Don't push until the user says so.
71. Sign in with Google?
    → Answer: No. Email magic link only (decided 2026-11-15).
72. Editing the Supabase auth email template?
    → Answer: Not possible without custom SMTP on the free plan. Keep the default email for now (the link must be opened in the same browser). Set up custom SMTP in M8.
73. How is the session shown?
    → Answer: In the header, like most sites: a person icon + "Sign in" when signed out; a round avatar with the user's initial when signed in, opening a menu with the email, Portfolio and Sign out.
74. Fee on a reward (staking/airdrop)?
    → Answer: Optional. When entered, it is added to the cost basis; without it the reward costs 0 (decided 2026-11-17).
75. Dividend income: gross or net of fees/withholding?
    → Answer: Gross. The fee or withholding is still counted in total fees, and the cash balance receives the net amount that actually arrives (decided 2026-11-17).
76. Totals when an open position has no price?
    → Answer: Its market value, cost basis and unrealized P/L are left out (with a visible note), but its realized P/L and dividends still count, since they do not depend on a price (decided 2026-11-17).
77. Node.js version?
    → Answer: Node 22 (`.nvmrc`), required by Vitest 5 and Supabase (decided 2026-11-17).
78. How do database migrations reach Supabase?
    → Answer: Automatically. The Supabase GitHub integration ("Deploy to production") applies new files in `supabase/migrations` when they are merged to `main`. No more pasting into the SQL Editor. The profiles migration was made idempotent because it had been applied by hand (decided 2026-11-17).
79. Who maintains the shared asset catalogue?
    → Answer: Any signed-in user can read it and add a missing asset (e.g. from the search in M4); nobody can edit or delete assets from the app. Duplicates (same class, symbol and exchange) are rejected by the database (decided 2026-11-17).
80. First project?
    → Answer: Created automatically ("Main" / "Principal") on the first visit, and can be renamed. A transaction always has a project (decided 2026-11-17).
81. Asset search before price providers (M5)?
    → Answer: M4 searches the shared catalogue and lets the user add a missing asset by hand (symbol, name, kind: stock / ETF / crypto). Provider search comes in M5 (decided 2026-11-17). Done: typing 2+ letters also searches Finnhub (US stocks/ETFs) and CoinGecko (crypto); picking a result fills in the new asset and saves the provider id so prices match exactly.
82. Portfolio screen layout?
    → Answer: Tabs under /portfolio: Overview · Projects · Transactions, each project with its own page, and a "+ Transaction" button always visible (decided 2026-11-17).
83. Colors?
    → Answer: Three main colors, palette "Amethyst": black #0B0B0B (page), deep violet #33204F (borders, card tint #140F1F) and amethyst #B57CFF (primary buttons, active tabs, links, asset symbols, focus, hover light). Clickable cards get a beam of light that travels around the border on hover, and everything clickable shows the pointing hand. Chosen over blue and other violet options shown side by side. Replaces the plain white accents and the soft blue glow of decision 69 (decided 2026-11-17).
84. Portfolio sections?
    → Answer: Three: Overview (all investments), Crypto (all coins, BTC first) and Stocks. Each has 4 compact summary cards on top, an allocation donut, and more detail below to be defined later (decided 2026-11-17).
85. Which summary cards?
    → Answer: Overview: current value, total P/L, today's change, news. Crypto: BTC average buy price, BTC P/L, total crypto value, news. Stocks: total stocks value, stocks P/L, best and worst of the day, news. Average buy price is shown for BTC only for now (decided 2026-11-17).
86. Green or red card numbers?
    → Answer: All numbers on a section's cards follow that section's result: green in profit, red at a loss. For Crypto it is the BTC price against the BTC average buy price (decided 2026-11-17).
87. News card while the news product is paused?
    → Answer: Shows the most important sample story (short headline + "Open →") in all three sections; real news, by topic, comes later (decided 2026-11-17).
88. Portfolio header?
    → Answer: Highlight the current section in the site header (Portfolio / News), remove the "Portfolio · Your stocks and crypto…" title block, and move the tabs and "+ Transaction" button to a better place. Chosen from options shown side by side: the active link gets an amethyst underline on the header's edge (over a pill or a bigger link), and the tabs plus "+ Transaction" go in a sticky sub-bar under the header, only as wide as the content so it reads as the portfolio's own header (over a toolbar row, tabs inside the header or a sidebar; a sidebar was built first and then dropped by the user). Done before M5 as step S2 (decided 2026-11-17).
89. Where do prices come from?
    → Answer: Crypto from Binance's public market data, with CoinGecko as automatic fallback (Binance may block Vercel's US servers with HTTP 451). US stocks and ETFs from Finnhub's free plan. Prices are cached server-side in `latest_prices`, written only with the Supabase secret key (decided 2026-11-17).
90. How "live" are prices?
    → Answer: Crypto updates every second in the browser over Binance's WebSocket; everything else (and crypto as a backup) is refreshed every 30 s while the page is open (decided 2026-11-17).
91. Manual prices?
    → Answer: Set right in the holdings table: an open position with "No price" shows "Set price", which opens a small field in the cell. The price is private to the user, labelled "manual" with its age, can be edited or removed, and is used only while no provider has a price for that asset (decided 2026-11-17).
92. How to reach the Crypto and Stocks sections?
    → Answer: Two more tabs in the portfolio sub-bar: Overview · Crypto · Stocks · Projects · Transactions (chosen over a switch inside Overview) (decided 2026-11-18).
93. Which % does the P/L card show?
    → Answer: Both, with a "Now / Total" switch on the card. "Now" (the default) is the unrealized P/L of what is held today, divided by its cost. "Total" adds realized P/L and dividends, divided by everything ever invested (buys plus their fees). The same switch is on the Stocks P/L card (decided 2026-11-18).
94. What does the BTC P/L card count?
    → Answer: Only what is held: (BTC price − average buy price) × BTC held, matching the color rule of decision 86 (decided 2026-11-18).
95. What do the cards and the donut look like?
    → Answer: Plain cards (not tinted green or red; only the numbers change color), and a thin donut with the total in the middle and a list of bars beside it (symbol, bar, %, value). Hovering a slice or a bar highlights both, dims the rest and shows a small label with the asset, its % and its value; on phones a tap does the same. Chosen from options shown side by side (compact cards, tinted cards, one strip) (decided 2026-11-18).
96. Donut colors?
    → Answer: Each asset in its brand color (BTC orange, ETH blue, NVDA green…) from a fixed list of common assets in the code; assets not on the list use violet shades. This is the only exception to the rule that green and red mean gains and losses: brand colors appear only in the donut and its bars (decided 2026-11-18).
97. What does the first Crypto card show?
    → Answer: The live BTC price first, large, colored by the section's result; the user's BTC average buy price goes underneath in lighter text. Replaces "BTC average buy price" with the current price as a small grey line (decided 2026-11-18).
98. Where do the BTC average buy price and BTC P/L go?
    → Answer: In one card, the second of the Crypto section: the average buy price large, and under it, small, the P/L of what is held in dollars and percent. The first card keeps the live BTC price, with its 24 h change underneath (decided 2026-11-18).
99. Do day moves (today's change, BTC 24 h, best and worst) get their own green or red?
    → Answer: No. They keep the section's color like every other number on the cards (decision 86); the ▲/▼ arrow shows each one's direction (decided 2026-11-18).
100. Hide amounts?
    → Answer: An eye button in the portfolio sub-bar hides every amount of money and every quantity, showing "••••••" instead (chosen over blurred or blacked-out numbers). Percentages and market prices stay visible because they don't reveal how much someone has. The choice is remembered in the browser and applied before the page paints (decided 2026-11-18).
101. Share performance?
    → Answer: A "Copy summary" button copies a short text of the results of one holding, all stocks, all crypto or the whole portfolio, in a compact format with ▲/▼ arrows, ready to paste into a chat. The user chooses "with amounts" or "only %"; with amounts hidden, "only %" is preselected (decided 2026-11-18).
102. Chatbot to load transactions?
    → Answer: Later, not in M7. M7 is a file upload on the Transactions tab (decided 2026-11-18).
103. Which files does the first import read?
    → Answer: Nordnet, Binance and Coinbase CSV exports, plus a simple The Wire CSV template for any other broker. A help text explains which file to export from each. Uploading the same file again (or a newer export that repeats old rows) never duplicates what was already imported (decided 2026-11-18).
104. Nordnet rows in DKK?
    → Answer: US stocks bought from a DKK account are converted to USD. Rows for stocks outside the US are not imported; the review shows a notice listing them (decided 2026-11-18).
105. Nordnet dividends (a UDBYTTE row plus a UDBYTTESKAT withholding-tax row)?
    → Answer: Imported as one "Dividend" transaction with the gross amount; the withholding tax is its fee, so the user sees both what the company paid and what was withheld (decided 2026-11-18).
106. Nordnet cash deposits (INDBETALING) and zero-value rows such as the Tesla voting right?
    → Answer: Not imported, because the app doesn't track the account's cash. The review lists them as "skipped" so the user knows they were seen (decided 2026-11-18).
107. Does the "Total" column of the transactions table include the fee?
    → Answer: Yes. Buy = quantity × price + fee (what was paid); sell and dividend = quantity × price − fee (what was received) (decided 2026-11-18).
108. Screenshots, PDFs and CSV files from other brokers?
    → Answer: Later, in v2, read with AI and always confirmed in the review table. M7 covers Nordnet, Binance and Coinbase plus the The Wire CSV template, which works for any broker (decided 2026-11-18).
109. Which side of the "Now / Total" switch shows first?
    → Answer: "Total" (realized P/L and dividends included, over everything ever invested) is now the default on the Overview and Stocks P/L cards; "Now" (unrealized P/L of what is held) is one click away. Changes decision 93 (decided 2026-11-18).
110. Where are the settings, and how are they saved?
    → Answer: A "Settings" page at /settings, opened from the account menu (between Portfolio and Sign out). Changes are saved with a "Save" button that shows "Saved" (decided 2026-11-22).
111. What does the saved language do?
    → Answer: Signing in takes the user to their saved language even if the browser is in another one, and it is remembered for a year on that browser so opening the site lands there too. The EN | ES switch in the header also updates it for signed-in users (decided 2026-11-22).
112. How is the time zone chosen?
    → Answer: Pick a country first. A country with one clock (Denmark, Argentina) sets the zone by itself; one with several (the US, Spain with the Canaries) shows a short list. Zones that keep the same time all year are grouped into one choice, e.g. "Eastern Time (GMT−5)" (decided 2026-11-22).
113. Where does the price history for the chart come from?
    → Answer: Crypto from Binance's daily candles (free, no key). Stocks and ETFs from Tiingo's end-of-day prices (free account; data for personal use only), because Finnhub's free plan no longer includes history. Closes are adjusted for splits but not dividends, to match the prices entered (decision 63), and cached in the database so each asset is asked at most every 6 hours (decided 2026-11-22).
114. In the total view, what counts as the period's gain or loss?
    → Answer: The change without the money added or taken out: end value − start value − buys + sells and dividends. Buying more in a month the market fell shows a loss. The line itself shows the real value in dollars (decided 2026-11-22).
115. Which periods and units does the chart have?
    → Answer: 1W · 1M · 3M · 1Y · All, starting on 1M. The line is in dollars with the period's change in dollars and percent above it; "Hide amounts" hides the dollars of the total view (decided 2026-11-22).
116. What does the chart look like, and what happens when a holding is clicked?
    → Answer: The chart on the left (two thirds) and the allocation on the right (one third, donut above its list, as option A of the preview), with the line and its fill green when the period gained and red when it lost (option B). Clicking a holding in the allocation shows its market price; clicking it again or "Show total" goes back (decided 2026-11-22).
117. How do the summary cards look on phones?
    → Answer: Three cards side by side with smaller text and less padding, and the News card below them across the whole width. From large screens the four cards share one row as before (decided 2026-11-22).
118. Where is the CSV export?
    → Answer: An "Export CSV" button on the Transactions tab, next to "Import" (decided 2026-11-25).
119. Which transactions does it export?
    → Answer: The ones the filters show: all of them without filters, or only a project, asset, type or date range when filtered (decided 2026-11-25).
120. What columns does the file have?
    → Answer: The The Wire import template's columns plus a `project` column, so it opens in Excel and can be imported again. Dates in the user's time zone; numbers exact, in USD (decided 2026-11-25).
121. Are cash deposits and withdrawals included?
    → Answer: Yes, so the copy is complete (type deposit / withdrawal). The template can't import them back: on re-import those rows show as unreadable while the rest imports (decided 2026-11-25).
122. Where do the legal notices go?
    → Answer: A footer on every page (landing, login, portfolio, settings, news) with a short line, "The Wire is a personal tracker, not financial advice. Prices come from third parties and may be late or wrong.", and a "Legal notice" link to a /legal page with the full text (decided 2026-11-25).
123. What does the legal page cover?
    → Answer: Four sections: not financial advice; price sources and delays; how the numbers are calculated (average cost, P/L, Now / Total, the chart's change); and your data and privacy (what is stored, where, no selling or tracking, browser storage, export) (decided 2026-11-25).
124. Do the notices show to visitors too?
    → Answer: Yes, the footer is on every page, signed in or not, and /legal is public (decided 2026-11-25).
125. Who do people contact to delete their account?
    → Answer: tomasmazzucco11@gmail.com, published on /legal. A "Delete account" button in Settings can come later (decided 2026-11-25).
126. What does each row of the allocation list show?
    → Answer: Like a market table with three columns under a header row (Asset · Price · Allocation): the logo and symbol with the money held below it ("Hide amounts" masks it); the current price with today's change below it (▲ green / ▼ red); and the share of the section with a bar below it in the slice's color. "Others" groups several holdings, so it has no price (decided 2026-12-01).
127. Where do the logos come from?
    → Answer: CoinGecko's coin images for crypto and Finnhub's company logos for stocks, saved once per asset in the database and shared by everyone. Assets without a logo (ETFs, for example) show their initial in their color. Missing logos are looked up after the page loads, so they appear from the next visit (decided 2026-12-01).
128. What are the "Top" cards and where do they go?
    → Answer: A row of cards on each dashboard tab (Overview: everything held; Crypto; Stocks), below the performance chart and the allocation. One card per open holding with its logo, name, symbol, price, today's change (green ▲ / red ▼) and a small chart of the day, like a market app. Sorted by today's change, best first, and re-sorted live as prices move. The row scrolls sideways with arrows (decided 2026-12-03).
129. What does the small chart of each card show?
    → Answer: Today: crypto over the last 24 hours (Binance 15-minute candles, the same window as its 24 h change) and stocks over the last session (Tiingo IEX 15-minute bars; before the open and at weekends, the previous session). A dashed line marks where the day started, and the live price ends the line. Day prices are cached for everyone in the database: crypto 15 minutes, stocks 30 minutes while the market may be open and 6 hours otherwise, to stay inside Tiingo's free limit (decided 2026-12-03).
130. What is the market tape, and where is it?
    → Answer: A line of prices that moves right to left in an endless loop along the bottom of the portfolio pages, as wide as the page content with faded ends (option A of the preview; the full-screen width and a 3D wheel were turned down) (signed-in only, so visitors don't spend the free API limits): 15 large US companies and the 10 largest cryptocurrencies without stablecoins, with price and today's change. A fixed list, the same for everyone and not tied to the user's holdings; it pauses on hover and stands still with "reduce motion" (decided 2026-12-03).
131. Where does the user see how much they hold of each asset?
    → Answer: Besides the Quantity column of the holdings table, on each Top card under the price ("You hold 0.0523 BTC") and in the allocation list on its own line under the money ("0.0523 BTC"; not for "Others", which mixes assets). "Hide amounts" masks it like money (decided 2026-12-03).
132. What does the market tape do when the computer asks for less motion?
    → Answer: It respects it (Windows "Animation effects" off, macOS "Reduce motion" on): the tape stands still and can be slid by hand (trackpad or Shift + mouse wheel), with no visible scrollbar (decided 2026-12-03).
133. What comes after M8's polish, and in what order?
    → Answer: Five features, each on its own branch and PR: (1) an asset page, (2) candles with zoom on it, (3) technical indicators (SMA, EMA, Bollinger, RSI, MACD; educational, with how each is calculated, never buy/sell signals), (4) a yearly report of realized P/L and dividends with CSV, (5) quick DCA entry from saved plans (decided 2026-12-11).
134. What does the asset page show?
    → Answer: One page per asset across all projects (not one per project): logo, name and class; the live position (the same row as the holdings table, with price, value and P/L); the price chart; a table per project (quantity, avg cost, cost basis, realized P/L, dividends); and every transaction in the asset, with "+ Transaction" preselecting it. The URL holds the asset id, because a symbol alone is not unique. The chart is the dashboard's chart in price mode for now; candles come with Lightweight Charts, used only on this page (decided 2026-12-11).
135. How does the user get to an asset page?
    → Answer: From the symbol and name in the holdings table and from each "Top" card (the whole card is a link). Rows of the allocation list keep picking the chart's asset (decided 2026-12-11).
136. How does the asset page chart work?
    → Answer: TradingView Lightweight Charts 5.3 (open source, Apache 2.0, with its small TradingView logo as the required attribution), only on the asset page. Daily candles by default, with a switch to a line; volume underneath; zoom with the wheel or a pinch and drag to move; periods 1M · 3M (default) · 1Y · All; a crosshair legend with the day's open, high, low and volume; the user's buys and sells as arrows; the average cost as a dashed line. It loads at least the last two years (or from the first trade if earlier), so candles and later indicators have history from before the first buy. Open, high, low and volume are saved next to the close in `price_history` (Binance klines; Tiingo prices adjusted for splits like the close) (decided 2026-12-11).
137. Where do charts for analysis live?
    → Answer: In a new "Analysis" tab next to Overview · Crypto · Stocks (not inside the Overview). It lists your open holdings ("Yours") and your watchlist ("Watching") as chips; the picked asset (`?asset=<id>`, first holding by default) shows the asset page's candle chart, with a link to its position when held. Indicators will be added here (decided 2026-12-11).
138. Which candle time frames?
    → Answer: 1 hour, 1 day and 1 week (not 4 hours). Weekly candles are built from the daily ones; hourly come from Binance (crypto) and Tiingo IEX (stocks, market hours only, a few months, cached for the free limit). Built after the Analysis tab, before indicators (decided 2026-12-11).
139. Can the user chart assets they don't hold?
    → Answer: Yes, with a watchlist: "Add asset" on the Analysis tab searches US stocks and ETFs (Finnhub) and crypto (CoinGecko), like the transaction form; the pick is added to the shared catalogue if needed and saved to the user's own `watchlist` (Row Level Security, owner only). An × takes it off; the catalogue keeps the asset. The history API serves an asset only if the user trades or watches it (decided 2026-12-11).
140. In what order do the next steps go?
    → Answer: Analysis tab with the watchlist → hourly and weekly candles → indicators in the Analysis tab → yearly report → quick DCA (decided 2026-12-11).
