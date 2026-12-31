# Satchel

A free music app for iPhone, Android and the web, all from the same code.

<img src="docs/welcome.png" alt="Satchel's welcome screen" width="260"> <img src="docs/search.png" alt="Satchel's search screen, with Arabic and Chinese singers" width="260">

- Search in any language across independent albums, live concerts and single songs
- Download free music and play it with no signal
- Find famous singers and play their videos through YouTube
- Name a song by listening to it
- Playlists, likes, history, and alerts for new music
- Accounts, with a private page that shows the owner how many people use the app

Built with Expo (React Native). The server part runs on Cloudflare Workers.

## Try it on your phone

1. Install **Node.js** (LTS) on your computer from nodejs.org.
2. Install the free **Expo Go** app on your phone from the App Store or Google Play.
3. Download this project, open a terminal in its folder, and run:

       npm install
       npx expo start

4. Put the phone on the same Wi-Fi as the computer. Scan the code shown in the terminal, with the Camera app on iPhone or inside Expo Go on Android.

If the phone can't connect, run `npx expo start --tunnel`.

Playing with the screen locked, and the lock screen controls, need the installed app below. Expo Go may stop the music when you leave it.

## Make the installable app

    npx eas-cli@latest login
    npx eas-cli@latest build --platform android --profile preview   # a file you can install directly
    npx eas-cli@latest build --platform ios --profile production    # needs a paid Apple Developer account

Before you publish, change `com.example.satchel` in `app.json` to an ID of your own, and check that the name Satchel is free to use.

## The website

To put it online for free with Cloudflare, run this in the project folder:

    npm run deploy:web

Before you do, change `SITE` in `src/config.js` to your own address: `https://satchel.<your account>.workers.dev`.

The first time, a browser page opens to sign in to Cloudflare. The command ends by showing your web address. Run it again after any change to update the site. The site's name is in `wrangler.jsonc`.

You can also build with `npm run build:web` and put the `website` folder on any static host, but then the website only streams free music. Saving songs, accounts, YouTube and song naming need `worker.js`, which only the command above sets up. All saved Archive songs pass through it, so keep an eye on your plan's limits.

- See it on your computer first: `npx expo start --web`
- Likes, playlists and saved songs stay in each browser or phone. They don't sync yet, even with an account.

## Switching on YouTube and song naming

Both need a key of your own. Keys are stored privately at Cloudflare, never in these files. Run `npm run deploy:web` once before adding them.

**YouTube (free).** Finds famous singers and plays their videos inside the app.
1. At console.cloud.google.com, create a project. In APIs & Services, open Library and enable **YouTube Data API v3**.
2. In Credentials, create an **API key**. Restrict it to YouTube Data API v3.
3. Run `npm run key:youtube` and paste the key.

A free key allows 100 searches a day for everybody together. The server remembers each answer for a week, so repeat searches don't count. Google can raise the limit if you apply.

YouTube's rules: videos must stay visible while they play, so there is no audio-only mode, no playing with the screen locked, and no downloads. YouTube may show ads.

**Naming a song (AudD, paid after a trial).** Get a token at dashboard.audd.io, then run `npm run key:audd` and paste it. `accounts.js` allows 15 tries a person and 100 in total a day, to protect your bill.

Before you share the site, put your contact address in `public/privacy.html`, in place of [YOUR CONTACT EMAIL].

The singer buttons on the Search page are in `src/singers.js`.

## Accounts and how many people use it

People can create an account or continue as a guest. **The first account created is the owner**, so create yours right after the first deploy. Then open Library, Account to see how many accounts there are, how many people used the app, the most played songs, and searches that found nothing.

- The code is in `accounts.js`. The data is in your own Cloudflare account and stays there when you deploy again.
- Stored: email, a scrambled password, sign-up date, and the days the app was used (deleted after 90 days). Song plays and empty searches are counted without saying who.
- Email addresses aren't checked, because the app has no email sender. For a forgotten password, the owner makes a one-day code on the Account page. If the owner forgets theirs, there is no built-in way back in.
- People can delete their own account. The app stores also expect a privacy policy page.
- The phone app uses the address in `src/config.js`. Change it if your website address changes.
- To make accounts required, remove `asGuest={...}` from `<AccountForm>` in `App.js`.

## Search

| Type | Finds |
| --- | --- |
| `moon river` | Songs, artists, albums, and your playlists |
| `track:` `artist:` `album:` | That field only |
| `year:2012` or `year:2010-2014` | Release year |
| `genre:jazz` | Style |
| `label:yarn audio` | Record label |
| `language:Hindi` | Music labeled with, or naming, that language |
| `tag:new` | Added in the last 14 days |
| 3 or more words in a row | Lyrics of songs you have played, liked, saved or put in a playlist |

Filters can be combined: `genre:jazz year:2010-2014 night`.

- **Any script:** searches work in any language and ignore accents. A song is found in the script its title uses, so कृष्ण and Krishna give different results.
- **Songs:** Audius is searched song by song. The Archive indexes releases, so the app opens the 24 best ones and looks through their track lists.
- **Language filter:** it depends on uploaders naming the language, and many don't. Searching for words in that language usually finds more.
- **Lyrics:** they come from LRCLIB (lrclib.net), which finds lyrics by song title and artist, not songs by lyrics. Many independent songs have no lyrics there.

## Where the music comes from

**Audius** (`src/audius.js`): single songs from artists around the world, under the Open Music License. Every song streams. The app offers a download only when the artist turned downloads on, because the license doesn't mention offline use. It runs without a key for testing. Before launch, get a free one at api.audius.co/plans and put it in `KEY`.

**Internet Archive** (`src/archive.js`), all downloadable, no key needed:
- Netlabel and Jamendo albums marked with a Creative Commons license.
- Live Music Archive concerts, whose artists allow free, non-commercial sharing. Concerts the artist marked stream-only are left out.

- Many Archive releases are for **non-commercial** use only. Ads, subscriptions or paid features would break those terms.
- The credits and links on album and artist pages are there because the licenses ask for them. Keep them.
- Uploaders declare their own rights, and some get it wrong. Have a way to remove a song if its owner complains.
- Nobody reviews uploads first. `src/shared.js` hides certain offensive words; extend that list as needed.

## Files

| File | What it does |
| --- | --- |
| `App.js` | Tabs, mini player, computer layout |
| `src/screens/` | One file per screen |
| `src/store.js` | Playback, downloads, history, following, saved data |
| `src/archive.js`, `src/audius.js` | The two free music sources |
| `src/query.js`, `src/languages.js` | Reading searches, any-script matching |
| `src/VideoPlayer.js`, `public/watch.html` | YouTube player |
| `src/hear.js`, `src/ListenSheet.js` | Naming a song |
| `src/account.js`, `src/config.js` | Accounts in the app, and the server's address |
| `worker.js`, `accounts.js`, `relay.js` | The server: accounts, counts, YouTube search, saving songs |
| `public/` | Website files, privacy page, offline support |

Files ending in `.web.js` are used on the website in place of the one with the same name.

## Rights

The music belongs to its artists and is not part of this project. No license is given for the code, so others may look at it but not reuse it. To let people reuse it, add a LICENSE file.
