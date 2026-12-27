// Use natural English with the register defined in docs/VOICE-AND-TONE.md, not literal Portuguese phrasing.
import type { Dict } from "./pt";

import { homeEn } from "./home-en";

export const en: Dict = {
  "seo.howto.name": "How to stream to several platforms at once with Corneta",
  "seo.howto.description":
    "Four steps to take a single stream from your streaming app to Twitch, YouTube, Kick and other destinations at the same time.",
  "seo.howto.tool.software":
    "OBS Studio, Streamlabs, XSplit or any other RTMP app",
  "seo.howto.tool.pc": "A computer running Windows, macOS or Linux",
  "seo.app.subcategory": "Live streaming software (multistream)",
  "seo.app.requirements": "OBS Studio or any streaming app that speaks RTMP",

  "chrome.html.lang": "en-US",
  "chrome.llms.contact.label": "contact:",
  "chrome.llms.heading.faq": "## Frequently asked questions",
  "chrome.llms.heading.features": "## What Corneta does",
  "chrome.llms.heading.notis": "## What Corneta is NOT",
  "chrome.llms.heading.pages": "## Pages",
  "chrome.llms.heading.platforms": "## Platforms",
  "chrome.llms.heading.steps": "## How to use it in three steps",
  "chrome.llms.heading.who": "## Who you're talking to",
  "chrome.llms.intro":
    "Local multistream, free and open source (MIT license), for Windows, macOS and Linux.\nMade in Brazil, in Portuguese, English and Spanish. It's not a cloud service, there's\nno subscription and no sign-up: the video goes straight from the streamer's\ncomputer to each platform.",
  "chrome.llms.link.home": "Site and download",
  "chrome.llms.link.privacy": "Privacy policy",
  "chrome.llms.link.source": "Source code",
  "chrome.llms.link.terms": "Terms of use",
  "chrome.llms.notis.1":
    "- It doesn't replace OBS: scenes, camera and audio stay in your capture program.",
  "chrome.llms.notis.2":
    "- It's not a cloud relay: no server of ours receives, stores or forwards video.",
  "chrome.llms.notis.3":
    "- It doesn't need a Corneta account — there's no sign-up and no login on the site.",
  "chrome.llms.notis.4":
    "- Choose the installer for your operating system and processor. GitHub Releases lists the packages for each version.",
  "chrome.llms.platforms.body":
    "Available in the app: Twitch, YouTube, Kick, Facebook and custom RTMP or\nRTMPS destinations. TikTok, Instagram and X are experimental: access depends\non approval from the platform itself.",
  "chrome.manifest.description":
    "Local multistream for streamers, with one output per platform, all running on your PC.",
  "chrome.manifest.lang": "en-US",
  "chrome.meta.description":
    "Send your OBS stream to Twitch, YouTube, Kick, TikTok and more at once, straight from your PC. One chat, a break screen if OBS goes down and no monthly fee.",
  "chrome.meta.keywords.1": "multistream",
  "chrome.meta.keywords.10": "Kick",
  "chrome.meta.keywords.11": "open source",
  "chrome.meta.keywords.2": "stream to multiple platforms at once",
  "chrome.meta.keywords.3": "free multistream",
  "chrome.meta.keywords.4": "OBS multistream",
  "chrome.meta.keywords.5": "Twitch and YouTube at the same time",
  "chrome.meta.keywords.6": "simultaneous streaming",
  "chrome.meta.keywords.7": "Restream alternative",
  "chrome.meta.keywords.8": "unified chat for streamers",
  "chrome.meta.keywords.9": "OBS alert overlay",
  "chrome.meta.title.default": "Corneta: free multistreaming to every platform",
  "chrome.notfound.body":
    "The main stream is still up. Head back home and try another way.",
  "chrome.notfound.cta": "Go to the homepage",
  "chrome.notfound.sticker": "Error 404",
  "chrome.notfound.title.line1": "This page",
  "chrome.notfound.title.line2": "went off the air.",
  "chrome.og.description":
    "Corneta sends your OBS stream to Twitch, YouTube, Kick, TikTok and more. All at once, straight from your PC. For Windows, macOS and Linux.",
  "chrome.og.locale": "en_US",
  "chrome.og.title": "Corneta: your stream on every platform. For free.",
  "chrome.twitter.description":
    "Corneta sends your OBS stream to Twitch, YouTube, Kick, TikTok and more. All at once, straight from your PC.",
  "chrome.twitter.title": "Corneta: your stream on every platform. For free.",

  "closing.faq.cta": "Download for free",
  "closing.footer.download": "Download for Windows",
  "closing.footer.group.content": "Content",
  "closing.footer.group.legal": "Legal",
  "closing.footer.group.product": "Product",
  "closing.footer.link.privacy": "Privacy policy",
  "closing.footer.link.guides": "Guides",
  "closing.footer.link.help": "Help",
  "closing.footer.link.source": "Source code",
  "closing.footer.link.store": "Microsoft Store",
  "closing.footer.link.terms": "Terms of use",
  "closing.footer.nav.ariaLabel": "Footer links",
  "closing.footer.tagline":
    "Multistream that runs on your PC, not in somebody else's cloud.",
  "closing.footer.productHunt": "Review Corneta on Product Hunt",

  "content.faq.free.answer":
    "It's free, with no sign-up and no trial. Everything that runs on your PC is open source and stays that way. If something paid ever shows up, it'll be an optional cloud service, and you'll know before.",
  "content.faq.free.question":
    "Is it really free? Will it turn into a subscription later?",
  "content.faq.macos_linux.answer":
    "Yes. On macOS 14 or later, pick the DMG for Apple Silicon or Intel and drag Corneta to Applications. On Linux, choose a .deb or AppImage for x86-64 or ARM64. The Linux packages are built on Ubuntu 24.04.",
  "content.faq.macos_linux.question": "Does it work on macOS or Linux?",
  "content.faq.multistream_ban.answer":
    "Each platform decides that, not Corneta, and the rules depend on your account type and any contract you signed. Corneta just sends your signal where you tell it to: before your first simulcast, check the terms of whoever you've signed with.",
  "content.faq.multistream_ban.question":
    "Can I stream to Twitch and YouTube at the same time? Won't I get banned?",
  "content.faq.obs_plugin.answer":
    "If all you want is to send the same video to more than one place, the plugin does the job. Corneta earns its place when the stream is more than that: it holds the stream up if OBS crashes (the plugin goes down with it, since it lives inside OBS), puts every platform's chat and alerts in one place and, at the end, builds a report for each one.",
  "content.faq.obs_plugin.question":
    "I already use a multistream plugin in OBS. Why switch?",
  "content.faq.performance.answer":
    "Depends on the mode. Just copying the signal costs almost nothing. Re-encoding for each platform puts the work on the graphics card (recent NVIDIA, Intel or AMD) or, without one, on the processor, which hits harder. Corneta shows that load before you go live.",
  "content.faq.performance.question":
    "Will it lag my game? Do I need a good graphics card?",
  "content.faq.replaces_obs.answer":
    "No. You keep building scenes, camera and audio in the program you already use. Corneta picks up from there: it takes that signal, pushes it to the platforms, watches how each one is holding up, and keeps the stream's safety nets running.",
  "content.faq.replaces_obs.question": "Does Corneta replace OBS?",
  "content.faq.streamlabs_xsplit.answer":
    "It works. Corneta takes any program that streams over RTMP: just point it at the address the app shows you, same as you'd do with a platform. With OBS you get one extra shortcut: Corneta sets it up for you, and hits play when you press GO LIVE.",
  "content.faq.streamlabs_xsplit.question":
    "I use Streamlabs (or XSplit). Does it work?",
  "content.faq.upload.answer":
    "Each platform eats a slice of your upload. Before the stream, Corneta measures your connection, adds it all up and helps you pick a setup that fits with room to spare.",
  "content.faq.upload.question": "Am I going to need a lot of internet?",
  "content.features.alerts":
    "Alerts from the platforms and from Streamlabs/StreamElements in the same panel",
  "content.features.auto_bitrate":
    "Auto-bitrate when your internet starts choking, plus an optional audio normalizer",
  "content.features.brb_screen":
    "BE RIGHT BACK screen that holds the stream up when the program's signal drops",
  "content.features.independent_connections":
    "Each platform on its own connection: if one drops, the others stay on air",
  "content.features.keys_in_vault":
    "Stream keys kept in your system’s credential vault",
  "content.features.deck_mode":
    "Deck mode: your phone becomes the stream panel over your home Wi-Fi, with mark a moment, BE RIGHT BACK, counter, scene, mic, warnings, chat and stream health, no app to install",
  "content.features.load_estimate":
    "Estimate of your total upload and of the load on your graphics card before you go live",
  "content.features.multistream":
    "Multistream from a single signal to Twitch, YouTube, Kick, Facebook and any RTMP server",
  "content.features.overlay":
    "Chat, alert and counter overlay for OBS, served from your own machine as a Browser Source, with 61 ready-made styles, your own HTML and CSS, and Streamlabs themes",
  "content.features.game_chat":
    "Chat on top of your game, with a hotkey that shows and hides it",
  "content.features.join_midstream":
    "A platform left out can join mid-stream without dropping the others",
  "content.features.counter":
    "Counter of deaths, wins or anything you want on stream, changed in the app, on your phone or with a hotkey",
  "content.features.recap":
    "Month and year recap with every platform added up and a picture ready to post",
  "content.features.titles":
    "A title of its own on each platform, with tags on Twitch and Kick and a cover on YouTube",
  "content.features.post_live_report":
    "Post-stream report with audience, chat, alerts and followers per channel, comparison with your previous stream and export to HTML, CSV and JSON",
  "content.features.quality_modes":
    "Three quality modes — copy the signal, convert only what needs it, or convert everything",
  "content.features.report_per_channel":
    "Viewers, chat and alerts in the report broken down by channel, with export to HTML, CSV and JSON",
  "content.features.unified_chat":
    "One chat for Twitch, Kick and YouTube, with emotes — you reply and moderate right there",
  "content.features.vertical_crop":
    "Vertical 9:16 crop with manual framing, also per OBS scene, for TikTok and Instagram",
  "content.one_liner":
    "Corneta is a free, open source app for Windows, macOS and Linux that takes a single video signal from OBS (or from any program that streams over RTMP) and sends it at the same time to Twitch, YouTube, Kick, Facebook and other destinations, each platform on its own connection. Beyond just sending the video, it handles the whole stream: it gathers chat and alerts from every platform, keeps the stream up when the program's signal drops, and builds a post-stream report that cross-checks the machine, OBS and the platforms to point at the likely cause of each instability — all of it processed on the streamer's own computer.",
  "content.steps.1.text":
    "One click and OBS sends the stream to Corneta. Another app? Paste an address and a key once.",
  "content.steps.1.title": "It sets up OBS for you",
  "content.steps.2.text":
    "Twitch, YouTube, Kick and more. Sign in and the key fills itself in.",
  "content.steps.2.title": "Pick your platforms",
  "content.steps.3.text":
    "Each platform goes live on its own, and you watch them all on one panel.",
  "content.steps.3.title": "Hit GO LIVE",

  "hero.download.mac": "Mac downloads",
  "hero.download.linux": "Download for Linux",
  "download.linux.x64": "x86-64 (Intel or AMD)",
  "download.linux.arm64": "ARM64 (aarch64)",
  "download.linux.requirement":
    "Built on Ubuntu 24.04. On x86-64, we also tested both formats on Debian 13 and the AppImage on Fedora 44. Install the .deb with your package manager or follow the AppImage steps below.",
  "download.linux.which":
    "Run uname -m in a terminal to find your architecture.",
  "download.linux.appimage.run": "Run the AppImage",
  "download.linux.appimage.folder":
    "Open the download folder in a terminal and run these commands.",
  "download.linux.fuse": "If FUSE is unavailable, use this command to open it.",
  "download.linux.package": "Download",
  "download.linux.unavailable": "No installer in the latest release",
  "download.linux.retry":
    "Couldn’t check the latest release. Try again in a moment.",
  "download.mac.whichMac":
    "To find your chip, open the Apple menu and choose About This Mac.",
  "download.mac.requirement": "Requires macOS 14 or later.",
  "download.mac.unavailable": "No installer in the latest release",
  "download.mac.retry":
    "Couldn’t check the latest release. Try again in a moment.",
  "download.mac.releases": "View releases on GitHub",
  "download.mac.arm": "Download for Apple Silicon",
  "download.mac.intel": "Download for Intel",
  "hero.download.store": "Get it from Microsoft Store",
  "hero.shareInstall.copied": "Install link copied.",
  "hero.shareInstall.manual": "Copy this link to open on your PC.",
  "hero.shareInstall.link": "Install link",
  "hero.header.brand.aria": "Corneta — home",
  "hero.header.download": "Download free",
  "hero.nav.aria": "Main navigation",
  "hero.nav.guides": "Guides",
  "hero.nav.help": "Help",
  "hero.nav.platforms": "Platforms",
  "hero.nav.search": "Search",
  "hero.nav.menu": "Menu",
  "hero.video.wait": "Loading video…",
  "hero.windows.note": "Available for Windows 10 and 11 (x64).",
  "hero.windows.copy": "Copy link to open on your PC",
  "hero.windows.copied": "Link copied",
  "hero.windows.failed": "Could not copy. Copy the address below.",
  "hero.nav.lang": "Language",

  "knowledge.guides.action": "Step-by-step guides",
  "knowledge.help.action": "Help center",
  "hero.download.installer": "Download the installer",
  "hero.skiplink.label": "Skip to content",
  "hero.trust.opensource": "Open source",

  "page-data.destinations.custom.name": "Custom RTMP",
  "page-data.destinations.facebook.name": "Facebook",
  "page-data.destinations.instagram.name": "Instagram",
  "page-data.destinations.kick.name": "Kick",
  "page-data.destinations.tiktok.name": "TikTok",
  "page-data.destinations.twitch.name": "Twitch",
  "page-data.destinations.x.name": "X (Twitter)",
  "page-data.destinations.youtube.name": "YouTube",
  "steps.accounts.privacy.link": "privacy policy",
  "steps.local.body":
    "No server of ours receives your video, so there's no monthly fee to pay. The stream goes from your computer straight to each platform, and your keys, settings and reports stay with you.",
  "steps.local.proof.link": "See the code",
  "steps.platforms.note.experimental.strong":
    "TikTok, Instagram and X are experimental.",
  "steps.platforms.note.validation":
    "Test each destination with your account and setup before an important stream: being in the app doesn't guarantee the platform will accept it.",
  "content.steps.4.text":
    "Twitch, YouTube and Kick in one feed: reply and moderate from there.",
  "content.steps.4.title": "One chat for all",
  "how.watch": "Watch it ({time})",
  "hero.video.label": "Video: one stream, every platform — how Corneta works",
  "hero.video.retry": "Retry",
  "hero.video.blocked": "Playback was blocked by your browser.",
  "hero.video.failed": "The video could not be loaded.",
  "hero.video.play": "Watch Corneta in action",
  "hero.nav.features": "Features",
  "hero.nav.how": "How it works",
  "steps.platforms.tag.experimental": "experimental",
  "closing.faq.more": "Didn't find yours?",
  "hero.video.captions": "English",
  ...homeEn,
};
