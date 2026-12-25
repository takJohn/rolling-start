# Rolling Start changelog

## v1.0.7 — 25 December 2026

- Fixed an issue in Safari where menu audio worked but races could go silent when starting with a controller.
- Added a prompt to tap or click if the browser blocks race audio.

## v1.0.6 — 25 December 2026

- Added a section counter in Section Practice and a subtle fade when menus have more items below.
- Gave Audio & Display more room on small portrait screens.
- Reduced the team radio download from 3.58 MB to 1.51 MB while keeping all 64 voice clips.

## v1.0.5 — 25 December 2026

- Added an experimental Wheel tab in Controls. Calibrate steering and pedals, assign paddles and buttons, and tune response using live gauges. Profiles save per device in the browser.
- Added optional WebHID force feedback for single-axis OpenFFBoard bases. Feedback is off by default and requires a direction check. Hardware compatibility remains unverified.

## v1.0.4 — 25 December 2026

- Hard side-on wall hits cost more speed on impact. Acceleration now starts at 60% of normal after the hardest hits and recovers fully in a quarter of a second once clear of the wall.
- Sustained barrier contact limits acceleration at racing speeds. Players and AI rivals use the same collision rules.
- Added XCH LONDON LIMITED to the producer credits.

## v1.0.3 — 25 December 2026

- King, Nova and Cobalt now have consistent straight-line speed targets across the five circuits. All 39 rivals share the player's unassisted speed ceiling and slipstream allowance.
- Adjusted cornering pace and Bluewater Park traffic to keep the leaders' race times close to the previous release.
- Section Practice remembers the last confirmed section on each circuit and shows personal bests for the current layout and transmission. The pause menu now says **Retry section**.
- Toggle ghost playback from the pause menu in Time Attack and Section Practice without restarting.
- Preview the engine and announcer when adjusting their volumes. Music and mute notifications leave the starting countdown visible.

## v1.0.2 — 24 December 2026

### New in this build

- Course Select shows your best Arcade race or Time Attack lap for the selected layout, split by transmission.
- Press **H** or toggle **Race HUD** for clean recordings.
- Adjust Effects to hear a gear change. Muting now preserves each volume level across visits.
- Test controller vibration from the Controller tab.
- Your last saved initials are filled in next time you qualify for the leaderboard. You can still edit them.
- Your driving camera carries over between visits. Tapping CAM during a race shows the view name.
- The pause menu explains when a controller disconnects.
- If the browser cannot save a new time, ghost or leaderboard entry, the game warns you and keeps it for the session.
- The game remembers your last transmission choice between visits.
- Choose Full, Reduced or Off for camera shake in **Settings → Audio & display**.
- Toggle fullscreen from the same menu or press **F** on supported browsers. Custom key bindings take priority.
- Switching tabs now silences post-race and championship audio too.
- Open **Settings → What’s New** to see the latest changes. The notes only open when you select them.
- Find the version number in the bottom-right corner of the title screen.
- Removed the extra captions under Select Mode and Settings.

### Already shipped since v1.0.1

- The race clock now shows whole seconds at the top centre. It stays red for the last 10 seconds. Lap times still show hundredths.
- The larger **3–2–1–GO!** countdown appears lower on the screen. Position, lap and lap time have clearer labels.
- Fixed a missed start when holding ↑ before confirming the transmission. Both ↑ and Z carry through to GO on the default keyboard layout.
- Aligned the timing panels in Time Attack and Section Practice.
- **Quick** is now the default touch steering sensitivity. Existing choices are preserved.
- Added a vibration switch under **Settings → Controls → Controller**, saved per controller profile.
- Adjusted the mobile layout around screen cutouts and changed how the game fills the screen when launched in landscape.
- The [direct browser version](https://takjohn.github.io/rolling-start/) now supports Home Screen installation with an RS icon, a shorter bookmark title and fullscreen launch on supported devices.

## [v1.0.1](https://github.com/takJohn/rolling-start/commit/0402ec7) — 23 December 2026

- Moved audio out of the initial web page. Menu and circuit audio now load as needed.
- Compressed the remaining WAV recordings and added a loading screen.
- Updated the race HUD to respond to viewport changes and added a browser icon.

## [v1.0.0](https://github.com/takJohn/rolling-start/commit/2a33a57) — 23 December 2026

- Released five circuits with Standard and Mirror layouts.
- Added the five-round World Championship, Time Attack ghost replays and 38 timed Section Practice challenges alongside Arcade Race.
- Included keyboard, controller and touchscreen support, plus instructions for building the game from source.
