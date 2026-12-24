<h1>Awesome webOS <a href="https://awesome.re"><img src="https://awesome.re/badge.svg" alt="Awesome"></a></h1>

<a href="https://tolgakurtuluss.github.io/awesome-webos/"><img src="media/logo.svg" align="right" width="120" alt="Open the Awesome webOS app catalog"></a>

> Linux-based smart TV operating system developed by LG.

**[Browse the app catalog](https://tolgakurtuluss.github.io/awesome-webos/)** to search every app here by category, or add `https://tinyurl.com/awesomewebos` to Homebrew Channel to install them on your TV.

> ⚠️ **Before you install anything:** Most tools on this list are unofficial community projects. Read [SAFETY.md](SAFETY.md) first, because some of them require Developer Mode or root access and can affect your TV's security, stability, or support status.

## Contents

- [Getting started](#getting-started)
- [App catalog](#app-catalog)
- [Apps](#apps)
    - [Media and streaming](#media-and-streaming)
    - [Games and game streaming](#games-and-game-streaming)
    - [Ambilight and lighting](#ambilight-and-lighting)
    - [Screensavers](#screensavers)
    - [TV utilities](#tv-utilities)
    - [Privacy and debloating](#privacy-and-debloating)
    - [Launchers and home screens](#launchers-and-home-screens)
    - [Browsers](#browsers)
    - [Rooting and recovery](#rooting-and-recovery)
    - [Remote control](#remote-control)
- [Community](#community)

## Getting started

### About webOS

webOS is a Linux-based operating system that runs apps built with web technologies. LG acquired it from HP in 2013 and uses it as the platform for its smart TVs. See [webOS on Wikipedia](https://en.wikipedia.org/wiki/WebOS) for the background.

All LG TVs released from 2015 onward, plus some 2014 models, run webOS. A few third-party brands also use it. Features, supported apps, and available tools depend on your TV's model year and webOS version, so check your exact model before trying anything on this list.

### Official resources

- [webOS TV Developer](https://webostv.developer.lge.com/) - LG's official developer portal with documentation, SDK tools, and guides for building webOS TV apps.
- [Developer Mode app guide](https://webostv.developer.lge.com/develop/getting-started/developer-mode-app) - Official instructions for installing and using the Developer Mode app to install, debug, and test apps on your TV.
- [LG Content Store](https://us.lgappstv.com/) - The official app store on your TV, where you can find the Developer Mode app by searching for "Developer Mode".

To use the official Developer Mode, you need a free LG Developer account and the Developer Mode app installed on your TV. The older webOS IDE is no longer supported, so LG now recommends the webOS TV CLI and the webOS TV extension for VS Code.

## App catalog

Many apps in this list are also available as a ready-to-use **Homebrew Channel repository**, rebuilt every week from each project's latest GitHub release. You can also browse it on the catalog website linked at the top of this page, with categories, filters and the official webosbrew apps as an option.

To install from your TV, add this address as a custom repository in Homebrew Channel on a rooted TV, or as an additional catalog in Glasshouse (0.101.0 or later):

```
https://tinyurl.com/awesomewebos
```

The short address points to `https://tolgakurtuluss.github.io/awesome-webos/apps.json`, which you can also use directly. Apps that are already in the official webosbrew repository are not duplicated.

Want your app in the catalog? See [CATALOG.md](CATALOG.md) for the requirements and steps. Like everything on this list, the catalog is unofficial and not audited, so read the safety notes at the top of this page first.

## Apps

### Media and streaming
- [Kodi](https://github.com/xbmc/xbmc) - Open-source media player and entertainment hub. The catalog lists webOS 4.0 or later as a requirement. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/xbmc/xbmc?style=flat-square)

- [YouTube AdFree](https://github.com/webosbrew/youtube-webos) - YouTube TV app with ad blocking and SponsorBlock integration. Uninstall the official YouTube app before installing it. ![Stars](https://img.shields.io/github/stars/webosbrew/youtube-webos?style=flat-square)
- [Plyn](https://github.com/plyn-tv/plyn) - Unofficial native Plex client, not affiliated with Plex. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/plyn-tv/plyn?style=flat-square)
- [Nuvio TV (Smart)](https://github.com/NuvioMedia/NuvioTVSmart) - Official Chromium web-based Nuvio client app. Nuvio TV supports LG webOS TVs from 2020 onward (webOS 5+). ![Stars](https://img.shields.io/github/stars/NuvioMedia/NuvioTVSmart?style=flat-square)
- [Jellyfin](https://github.com/jellyfin/jellyfin-webos) - Client for Jellyfin Server on webOS. ![Stars](https://img.shields.io/github/stars/jellyfin/jellyfin-webos?style=flat-square)
- [Nuvio Native Legacy](https://github.com/iqui27/nuvio-native-legacy) - An unofficial native Nuvio client app for LG webOS 3+ TVs. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/iqui27/nuvio-native-legacy?style=flat-square)
- [SmartTwitchWebOSTV](https://github.com/fgl27/SmartTwitchTV) - Twitch client with a TV-focused experience. ![Stars](https://img.shields.io/github/stars/fgl27/SmartTwitchTV?style=flat-square)
- [youtube-webos](https://github.com/NicholasBly/youtube-webos) - Unofficial YouTube app for webOS without ads. ![Stars](https://img.shields.io/github/stars/NicholasBly/youtube-webos?style=flat-square)
- [Litefin](https://github.com/MoazSalem/litefin) - High-performance Jellyfin client for LG webOS and Samsung Tizen TVs. Designed to run well even on older hardware. ![Stars](https://img.shields.io/github/stars/MoazSalem/litefin?style=flat-square)
- [Moonfin](https://github.com/Moonfin-Client/Smart-TV) - Enhanced Jellyfin client for LG webOS and Samsung Tizen TVs. Built with the Enact/Sandstone framework. ![Stars](https://img.shields.io/github/stars/Moonfin-Client/Smart-TV?style=flat-square)
- [Stremio Origin](https://github.com/stremio-origin/webos) - A native TV app for Stremio addons, written in C, for LG webOS 4+ TVs. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/stremio-origin/webos?style=flat-square)
- [YouTube webOS Cobalt AdFree](https://github.com/RF1705/youtube-webos-cobalt-adfree) - Unofficial Cobalt-based YouTube client for webOS TVs with ad blocking and SponsorBlock support. Installs through the Homebrew Channel and replaces the official YouTube app. ![Stars](https://img.shields.io/github/stars/RF1705/youtube-webos-cobalt-adfree?style=flat-square)
- [BiliTV webOS](https://github.com/asdf17128/bili-webos) - Open-source Bilibili client for LG webOS TVs. ![Stars](https://img.shields.io/github/stars/asdf17128/bili-webos?style=flat-square)
- [aurora-tv](https://github.com/GuiDev1994/aurora-tv) - Unofficial fork of Moonlight TV for LG webOS (C1–C5 and compatible sets), focused on high-quality streaming on OLED TVs with a remote- and gamepad-friendly UI. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/GuiDev1994/aurora-tv?style=flat-square)
- [ytnative](https://github.com/danzig666/ytnative) - Ad-free native YouTube client written in Rust, a port of SmartTube. Plays up to 4K60 with HDR10 (AV1), with SponsorBlock, sign-in and account features, and installs from its own Homebrew Channel repository. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/danzig666/ytnative?style=flat-square)
- [Origin (Better Stremio)](https://github.com/betterstremio/origin) - Native client for Stremio and Nuvio accounts and addons, written in C, for webOS 3+. Builds rows of personal recommendations from what you watch, with Shows, Movies and Anime tabs, custom collections, and previews that play inside the card. Installs through the Homebrew Channel (custom repository) or Developer Mode. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/betterstremio/origin?style=flat-square)
- [StremCompat](https://github.com/StremCompat/webos) - Unofficial Stremio compatibility client for older ARMv7 LG TVs running webOS 3.x and 4.x, with account and addon sync, source quality filters, and native playback. Installs through Developer Mode without root access. ![Stars](https://img.shields.io/github/stars/StremCompat/webos?style=flat-square)
- [Twitch AdFree](https://github.com/adamff-dev/twitch-adfree-webos) - Twitch client for webOS TVs. ![Stars](https://img.shields.io/github/stars/adamff-dev/twitch-adfree-webos?style=flat-square)
- [Breezyfin](https://github.com/botagas/Breezyfin) - Unofficial, performance-oriented Jellyfin client for LG webOS TVs. Offers a remote-friendly TV interface. ![Stars](https://img.shields.io/github/stars/botagas/Breezyfin?style=flat-square)
- [youtube-webos-fork](https://github.com/foxi69/youtube-webos) - Another fork of unofficial YouTube app for webOS without ads. ![Stars](https://img.shields.io/github/stars/foxi69/youtube-webos?style=flat-square)
- [Immich](https://github.com/aneeshtigga/immich-webos) - Client for the Immich photo server on webOS. ![Stars](https://img.shields.io/github/stars/aneeshtigga/immich-webos?style=flat-square)
- [Bolli YouTube](https://github.com/aktiwers/bolli-youtube) - Unofficial YouTube client for LG webOS TVs with its own player, ad blocking, SponsorBlock, DeArrow, Return YouTube Dislike, and casting from the YouTube and YouTube Music phone apps. ![Stars](https://img.shields.io/github/stars/aktiwers/bolli-youtube?style=flat-square)
- [TiviBro](https://github.com/ohmybahgosh/TiviBro) - TiviMate-style IPTV player with a channel guide and catch-up, for Xtream Codes or M3U playlists. Developed with AI assistance, according to its README. ![Stars](https://img.shields.io/github/stars/ohmybahgosh/TiviBro?style=flat-square)
- [native-jelly](https://github.com/sostk/native-jelly) - A native Jellyfin client adapted from PLX Native, with a modern TV-focused interface and Jellyfin support. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/sostk/native-jelly?style=flat-square)
- [Immich TV](https://github.com/Seeky91/immich-tv-webos) - Your self-hosted Immich photo and video library on your LG TV, built to be browsed from the couch with the remote. ![Stars](https://img.shields.io/github/stars/Seeky91/immich-tv-webos?style=flat-square)
- [WebOS TVHeadend Client](https://github.com/WillinuX-Code/webos-tvheadend) - Client for watching live TV from a TVHeadend server. ![Stars](https://img.shields.io/github/stars/WillinuX-Code/webos-tvheadend?style=flat-square)
- [leantube](https://github.com/hyperpuncher/leantube) - Lightweight native YouTube client for webOS, Android, and Linux. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/hyperpuncher/leantube?style=flat-square)
- [OcenFin](https://github.com/seluce/OcenFin) - Lightweight Jellyfin client built with Svelte for TV performance. Developed with heavy AI assistance, according to its FAQ. ![Stars](https://img.shields.io/github/stars/seluce/OcenFin?style=flat-square)
- [Couchtunes](https://github.com/CaptechOmar/Couchtunes) - A Navidrome Client for WebOS, Linux, and Windows with Apple Music Style for TV and console PCs. ![Stars](https://img.shields.io/github/stars/CaptechOmar/Couchtunes?style=flat-square)
- [CSWeb TV](https://github.com/sostk/cloudstream-webos-native) - A native LG webOS TV app that runs unmodified CloudStream .cs3 extensions on the TV. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/sostk/cloudstream-webos-native?style=flat-square)
- [Crunchyroll Stream](https://github.com/ediaz23/crunchyroll-webos-stream) - Unofficial Crunchyroll app for LG Smart TVs, allowing users to browse and stream anime directly on their TV. ![Stars](https://img.shields.io/github/stars/ediaz23/crunchyroll-webos-stream?style=flat-square)
- [Nuvio Native](https://github.com/Rofocale11/nuvio-native) - Fast, unofficial Nuvio client for LG webOS TVs — native 60 fps UI, 4K HEVC/Dolby Vision, no Chromium or WebView. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/Rofocale11/nuvio-native?style=flat-square)
- [Octane for Twitch](https://github.com/andreswhr/octane-twitch) - Native ad-free Twitch client for LG webOS TVs written in Rust with SDL2 and OpenGL ES (no browser or WebView), with live streams, live rewind, past broadcasts and clips, chat with third-party emotes, and channel points. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/andreswhr/octane-twitch?style=flat-square)
- [Sendspin Cinema](https://github.com/zonya/sendspin-cinema-webos) - Multimedia app available through the Homebrew Channel. ![Stars](https://img.shields.io/github/stars/zonya/sendspin-cinema-webos?style=flat-square)
- [HLS Stream Player](https://github.com/yavuzKomecoglu/hls-stream-player) - Open-source player for your own M3U/M3U8 playlists and Xtream Codes accounts that sorts content into Live TV, Movies and Series, with favorites, resume and a remote-friendly English/Turkish interface. ![Stars](https://img.shields.io/github/stars/yavuzKomecoglu/hls-stream-player?style=flat-square)
- [Qoder IPTV Player](https://github.com/HCLGitHub/qoder-iptv) - IPTV player for webOS. ![Stars](https://img.shields.io/github/stars/HCLGitHub/qoder-iptv?style=flat-square)
- [Subsonic Player](https://github.com/pando85/subsonic-player-webos) - Web-based music player for Subsonic-compatible servers. ![Stars](https://img.shields.io/github/stars/pando85/subsonic-player-webos?style=flat-square)
- [Decoder bench](https://github.com/beatcracker/decoder-bench) - Tool for testing the TV's video decoding capabilities. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/beatcracker/decoder-bench?style=flat-square)
- [streamkatze](https://github.com/informatic/streamkatze) - Streaming app available through the Homebrew Channel. ![Stars](https://img.shields.io/github/stars/informatic/streamkatze?style=flat-square)
- [Teledrome](https://github.com/TheoGal/teledrome) - Navidrome music client made for the TV's D-pad and Magic Remote, with synced lyrics, internet radio, saved filtered collections and support for several servers. Needs Navidrome 0.65.0 or newer and installs in Developer Mode without root. ![Stars](https://img.shields.io/github/stars/TheoGal/teledrome?style=flat-square)
- [Bolli Twitch](https://github.com/aktiwers/bolli-twitch) - Unofficial Twitch client for LG webOS TVs modelled on Twitch's TV app, with ad-free live streams and past broadcasts up to 1080p60, chat with third-party emotes, and channel points. ![Stars](https://img.shields.io/github/stars/aktiwers/bolli-twitch?style=flat-square)
- [StashWebOS](https://github.com/pustal/StashWebOS) - An unofficial Stash client for LG webOS TVs, made for the remote and careful with the TV's small storage. ![Stars](https://img.shields.io/github/stars/pustal/StashWebOS?style=flat-square)
- [PeerTube](https://github.com/pustal/Peertube-for-WebOS) - An unofficial PeerTube client for LG webOS TVs, made for the remote and careful with the TV's small storage. ![Stars](https://img.shields.io/github/stars/pustal/Peertube-for-WebOS?style=flat-square)
- [DecoTV](https://github.com/CheerChen/decotv-webos) - Media app available through the Homebrew Channel. ![Stars](https://img.shields.io/github/stars/CheerChen/decotv-webos?style=flat-square)
- [Nexora Radio](https://github.com/nexoraDV/nexora-radio) - Internet radio from the worldwide Radio Browser directory, with song titles, album covers, eight interface styles and a screen-off mode. Works in Developer Mode without root; public beta. ![Stars](https://img.shields.io/github/stars/nexoraDV/nexora-radio?style=flat-square)
- [Gallery3D](https://github.com/mariotaku/Gallery3D) - The classic Android Froyo 3D photo gallery, for photos on a USB drive. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/mariotaku/Gallery3D?style=flat-square)

### Games and game streaming
- [Moonlight TV](https://github.com/mariotaku/moonlight-tv) - Lightweight NVIDIA GameStream client for streaming PC games to your TV. Supports up to four controllers. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/mariotaku/moonlight-tv?style=flat-square)
- [IHSplay](https://github.com/mariotaku/ihsplay) - SDL2-based Steam Link client for webOS TV. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/mariotaku/ihsplay?style=flat-square)
- [RetroArch](https://github.com/webosbrew/RetroArch) - Free, open-source frontend for emulators, game engines, and media players built on the libretro API. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/webosbrew/RetroArch?style=flat-square)

- [Punktfunk](https://github.com/punktfunk/client-webos/) - Low-latency desktop/game streaming client. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/punktfunk/client-webos?style=flat-square)
- [3D Pinball – Space Cadet](https://github.com/webosbrew/SpaceCadetPinball) - Port of the classic Windows pinball game. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/webosbrew/SpaceCadetPinball?style=flat-square)
- [Hotaru](https://github.com/renjfk/hotaru-webos) - Native PlayStation Remote Play client for LG webOS TVs, built on chiaki-ng's libchiaki. Installs in Developer Mode or through the Homebrew Channel on a rooted TV. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/renjfk/hotaru-webos?style=flat-square)
- [Fruit Ninja](https://github.com/mariotaku/FruitNinja) - Unofficial webOS version of the arcade game. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/mariotaku/FruitNinja?style=flat-square)
- [CouchNite](https://github.com/gfooky/couchnite-webOS) - Browses and launches a Windows PC's Playnite library from the TV with the remote or a gamepad, then switches the TV to the PC's HDMI input or opens Moonlight. Requires the CouchNite extension in Playnite on the PC. ![Stars](https://img.shields.io/github/stars/gfooky/couchnite-webOS?style=flat-square)
- [Chocolate Doom Demo](https://github.com/webosbrew/chocolate-doom) - Demo build of the classic Doom source port. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/webosbrew/chocolate-doom?style=flat-square)
- [gfn-webos](https://github.com/duffpl/gfn-webos) - Unofficial native GeForce NOW client for LG webOS TVs, built on OpenNOW. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/duffpl/gfn-webos?style=flat-square)
- [SonicWebMania](https://github.com/pustal/SonicWebMania) - Sonic Mania + Sonic 1, 2, CD and Sonic Nexus for LG webOS TVs. Requires the user to own the game to provide the assets. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/pustal/SonicWebMania?style=flat-square)
- [Web Mario 64](https://github.com/pustal/Web-Mario-64) - Super Mario 64 for LG webOS TVs, built from Ghostship, HarbourMasters' PC port of the Super Mario 64 decompilation. Requires the user to own the game to provide the assets. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/pustal/Web-Mario-64?style=flat-square)
- [OpenXCloud](https://github.com/batjeciftci/openxcloud) - Native C++17 Xbox Cloud Gaming and Remote Play client for LG webOS 4.x through 11.x without Chromium or a browser runtime. Includes Bluetooth controller pairing on legacy webOS 4; installs through Homebrew Channel (Developer Mode, or a rooted legacy TV) and the IPK itself does not require root. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/batjeciftci/openxcloud?style=flat-square)
- [OpenTTD](https://github.com/7coil/webos-openttd) - Open-source simulation game based on Transport Tycoon Deluxe. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/7coil/webos-openttd?style=flat-square)
- [Animal Crossing](https://github.com/pustal/Animal-Crossing-WebOS) - GameCube game port for LG webOS TVs. Requires the user to own the game to provide the assets. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/pustal/Animal-Crossing-WebOS?style=flat-square)
- [Sonic 3 - Angel Island Revisited](https://github.com/pustal/Sonic-3-A.I.R.-Knuckles-Web) - Port for LG webOS TVs. Requires the user to own Sonic 3 and Knuckles to provide the ROM file. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/pustal/Sonic-3-A.I.R.-Knuckles-Web?style=flat-square)
- [sm64coopdx for webOS](https://github.com/tolgakurtuluss/sm64coopdx-webos) - Port of sm64coopdx, the online co-op Super Mario 64 PC port, with mods and a phone page for uploading the ROM. No game data is included, so you need your own US ROM. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/tolgakurtuluss/sm64coopdx-webos?style=flat-square)
- [Webmon](https://github.com/pustal/Webmon) - A Pokémon Gen 1 recompilation runner for webOS. Root access and external USB drive highly recommended. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/pustal/Webmon?style=flat-square)
- [TurboRiviera](https://github.com/famcellini/TurboRiviera) - An original 90s-style arcade road racer for LG webOS TVs. ![Stars](https://img.shields.io/github/stars/famcellini/TurboRiviera?style=flat-square)
- [OpenArena for webOS](https://github.com/tolgakurtuluss/openarena-webos) - Port of OpenArena, the free Quake III-style arena shooter, built on ioquake3 for the TV's ARM chip. Plays on public OpenArena servers, against bots or on a LAN. The package is about 400 MB. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/tolgakurtuluss/openarena-webos?style=flat-square)
- [HUDtv](https://github.com/tolgakurtuluss/hudtv) - Game HUD over a console on HDMI: crosshair, speedrun timer and live Twitch or YouTube chat, with a phone remote. Plays the HDMI input inside the app, so no root is needed. ![Stars](https://img.shields.io/github/stars/tolgakurtuluss/hudtv?style=flat-square)
- [PocketVibe](https://github.com/tolgakurtuluss/pocketvibe-webos) - Play three.js games on your webOS. A launcher, game store and starter kit for ROCKNIX and Android handhelds. ![Stars](https://img.shields.io/github/stars/tolgakurtuluss/pocketvibe-webos?style=flat-square)
- [2048](https://github.com/Kzuismee/2048-Port-for-WebOS) - The classic 2048 puzzle game, played with the remote. ![Stars](https://img.shields.io/github/stars/Kzuismee/2048-Port-for-WebOS?style=flat-square)

### Ambilight and lighting

- [PicCap](https://github.com/TBSniller/piccap) - Ambilight sender app that works with compatible Hyperion setups. ![Stars](https://img.shields.io/github/stars/TBSniller/piccap?style=flat-square)
- [HyperHDR](https://github.com/webosbrew/hyperhdr-webos-loader) - Ambient lighting service (fork of Hyperion.NG), including a frontend to start/stop/autostart the daemon. ![Stars](https://img.shields.io/github/stars/webosbrew/hyperhdr-webos-loader?style=flat-square)
- [lg-hue-sync](https://github.com/adeze/lg-hue-sync) - Native LG webOS ambient sync for Philips Hue Entertainment and Nanoleaf 4D. ![Stars](https://img.shields.io/github/stars/adeze/lg-hue-sync?style=flat-square)
- [lg-hue-sync-fork](https://github.com/poiedk/lg-hue-sync) - Fork of lg-hue-sync, adds support for WLED, meaning you can do Ambilight with just a $5 ESP32 controller plus a LED strip instead of spendy Hue or Nanoleaf gear. ![Stars](https://img.shields.io/github/stars/poiedk/lg-hue-sync?style=flat-square)
- [Piccap On/Off Remote](https://github.com/Bahoue/OnOff-Remote) - Remaps the Movies or Rakuten button to Pause/play PicCap. ![Stars](https://img.shields.io/github/stars/Bahoue/OnOff-Remote?style=flat-square)
- [HyperDRM](https://gitea.adnau.de/matze19999/HyperDRM) - Ambient Light for webOS, Hyperion/HyperHDR and native ARM service that reads LG color histograms and sends spatial LED colors to a configurable Hyperion or HyperHDR receiver.

### Screensavers

- [Aerial Screensaver](https://github.com/aabytt/custom-screensaver-aerial) - Aerial-style custom screensaver for webOS. ![Stars](https://img.shields.io/github/stars/aabytt/custom-screensaver-aerial?style=flat-square)
- [Custom Screensaver](https://github.com/webosbrew/custom-screensaver) - Lets you use your own screensaver on rooted TVs. ![Stars](https://img.shields.io/github/stars/webosbrew/custom-screensaver?style=flat-square)
- [Idlegif](https://github.com/Oted/idlegif) - Idle-time screensaver app to replace the LG webOS screensaver with looping GIFs. ![Stars](https://img.shields.io/github/stars/Oted/idlegif?style=flat-square)
- [Aerial webOS screensaver](https://github.com/rchalaaa/custom-screensaver) - Another aerial-style custom screensaver. ![Stars](https://img.shields.io/github/stars/rchalaaa/custom-screensaver?style=flat-square)

### TV utilities
- [Herald](https://github.com/iwinties/herald) - Displays Home Assistant notifications and live camera views over other apps on webOS TV 22 and later (preview). Installs in Developer Mode. Root is optional and adds startup at boot. ![Stars](https://img.shields.io/github/stars/iwinties/herald?style=flat-square)
- [LGTV Companion](https://github.com/JPersson77/LGTVCompanion) - Windows utility that automatically turns LG webOS TVs on and off with the PC, with command-line control and automation support. ![Stars](https://img.shields.io/github/stars/JPersson77/LGTVCompanion?style=flat-square)

- [WebOS-ATL](https://github.com/sarahahzub/WebOS-ATL) - Run Android apps on LG webOS TVs without root. Each APK becomes its own webOS app, with hardware video, D-pad focus and the TV's own web engine. ![Stars](https://img.shields.io/github/stars/sarahahzub/WebOS-ATL?style=flat-square)
- [dts_restore_plus](https://github.com/josippapez/dts_restore_plus) - Restore DTS audio playback (and add Matroska Dolby Vision support) on rooted LG webOS TVs, where LG deliberately removed DTS decoding in firmware. ![Stars](https://img.shields.io/github/stars/josippapez/dts_restore_plus?style=flat-square)
- [LG-USB-2-ETH0](https://github.com/ohmybahgosh/LG-USB-2-ETH0) - Make a USB Ethernet adapter the TV's eth0 on rooted LG webOS TVs, safely and at every boot. ![Stars](https://img.shields.io/github/stars/ohmybahgosh/LG-USB-2-ETH0?style=flat-square)
- [AmazOff Patcher](https://github.com/azoffshowy/AmazOff) - Patching utility available through the Homebrew Channel. ![Stars](https://img.shields.io/github/stars/azoffshowy/AmazOff?style=flat-square)
- [Auto Dev Token Refresh](https://github.com/LucifersCircle/WebOS-Token-Refresh-App/) - Refreshes the Developer Mode token on the TV. ![Stars](https://img.shields.io/github/stars/LucifersCircle/WebOS-Token-Refresh-App?style=flat-square)
- [VNCServer](https://github.com/Informatic/webos-vncserver) - VNC server for viewing and controlling the TV remotely. ![Stars](https://img.shields.io/github/stars/Informatic/webos-vncserver?style=flat-square)
- [USB DAC Audio](https://github.com/Quadry92/webos-usb-dac-audio) - Shell script that sends the TV's internal audio as uncompressed PCM to a USB DAC or other USB audio device, starting and stopping by itself when it is plugged in or out. Requires root and the Homebrew Channel. ![Stars](https://img.shields.io/github/stars/Quadry92/webos-usb-dac-audio?style=flat-square)
- [lg-oled-screenshrink](https://github.com/joonkeat/lg-oled-screenshrink) - A workaround to mitigate LG OLED screen delamination by shrinking the active display area. ![Stars](https://img.shields.io/github/stars/joonkeat/lg-oled-screenshrink?style=flat-square)
- [lg-devmode-forever](https://github.com/lennylxx/lg-devmode-forever) - LG Dev Mode Forever is a standalone webOS IPK that automatically resets the power-off counter with a controlled reboot and renews the official session — no root required. ![Stars](https://img.shields.io/github/stars/lennylxx/lg-devmode-forever?style=flat-square)
- [VPN Client](https://github.com/sekrell/lgtv-vpn) - OpenVPN client with a control interface for webOS. ![Stars](https://img.shields.io/github/stars/sekrell/lgtv-vpn?style=flat-square)
- [CCCBib](https://github.com/volkovmqx/cccbib) - Homebrew Channel app maintained under the webosbrew organization. ![Stars](https://img.shields.io/github/stars/volkovmqx/cccbib?style=flat-square)
- [WireGuard VPN](https://github.com/RodriguezCF/webos-wireguard) - Client for connecting the TV to a WireGuard VPN. ![Stars](https://img.shields.io/github/stars/RodriguezCF/webos-wireguard?style=flat-square)
- [WebOS Entware Installer](https://github.com/ohmybahgosh/WEBOS-ENTWARE-INSTALLER) - Installs Entware on rooted TVs with the Homebrew Channel, with a TV app for packages and add-ons. ![Stars](https://img.shields.io/github/stars/ohmybahgosh/WEBOS-ENTWARE-INSTALLER?style=flat-square)
- [Sound Mode Fix](https://github.com/depau/webos-sound-mode-fix) - Fixes sound mode behavior on webOS TVs. ![Stars](https://img.shields.io/github/stars/depau/webos-sound-mode-fix?style=flat-square)
- [NightLight](https://github.com/evilbananas/nightlight-webos) - Turns Eye Comfort Mode (LG's blue light filter) on in the evening and off in the morning, following sunset and sunrise (with an optional offset) or fixed times. ![Stars](https://img.shields.io/github/stars/evilbananas/nightlight-webos?style=flat-square)
- [Open Service Menu](https://github.com/Kzuismee/Open-Service-Menu) - Opens the TV's hidden service menu. ![Stars](https://img.shields.io/github/stars/Kzuismee/Open-Service-Menu?style=flat-square)
- [USB Audio](https://github.com/ohmybahgosh/WEBOS-USB-AUDIO) - Turns on LG's built-in USB sound output on rooted LG webOS TVs, for USB headsets, speakers and DACs. ![Stars](https://img.shields.io/github/stars/ohmybahgosh/WEBOS-USB-AUDIO?style=flat-square)
- [BrewDash](https://github.com/sodasoba1/BrewDash) - Native dashboard for rooted LG webOS TVs, bringing SABnzbd, Radarr, Sonarr, Seerr and Pi-hole monitoring and controls together in a remote-friendly interface, with optional online media discovery. Requires root and the Homebrew Channel. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/sodasoba1/BrewDash?style=flat-square)
- [Bluetooth Disabler](https://github.com/krzywro/webos-bluetooth-disabler) - Utility for disabling Bluetooth on the TV. ![Stars](https://img.shields.io/github/stars/krzywro/webos-bluetooth-disabler?style=flat-square)
- [TranslateOS](https://github.com/emrah-aydin/TranslateOS) - Instant Turkish subtitles for PS5 games on LG TVs: real-time AI-powered translation for GTA 5 and GTA 6. No computer required—just the TV. ![Stars](https://img.shields.io/github/stars/emrah-aydin/TranslateOS?style=flat-square)
- [WebSpace](https://github.com/pustal/WebSpace) - A small app for LG webOS TVs that lists the installed apps and the storage each one uses, so you can see what is filling the TV. Requires root access. ![Stars](https://img.shields.io/github/stars/pustal/WebSpace?style=flat-square)
- [Homecraft](https://github.com/mbenitez343/homecraft) - Homebrew app catalog for rooted TVs that runs on top of the Homebrew Channel, with categories, pinned apps, update-all and optional automatic updates, and adding repositories by QR code. The source code is not public. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/mbenitez343/homecraft?style=flat-square)
- [RustCouch](https://github.com/danzig666/webos-rustdesk-client) - RustDesk-compatible remote desktop client for controlling a Windows, Linux or macOS computer from the TV with the Magic Remote, on-screen keyboard or a USB/Bluetooth keyboard. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/danzig666/webos-rustdesk-client?style=flat-square)
- [oscar-cam](https://github.com/larrysweb/oscar-cam) - A free, LAN-only camera grid for rooted LG webOS TVs. No account, no cloud, no telemetry, and camera credentials stay on the TV. ![Stars](https://img.shields.io/github/stars/larrysweb/oscar-cam?style=flat-square)
- [ARC Restore](https://github.com/braunglasrakete/lg-webos-arcrestore) - Automatically restores the previous audio output after disconnecting a Bluetooth speaker. Requires root and the Homebrew Channel. ![Stars](https://img.shields.io/github/stars/braunglasrakete/lg-webos-arcrestore?style=flat-square)
- [tos-subs](https://github.com/tolgakurtuluss/tos-subs) - Real-time subtitle translation on your LG webOS TV into any of 24 languages. No PC, camera or capture card needed — everything runs on the TV over HDMI (PS4/PS5, Xbox, Switch, PC). ![Stars](https://img.shields.io/github/stars/tolgakurtuluss/tos-subs?style=flat-square)
- [Speedtest CLI](https://github.com/danzig666/webos-speedtest) - Runs the official Ookla Speedtest CLI on the TV and shows its live terminal output, followed by a results screen with download, upload, latency and throughput charts. Requires root and the Homebrew Channel. ![Stars](https://img.shields.io/github/stars/danzig666/webos-speedtest?style=flat-square)
- [NetBird for webOS](https://github.com/Valnjes/LG-WebOS-NetBird) - Unofficial package that runs the official NetBird VPN client on rooted TVs, started over SSH. Experimental, with no autostart. ![Stars](https://img.shields.io/github/stars/Valnjes/LG-WebOS-NetBird?style=flat-square)
- [G5 System Monitor](https://github.com/Schrotty74/LG-G5-Apps/tree/main/apps/system-monitor) - Read-only system dashboard for rooted LG G5 TVs with webOS 25, showing CPU, RAM, storage, network and process data. ![Stars](https://img.shields.io/github/stars/Schrotty74/LG-G5-Apps?style=flat-square)
- [SynergyWebOS](https://github.com/ryanspice/SynergyWebOS) - Native Synergy keyboard and mouse client for rooted LG webOS TVs, with separately provisioned input services. Its 0.4.1 candidate adds an optional Windows XInput bridge; physical controller validation is pending. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/ryanspice/SynergyWebOS?style=flat-square)
- [solar-dash-tv](https://github.com/lockyt/solar-dash-tv) - FoxESS solar + battery dashboard and controls for LG webOS TVs, with Amber Electric prices and price notifications over any app. ![Stars](https://img.shields.io/github/stars/lockyt/solar-dash-tv?style=flat-square)
- [Leaf TV Reader](https://github.com/braunglasrakete/Leaf-LG-webos-epub-reader) - Offline EPUB reader for LG webOS TVs with remote-friendly navigation, customizable reading settings and an open-book layout. Requires root for storage access. Tested on LG C3 with webOS 24; USB storage is untested. ![Stars](https://img.shields.io/github/stars/braunglasrakete/Leaf-LG-webos-epub-reader?style=flat-square)
- [YEREL-webos](https://github.com/tolgakurtuluss/yerel-webos) - Run a small language model on your LG webOS TV and chat with it from the TV, from your phone, or from other apps on your network. Everything runs locally on TV, no cloud. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/tolgakurtuluss/yerel-webos?style=flat-square)


### Privacy and debloating

> ⚠️ **Note:** Blocking updates, telemetry, or network traffic can break apps and TV features. See the safety notes at the top of this page before applying these tools.

- [LG TV Blocklist](https://github.com/furkan-bayrak/lg-tv-blocklist) - DNS blocklists for filtering LG TV telemetry, ads, and phone-home traffic, with several filtering tiers. ![Stars](https://img.shields.io/github/stars/furkan-bayrak/lg-tv-blocklist?style=flat-square)
- [Life's Good Without Spying](https://github.com/lewisdoesstuff/lifesgoodwithoutspying) - A webOS homebrew app that switches off the surveillance stack on rooted LG TVs: ad delivery, Automatic Content Recognition, and always-on voice capture. ![Stars](https://img.shields.io/github/stars/lewisdoesstuff/lifesgoodwithoutspying?style=flat-square)
- [LG App Update Blocker](https://github.com/dr0dr1dr2dr3/lgappupdateblocker) - Prevents LG from automatically updating installed apps. ![Stars](https://img.shields.io/github/stars/dr0dr1dr2dr3/lgappupdateblocker?style=flat-square)

### Launchers and home screens
- [Free My TV](https://github.com/simbasjungles/free-my-tv) - A fast, ad-free home screen for Google TV, LG webOS and Samsung Tizen. One button to undo. ![Stars](https://img.shields.io/github/stars/simbasjungles/free-my-tv?style=flat-square)

- [Glasshouse](https://github.com/rorygallagher2024/glasshouse) - Rooted-TV dashboard with a home screen, app management, debloating, ad blocking, and custom screensavers. ![Stars](https://img.shields.io/github/stars/rorygallagher2024/glasshouse?style=flat-square)
- [CleanYourTV](https://github.com/lasharor/cleanyourtv-WebOS) - A home screen that replaces LG's Home on rooted LG webOS TVs; requires root and the Homebrew Channel. ![Stars](https://img.shields.io/github/stars/lasharor/cleanyourtv-WebOS?style=flat-square)
- [Clean Your TV (Razdva122)](https://github.com/Razdva122/clean-your-tv-lg-webos) - A customizable home screen with an app grid and dock. Install from a computer or Android device using LG Developer Mode without root, or use an existing root connection. ![Stars](https://img.shields.io/github/stars/Razdva122/clean-your-tv-lg-webos?style=flat-square)
- [Luma](https://github.com/ecklf/lg-luma) - A native tvOS-inspired launcher for rooted LG webOS TVs with customization features and device pairing. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/ecklf/lg-luma?style=flat-square)
- [Hearth](https://github.com/rudra-avatar/Hearth) - Customizable home screen with a clock, weather, wallpapers, and app rows. ![Stars](https://img.shields.io/github/stars/rudra-avatar/Hearth?style=flat-square)
- [Lumen webOS fork](https://github.com/ammar027/lumen-webos) - Lumen: a tvOS-style, GPU-light home screen for rooted LG webOS TVs. ![Stars](https://img.shields.io/github/stars/ammar027/lumen-webos?style=flat-square)
- [webos-homebar](https://github.com/rawinek/webos-homebar) - Homebar: the home screen as a bar over the picture, not a full-screen menu, for rooted LG webOS TVs. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/rawinek/webos-homebar?style=flat-square)
- [Native Tv](https://github.com/ihtisham1211/native-tv) - Dashboard, privacy controls and Home Assistant MQTT bridge for rooted TVs, with a native on-TV app and an experimental replacement home screen. A C++ server with no Node on the TV, grown out of Glasshouse. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/ihtisham1211/native-tv?style=flat-square)
- [webOS Custom Home](https://github.com/zzeppieri/webos-custom-home) - Ad-free custom home screen for rooted TVs with app and input discovery and widgets. ![Stars](https://img.shields.io/github/stars/zzeppieri/webos-custom-home?style=flat-square)
- [Simple LG Launcher](https://github.com/fardroid/Simple-LG-launcher) - Quiet home screen with a clock, weather forecast, Google Calendar (iCal) agenda and a single app row over your own wallpaper, in 13 languages; a fork of Hearth. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/fardroid/Simple-LG-launcher?style=flat-square)
- [tvlauncher](https://github.com/Mokto/tvlauncher) - Native Rust and SDL2 home screen and media player for rooted LG TVs, with Jellyfin, Plex and live TV, drawn without a browser or WebView. Requires root and the Homebrew Channel. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/Mokto/tvlauncher?style=flat-square)
- [Home+](https://github.com/pbalazaar/home-plus) - A lightweight, performant tvOS-inspired home screen for rooted LG webOS TVs, native. It has a Top Shelf with Continue Watching for Jellyfin, Stremio, and Plex. It has a Control Center with all needed everyday settings within reach, displaying over other apps. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/pbalazaar/home-plus?style=flat-square)
- [OpenLauncher](https://github.com/Shantil-K/OpenLauncher) - Home screen with video and photo wallpapers, folders, custom icons, and widgets. Root lets it replace the stock Home; without root, open it with Quick Access or a companion script on another device. ![Stars](https://img.shields.io/github/stars/Shantil-K/OpenLauncher?style=flat-square)
- [ATLauncher](https://github.com/ratelimits/atlauncher) - Apple TV-inspired native (QML) home screen with a Liquid Glass Dock, App Store app icons, Top Shelf splashes and TMDB popular shows, for rooted TVs with the Homebrew Channel. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/ratelimits/atlauncher?style=flat-square)
- [Lumen Mod](https://github.com/braunglasrakete/lumen-webos) - Lumen fork with smooth GPU-accelerated row transitions, weather location search, and additional translations. Requires root. ![Stars](https://img.shields.io/github/stars/braunglasrakete/lumen-webos?style=flat-square)
- [WiiOS](https://github.com/KaykCaputo/WiiOS-webOS) - Wii-inspired home screen launcher for LG webOS TVs. ![Stars](https://img.shields.io/github/stars/KaykCaputo/WiiOS-webOS?style=flat-square)
- [webOS Console Home](https://github.com/testtrader1993/webos-console-home) - Console-style home screen with large tiles for HDMI inputs, settings and screen off, installed through Developer Mode without root. ![Stars](https://img.shields.io/github/stars/testtrader1993/webos-console-home?style=flat-square)
- [rivera-interface-beta](https://github.com/mexicanninja250/rivera-interface-beta) - An Apple TV-inspired Home launcher for rooted LG webOS 10 TVs, built on Glasshouse. Scenic backgrounds, app previews, weather, and a smoother entrance. ![Stars](https://img.shields.io/github/stars/mexicanninja250/rivera-interface-beta?style=flat-square)
- [WebOS NXE](https://github.com/lewisdoesstuff/webos-nxe) - Home screen for rooted TVs on webOS 23 or later, modeled on the 2008 Xbox 360 dashboard, with HDMI input previews and a Steam friends list. Not affiliated with Microsoft. ![Stars](https://img.shields.io/github/stars/lewisdoesstuff/webos-nxe?style=flat-square)
- [Islamic TV OS](https://github.com/Islamicdevcoder/islamic-tv-os) - Local Islamic home launcher and prayer-time dashboard for LG webOS TVs with a 604-page Mushaf, universal Adhan, customizable TV/radio/scholar streams, and an Android remote app; works with root/Glasshouse or as a no-root standalone web mode. ![Stars](https://img.shields.io/github/stars/Islamicdevcoder/islamic-tv-os?style=flat-square)
- [openhome-webos](https://github.com/devic021/openhome-webos) - A replacement home screen for rooted LG webOS TVs that also puts 100+ of the TV's own settings - the ones LG buries, and a few it never draws at all - into one place you can reach with the remote. ![Stars](https://img.shields.io/github/stars/devic021/openhome-webos?style=flat-square)
- [Ember](https://github.com/anned20/ember) - Fullscreen home screen for rooted LG webOS TVs. Pick an app, switch inputs, and enjoy ambient background music — without the stock launcher clutter. ![Stars](https://img.shields.io/github/stars/anned20/ember?style=flat-square)

### Browsers

- [WebOS-Chromium Browser](https://github.com/sarahahzub/WebOS-Chromium) - Native Chromium Browser Port for LG webOS TVs, with GPU rendering and hardware video decoding. Tuned for TV memory and fast launch. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/sarahahzub/WebOS-Chromium?style=flat-square)
- [Wren Browser](https://github.com/sostk/webos-wpe-browser) - A native web browser for LG TVs: WPE WebKit 2.50 with a JavaScript JIT, GPU drawing, hardware video through LG's own media pipeline and Widevine DRM on the TV's built-in CDM. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/sostk/webos-wpe-browser?style=flat-square)
- [Robin Browser](https://github.com/mihai2mn/robin-webos) - Robin: a web browser for rooted LG webOS TVs, driven with the remote. Based on Wren by sostk. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/mihai2mn/robin-webos?style=flat-square)
- [Firefox for webOS TV](https://github.com/gprot42/webos-firefox) - Unofficial native build of Firefox ESR for LG webOS TVs, with GPU rendering and software video decoding through the TV's own FFmpeg. So far used on rooted TVs; Developer Mode has not been tried yet. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/gprot42/webos-firefox?style=flat-square)

### Rooting and recovery

> ⚠️ **Caution:** Rooting methods are firmware-specific and may be patched. Verify current compatibility and recovery instructions before proceeding, and read the safety notes at the top of this page first.

- [RootMyTV](https://github.com/RootMyTV/RootMyTV.github.io) - Rooting project for supported LG webOS TVs. Compatibility depends on model and firmware. ![Stars](https://img.shields.io/github/stars/RootMyTV/RootMyTV.github.io?style=flat-square)
- [DejaVuln Autoroot](https://github.com/throwaway96/dejavuln-autoroot) - Automates DejaVuln-based rooting and Homebrew Channel setup on supported TVs. ![Stars](https://img.shields.io/github/stars/throwaway96/dejavuln-autoroot?style=flat-square)
- [Faultmanager Autoroot](https://github.com/throwaway96/faultmanager-autoroot) - Rooting and Homebrew Channel setup tool for certain webOS 4.0 and newer TVs. ![Stars](https://img.shields.io/github/stars/throwaway96/faultmanager-autoroot?style=flat-square)
- [own-your-glass](https://github.com/JulioFerrero/own-your-glass) - Harden a rooted LG webOS TV — kill the microphones, stop the screen-capture leak, block the ad/telemetry endpoints, and debloat the services you never asked for. ![Stars](https://img.shields.io/github/stars/JulioFerrero/own-your-glass?style=flat-square)
- [DangBro](https://github.com/azoffshowy/dangbro) - SSAP tooling for working with the webOS TV protocol. ![Stars](https://img.shields.io/github/stars/azoffshowy/dangbro?style=flat-square)
- [webOS Terminal](https://github.com/gprot42/webos-terminal) - Native terminal for rooted TVs. ![Stars](https://img.shields.io/github/stars/gprot42/webos-terminal?style=flat-square)
- [Can I Root My TV?](https://cani.rootmy.tv/) - Checks whether your TV model and firmware can be rooted.

### Remote control

- [LG Input Hook](https://github.com/Simon34545/lginputhook) - Remaps remote-control buttons on supported LG webOS TVs. ![Stars](https://img.shields.io/github/stars/Simon34545/lginputhook?style=flat-square)
- [LG Remote](https://github.com/heroslender/lg-remote) - Android app for controlling LG TVs over webOS network APIs. ![Stars](https://img.shields.io/github/stars/heroslender/lg-remote?style=flat-square)
- [LGPower](https://github.com/Nicsilver/LGPower) - Android remote for LG webOS TVs, using the network API and the phone's IR blaster. ![Stars](https://img.shields.io/github/stars/Nicsilver/LGPower?style=flat-square)
- [Magic Mapper](https://github.com/afonsojramos/magic-mapper-webos) - TV-native interface for [Magic Mapper](https://github.com/andrewfraley/magic_mapper) that disables, remaps, or redirects LG Magic Remote buttons without editing JSON over SSH. Requires root and the Homebrew Channel. ![Stars](https://img.shields.io/github/stars/afonsojramos/magic-mapper-webos?style=flat-square)
- [Smart LG Remote](https://github.com/tr33k/smart-lg-remote) - Open-source Android remote for LG webOS TVs with a touchpad and voice commands, connecting directly over the local network with no account. No root required; tested on a 32LM565BPTA running webOS 4.1. ![Stars](https://img.shields.io/github/stars/tr33k/smart-lg-remote?style=flat-square)
- [Hearth](https://github.com/mutaaf/hearth) - Self-hosted web remote that finds LG webOS TVs (and Samsung, Roku, Google TV and Apple TV devices) on the home Wi-Fi and controls them from any phone browser over the network, with no accounts or cloud. ![Stars](https://img.shields.io/github/stars/mutaaf/hearth?style=flat-square)

## Community

- [r/webos](https://www.reddit.com/r/webos/) - Community for webOS discussions, recommendations, and troubleshooting.
- [webOS Homebrew Project: Dev Mode guide](https://www.webosbrew.org/devmode) - Community walkthrough for enabling Developer Mode.
- [webOS Homebrew Project: Rooting guide](https://www.webosbrew.org/rooting) - Community guide to rooting supported TVs.
- [webOS Homebrew Channel](https://github.com/webosbrew/webos-homebrew-channel) - Unofficial app catalog and package manager for LG webOS TVs.
- [webOS Device Manager](https://github.com/webosbrew/dev-manager-desktop) - Desktop app for managing webOS devices and Developer Mode.
- [Homebrew Channel Updater](https://github.com/webosbrew/homebrew-channel-safe-updater) - Keeps the Homebrew Channel up to date.
- [cobuild: LG TVs](https://cobuild.sh/devices/lg-tvs) - Catalog of 40 open-source apps and tools for LG webOS TVs, grouped by what they do, with supported model years.
- [How to Install and Set Up Ambilight on LG webOS](https://github.com/satgit62/How-to-Install-and-set-up-Ambilight-on-LG-webOS) - Setup guide for PicCap with Hyperion or HyperHDR.
- [Glasshouse network-filtering discussion](https://github.com/rorygallagher2024/glasshouse/discussions/932) - Discussion about network-level filtering on webOS TVs.
- [Guide about rooting your TV](https://tv.slada.sk/guides/rooting-guide) - Guide for rooting shared on "tv.slada.sk" website.
- [webOS Native App Kit](https://github.com/Native-Webos/webos-native-app-kit) - Guide for native (C++/SDL/OpenGL ES) applications development kit.

## Contributing

Please read [CONTRIBUTING.md](https://github.com/tolgakurtuluss/awesome-webos/blob/main/CONTRIBUTING.md) before proposing an addition. Safety and compatibility notes are in [SAFETY.md](https://github.com/tolgakurtuluss/awesome-webos/blob/main/SAFETY.md).

## Footnotes

- Compatibility, maintenance status, and root requirements can change. Check each project's documentation before installation.
- Star counts are a rough popularity signal, not a measure of quality or safety.
- Inclusion is not a security audit or an endorsement by project maintainers.
- This list is an independent community resource and is not affiliated with LG Electronics.
- This list started from a [discussion on r/webos](https://www.reddit.com/r/webos/s/LfDWRakWmp).
- Featured on [FMHY (Smart TV)](https://fmhy.net/video#smart-tv) and the [Russian webOS forum](https://webos-forums.ru/awesome-webos-t9478.html).
