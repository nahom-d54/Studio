# 🎧 Studio — YouTube Audio Player for Devs

> A minimal YouTube audio player built for developers who code with lo-fi in the background.

If you're like me, you listen to YouTube while coding.

Some of us:

- Keep 10 browser tabs open
- Play music from our phones
- Fight YouTube’s background restrictions
- Lose focus when the browser crashes

So I built **Studio**.

A **React Native app** that plays YouTube audio cleanly in the background while you code.

## 📸 Preview

<p align="center">
  <img src="./assets/images/img1.jpg" width="250" />
  <img src="./assets/images/img2.jpg" width="250" />
  <img src="./assets/images/img3.jpg" width="250" />
  <img src="./assets/images/img4.jpg" width="250" />
  <img src="./assets/images/img5.jpg" width="250" />
</p>

<p align="center">
  <video width="500" controls>
    <source src="./assets/demo.mp4" type="video/mp4">
    Your browser does not support the video tag.
  </video>
</p>

---

## ✨ Features

- 🎵 Play YouTube audio in background
- 📱 Mobile-first experience
- ⚡ Lightweight & minimal UI
- 🤖 Android-native extraction powered by `yt-dlp`
- 🧠 Built for developers who just want focus music

---

## 🏗 Tech Stack

### App

- React Native
- Expo
- Expo Modules (Android local native module)

### Extraction Runtime

- Native Android module (local Expo module)
- `yt-dlp` binary on Android runtime/dev client

---

## 🧩 How It Works

1. The app receives a YouTube URL from search/history/favorites.
2. `searchLink` calls `api/audio-extractor.ts`.
3. The adapter invokes the Android native `AudioExtractor` module.
4. Native code runs `yt-dlp`, selects the best audio-only stream, and returns `{ audioUrl, title, thumbnail }`.
5. The player streams `audioUrl` via `expo-av`.

Simple. Clean. Dev-focused.

---

## ⚠️ Android-Only Extraction (Current Scope)

- Audio extraction is currently implemented for **Android dev client builds**.
- iOS/web are not yet wired to this native module path.
- Common graceful-failure cases handled:
  - private/restricted/unavailable videos
  - videos with no audio-only stream
  - network/extractor failures

---

## 🚀 Run It Locally

### 1️⃣ Clone the App

```bash
git clone https://github.com/Natnsis/Studio
cd Studio
npm install
npm start
```

### 2️⃣ Configure Environment Variables

Create a `.env` file in the app root (already scaffolded in this repo) and set:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_KEY`
- `EXPO_PUBLIC_YT_KEY` (optional fallback for public metadata)

### 3️⃣ Android Native Extraction Setup

This repository uses a **local Expo module** at `modules/audio-extractor`.

- Ensure your Android environment is set up for Expo dev client builds.
- Host update endpoints with this contract:
  - `{base_url}/check-updates` → `{ "latest": "2026.03.13" }`
  - `{base_url}/{abi}/yt-dlp` where abi is one of:
    - `arm64-v8a`
    - `armeabi-v7a`
    - `x86_64`
- Configure `EXPO_PUBLIC_YTDLP_BASE_URL` in `.env`.
- On each app open, Android checks for updates and automatically replaces the previously downloaded `yt-dlp` binary when `latest` is newer.
- Build and run with a dev client so native modules are included.

### 4️⃣ Configure Google OAuth (Supabase provider)

This app uses Google OAuth through Supabase and requests:

- `openid`
- `email`
- `profile`
- `https://www.googleapis.com/auth/youtube.readonly`

Required setup:

1. In Google Cloud Console, configure OAuth consent and add the YouTube readonly scope.
2. In Supabase Auth Providers, enable Google and add your Google client ID/secret.
3. Add redirect URIs that match app deep linking (the app scheme is `studio` from `app.json`).
4. Ensure the Supabase redirect and Google allowed redirect entries are aligned for the mobile callback flow.

After this, users can tap **Continue with Google**, sign in on Google's page, consent once, and the app receives tokens (never passwords) to call YouTube APIs on their behalf.

---

## 📦 Repository

- 🎧 App: https://github.com/Natnsis/Studio

---

## 🤝 Contributing

If you find it useful:

- ⭐ Star the repo
- 🛠 Open an issue
- 🔁 Submit a PR
- 💡 Suggest improvements

---

## 🧠 Why I Built This

Because devs deserve:

- Clean focus
- No tab chaos
- No background restrictions
- Just code + music

---

## 🐛 Built by

[@Natnsis](https://github.com/Natnsis)
