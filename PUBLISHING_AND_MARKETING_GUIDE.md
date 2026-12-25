# Publishing, Monetization & Viral Advertising Playbook — REAL AD GAMES

This guide gives you the exact, end-to-end roadmap to ship **REAL AD GAMES** across **Web Portals, iOS App Store, and Google Play**, swap the `$0.00` parody store into **real revenue**, and scale traffic with **organic viral hooks + paid UA**.

---

## 1. Publishing Channels (Start Fast -> Scale Big)

### Phase A: Instant Web Launch (Day 1 — \$0 Cost)
Because the project is a pure static Vite + React + TypeScript bundle (`npm run build` -> `dist/`), it deploys in under 60 seconds with global CDN speed:
1. **Vercel / Cloudflare Pages / Netlify**: Connect your GitHub repo (`Joeysuh/mobile-ad-arcade`), build command `npm run build`, output directory `dist`. Point a memorable domain (e.g., `realadgames.com` or `playrealadgames.io`).
2. **HTML5 Game Portals (Massive Free Organic Traffic!)**:
   - **Poki** (`developers.poki.com`): Millions of daily casual players; pays rev-share on rewarded video + midroll ads.
   - **CrazyGames** (`developer.crazygames.com`): Huge browser arcade audience; simple 1-file JS SDK (`CrazyGames.SDK.ad.requestAd('rewarded')`).
   - **Itch.io**: Upload zipped `dist/` for instant indie community discovery & viral embeds.
   - **YouTube Playables & Discord Activities**: Both accept lightweight HTML5 bundles (`< 15 MB` — yours is `< 1 MB`!) with zero app install friction!
   - **Telegram Mini Apps**: Huge hyper-casual viral loop with built-in **Telegram Stars** microtransactions.

### Phase B: iOS App Store & Google Play (Week 2 — Native Mobile Wrapper)
You do **not** need to rewrite the app in Swift or Kotlin. Wrap this exact Vite build with **Capacitor** (by Ionic):
```bash
npm install @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android
npx cap init "Real Ad Games" "com.joeysuh.realadgames" --web-dir dist
npm run build
npx cap add ios
npx cap add android
npx cap sync
```
- **Google Play Console**: \$25 one-time developer fee. Upload an `.aab` bundle from Android Studio (`npx cap open android`).
- **Apple App Store**: \$99/year Apple Developer Program. Open in Xcode (`npx cap open ios`).
  - *Tip for Apple Review Guideline 4.2 (Minimum Functionality)*: Emphasize native haptics (`@capacitor/haptics`), Game Center leaderboards, native In-App Purchases, offline playability, and 65 handcrafted levels across 7 distinct engines.

---

## 2. Turning Parody Microtransactions into Real Revenue

Right now, all economy hooks (`GEM_PACKS`, Piggy Bank, Battle Pass+, No-Ads Express Pass, Lucky Wheel, 2× Victory Coins Ad) are cleanly centralized in `src/App.tsx` and `src/engine/shop.ts`.

### A. Real Rewarded Video Ads (Replace `FakeAdModal.tsx`)
Players *love* rewarded ads when they are 100% opt-in (like your **2× Victory Coins**, **Free Daily Spin**, and **+50 💎 Loot** buttons):
- **On Web**: Integrate **CrazyGames SDK**, **Poki SDK**, or **Google AdSense for Games (H5 Games Ads)**. Swap `setFakeAdPurpose(...)` to call the ad SDK's `showRewardedAd()` callback -> grant reward in `onRewarded()`.
- **On iOS / Android**: Use **AppLovin MAX** or **Google AdMob** via `@capacitor-community/admob`. Typical hyper-casual eCPM in US/Canada is **\$12–\$28 per 1,000 rewarded video views**.

### B. Real In-App Purchases (Replace Simulated `$0.00` Checkout)
- **On iOS & Android (Best Practice)**: Use **RevenueCat** (`@revenuecat/purchases-capacitor`). It handles Apple StoreKit 2, Google Play Billing, receipt validation, subscriptions (`Royal VIP Pass`), non-consumables (`No-Ads Express Pass`, `Battle Pass+`), and consumables (`Gem Packs`, `Piggy Bank Smash`) with one unified API.
  - Keep a **hybrid monetization model**: ~60% Rewarded Video Ads + ~40% IAP (`No-Ads \$3.99`, `Piggy Bank \$2.99`, `Battle Pass \$9.99`, `Starter Deal \$1.99`).
- **On Web**: Use **Stripe Checkout** or **Paddle / Lemon Squeezy** (Merchant of Record — handles global sales tax/VAT automatically!). Create a lightweight backend (e.g., Cloud Run / Firebase / Supabase) with a Stripe webhook that verifies payment and writes coins/gems/VIP to the player's cloud save (`Firestore` or `Supabase Auth`).

### C. Legal / Compliance Checklist for Real IAP & Gacha
- Display exact drop probabilities on Gacha Crates (already shown on your crate cards! Apple & Google require explicit odds disclosure for loot boxes).
- Include a **Restore Purchases** button in the Shop header (mandatory for Apple App Store approval).
- Add a clean **Privacy Policy** & **Terms of Service** link, plus a **GDPR / ATT (App Tracking Transparency)** consent prompt before initializing ad SDKs.

---

## 3. Viral Advertising & User Acquisition (UA) Playbook

You have one of the **strongest natural viral hooks in gaming**:
> **"Every mobile game ad is fake... so I actually built ALL 7 of them into one real game."**

### A. Organic Viral Short-Form Video (TikTok, YouTube Shorts, Instagram Reels)
Post 1–2 short vertical videos (9:16 — your phone frame is ALREADY native 9:16!) per day for 14 days:
1. **Hook #1 (The "Wait, it's real?!" Reveal)**: Split-screen top: classic annoying fake ad fail -> bottom: you actually playing **Bridge Blitz**, **Save the Doge**, and **Pull the Pin** smoothly at 60fps. Caption: *"They lied in every ad so we built the real version. Link in bio."*
2. **Hook #2 (Rage-Bait Fail Clip — Classic Hyper-Casual Psychology)**: Record yourself intentionally failing **Tower Math Level 14** by 11 power or drawing a bad dome in **Save the Doge** so a bee sneaks in at `0.2s` left! Comments explode with *"BRO JUST HOOK THE PEG!!"* -> drives massive algorithmic reach.
3. **Hook #3 (Nightmare Challenge)**: *"Only 0.1% can beat Siege Defense Map 6 on NIGHTMARE without a Tactical Nuke."*
4. **Hook #4 (Parody Microtransaction Comedy)**: Show smashing the Piggy Bank & unlocking the `$499.99* -> $0.00 FREE` Billionaire God Pack — comedy clips get crazy shares!

### B. Community Launches (Zero Ad Spend)
- **Reddit**: Post a 20-second GIF + playable web link on `r/WebGames`, `r/IndieGaming`, `r/gaming`, `r/AndroidGaming`, `r/iosgaming`, and `r/PlayMyGame` (check each subreddit's self-promo day!).
- **Product Hunt & Hacker News ("Show HN")**: *"Show HN: I built all 7 iconic fake mobile-ad games for real in React + HTML5 Canvas (zero external assets)"* — devs & gamers love procedural Canvas/Web Audio engineering stories.
- **Micro-Influencers (YouTube / Twitch / TikTok)**: Offer \$50–\$200 sponsorships or custom **Creator Skin Codes** to mobile gaming & variety creators to race each other on Nightmare mode.

### C. Paid User Acquisition (Once Retention & LTV Are Proven)
1. **Export Playable Ads**: Because your games are pure HTML5 Canvas, you can bundle Level 1 of **Bridge Blitz** or **Save the Doge** as a single-file MRAID HTML5 Playable Ad for **Meta (Instagram/Facebook), TikTok Ads, AppLovin, and Unity Ads**! Playable ads routinely cut Cost Per Install (CPI) by **30–50%**.
2. **Key Metrics to Track** (add **PostHog**, **Firebase Analytics**, or **GameAnalytics**):
   - **D1 Retention**: Target `> 35%` (your 7-Day Daily Calendar + Free Daily Spin directly boost this!)
   - **D7 Retention**: Target `> 12%` (driven by 65 levels, 4 difficulties, and Battle Pass!)
   - **Session Length**: Target `8–15 min` (switching between 7 distinct game genres keeps players hooked!)
   - **ROAS (Return on Ad Spend)**: Scale paid ads aggressively once `LTV (Day 30) > 1.3 × CPI`.
