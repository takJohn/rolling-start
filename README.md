# Rolling Start

**[Play in your browser](https://takjohn.github.io/rolling-start/)** · **[Download for Mac](https://github.com/takJohn/rolling-start/releases/download/v1.1.12/RollingStart-LAN-Mac-v1.1.12.zip)** · **[Download for Windows x64](https://github.com/takJohn/rolling-start/releases/download/v1.1.12/RollingStart-LAN-Windows-x64-v1.1.12.zip)**

Race on five circuits with a 40-car grid. Play **two-player split-screen** in your browser or race **2–8 players over LAN**. Only the LAN host needs a download.

In bonnet view, the camera turns with the car during drifts. The bonnet stays centred through a slide and still vibrates at speed while the camera stays steady.

Updated spectators and pit crews across the five circuits with more varied outfits and cheering animations. Arcade Race now checks both saved splits and the local leaderboard before announcing a new personal best. Adjusted the audio mix to keep music levels consistent during races and in the menus.

## Split screen

Choose **Multiplayer → Split Screen** and **Start Race** to challenge King, or press **Start** on a second controller (Options on DualSense, Menu on Xbox) to take his place. Press **J** to join on keyboard. With one shared keyboard, P1 drives with the arrows and P2 uses WASD. Choose each transmission independently. Auto stacks the views top and bottom on standard screens and switches to side by side at 21:9 or wider. You can change the layout while paused.

![Staged split-screen race with P1 and P2 drifting under the lanterns in Harbour City](screenshots/split-screen.jpg)

## LAN multiplayer

Choose **Multiplayer → LAN Multiplayer** for host instructions. Connect everyone to the same home network. Choose a single race or a five-round Championship. CPU drivers fill the rest of the grid.

![Eight simulated LAN players drifting through the banked turn at Bluewater Park](screenshots/lan-multiplayer.jpg)

1. **Host** — Download the Mac or Windows ZIP above, extract it and double-click **Start LAN.command** on Mac or **Start LAN.cmd** on Windows. The lobby opens in your browser. Keep the terminal window open while racing.
2. **Guests** — Scan the QR code on the host’s screen or open the full local address in your browser. You can join from a phone, tablet or computer.
3. **Drivers** — Pick your transmission and select **Ready**. The first driver to join chooses the event and starts the race.

Both [standalone editions](https://github.com/takJohn/rolling-start/releases/tag/v1.1.12) include the runtime. For offline solo or split-screen play, open **RollingStart.html**.

<details>
<summary>Hosting from source</summary>

1. On a computer with Node.js 22 and npm, [download the source ZIP](https://github.com/takJohn/rolling-start/archive/refs/heads/main.zip) and extract it. Alternatively, clone this repository.
2. Open a terminal in the extracted **game** folder and run these commands. The first setup needs internet access.

```sh
npm ci
npm run lan
```

3. Keep the terminal open. The host opens the lobby in a browser. Allow local network access on your private network if prompted. Share the QR code with your guests. The 127.0.0.1 address works only on the host.
4. Press **Ctrl+C** in the terminal when everyone has finished. To host again, run `npm run lan` in the same folder.

</details>

## Getting started

**[Play on itch.io](https://takjohn.itch.io/rolling-start)** · [Gameplay trailer](https://www.youtube.com/watch?v=Dem9Unt2IKM) · [Changelog](CHANGELOG.md) · [Fork and build](#fork-and-build)

[Time Attack](#modes-and-records) · [Harbour City](#stage-5--harbour-city) · [Crescent Bay](#stage-4--crescent-bay) · [CPU rivals](#racing-the-cpu) · [System requirements](#system-requirements) · [Controls](#controls) · [How to drift](#how-to-drift)

**Best played with an analogue controller** for finer steering and mid-drift corrections. Keyboard and touchscreen controls are also supported.

In Arcade Race, you’re behind the wheel of the red, yellow and blue **REDLINE #42**, starting 40th. Pick a circuit, catch the slipstream and work your way through the pack before the clock runs out.

Press **Enter**, **✕** on PlayStation or **A** on Xbox, or tap **Press Start**. Choose a mode, then browse courses with Left and Right, the D-pad, the left stick or a swipe. Toggle Mirror here with **T**, **△** on PlayStation, **Y** on Xbox or the on-screen button. Confirm the course to choose your transmission. Confirm the transmission to start. **Esc**, **Circle** or **B** goes back.

On Mode Select, press **W**, **△** on PlayStation or **Y** on Xbox, or tap **What’s New** in the bottom-right corner to read the latest updates.

Leave the title screen idle for 12 seconds to watch live CPU races on all five courses. The cameras follow drivers through each drift so you can see them correct their steering and straighten up on exit. Press Start at any time to enter Mode Select. Course selection always starts at Bluewater Park.

If you spot a bug or have feedback, [open an issue](https://github.com/takJohn/rolling-start/issues/new). Include the course, mode, transmission, browser and controls you used. For a bug, tell me what happened and how to reproduce it.

## Modes and records

Choose **Records** on the mode menu to browse the local top five for each course, mode, layout and transmission. Up and Down select a filter. Left and Right change it. On a touchscreen, tap the arrows. Arcade Race ranks total race times and Time Attack ranks fastest laps. Browsing leaves your race settings unchanged.

- **World Championship** runs all five circuits in order against the same 39 rivals. Choose Standard or Mirror and a transmission for the season. The field is classified by distance when your race ends. P1–3 earn 50, 44 and 41 points. P4–40 earn 37 down to 1. A timeout earns zero. All 40 drivers start in the same order every round, with King, Nova and Cobalt up front and you in 40th. Ties go to the most wins, then most second places and so on, then the latest finish. Tap Up or Down to move one position, or hold to scroll. Your row stays pinned to the top or bottom when it leaves the list. Left and Right choose Next Round or Retire. Retiring requires confirmation. Play all five rounds in one sitting. Only completed championship records persist. The championship menu shows your best overall finish for each layout and transmission. Gold, silver and bronze cups mark the top three in the standings. Choose **Victory Drive** after the final round to watch the overall top three celebrate in Harbour City as the credits roll. The drive ends at the title screen. Choose **Skip** to go there immediately.
- **Arcade Race** starts with a five-second rolling grid. Beat the clock and race for first place. The fastest five completed race times get a spot on the local table.
- **Time Attack** starts at speed on an empty track. Run as many laps as you like. The clock shows your current sector, the gap to your best lap at the same point on track and the last checkpoint split. **Settings → Ghost** controls playback of your fastest lap. **R**, **Square** on PlayStation, **X** on Xbox or **Retry** on touch starts a fresh session. **Pause → End session** shows your fastest completed lap, sector times and gains or losses against the personal best you had when the session started. On your first session, lap one is the reference once you complete another lap. Continue to enter initials if your lap qualifies.
- **Section Practice** offers 38 consecutive sections covering all five circuits with timed runs, manual retries and a ghost of your best clean attempt. It keeps your race and Time Attack records untouched.

The victory lap ends after one circuit or 30 seconds, whichever comes first. Press Confirm to skip to results. Choose Continue to move on. A top-five time earns initials entry. Save or skip to see the leaderboard, then choose Race Again (Retry in Time Attack) or Return to Title directly below it. Each circuit has separate tables for Standard and Mirror, Automatic and Manual, and Arcade Race and Time Attack. Enter three letters or numbers with the keyboard, or move left and right between initials and up and down to change them. On touch, tap the top or bottom of each letter. Confirm to save. On a wheel with mapped pedals, centre the wheel and release the pedals first. Steer to change a letter, tap the accelerator to accept it and brake to go back. Centre the wheel between letters. The third tap saves your initials. On the leaderboard, steer left or right and tap the accelerator to select. Records live in this browser. Offline and hosted copies can have separate saves. If local storage is unavailable, records may last only for this session.

## Stage 1 — Bluewater Park

**Eight laps · Beginner · 1.55 km per lap.** Take the opening sweeper flat out, race through the Aqua Reef tunnel and save room for the last left-hander. The front-runners can use your slipstream to come straight back past. If you catch a long-geared car on the banking, try to complete the pass on the last bend so you can defend the run to the line.

The rolling start now puts more space between rows and staggers the two columns. The midfield and front-runners have separate pace adjustments for Automatic and Manual. Use the gaps to pick a line through the pack before the tunnel.

![Redline #42 passing the grandstands beneath Bluewater Park’s Ferris wheel](screenshots/parkway.jpg)

## Stage 2 — Fort Cairn

![Redline #42 heading for the castle gate at Fort Cairn](screenshots/fort-cairn.jpg)

**Six laps · Intermediate · 2.49 km per lap.** Leave the ridge grandstands, carry a long downhill drift around the keep and dive through the gatehouse. Use the viaduct to draft past rivals. The uphill Pine S is where you can lose the pass again.

- **Pine S.** Follow the long right, brake at the red boards and turn left. In Manual, drop to third for the tight apex. Be patient coming out of the left. The final right now tightens halfway through, so leave room to turn again before shifting back to fourth and accelerating onto the ridge. Section Practice takes you straight to this sequence with live braking and gear prompts.
- **The Highlands at sunset.** Look through the arches of the covered outpost for the loch and mountain ridges. Watch for deer and a fox among the trees. On the final lap, four gatehouse cannons fire a salute with muzzle flashes and drifting smoke.
- **The field.** The upper midfield now has more pace through the linked bends. A good exit from the gatehouse puts you in range of the next car on the viaduct. Check behind before braking for the Pine S, especially if Nova is close.
- **Sound.** Skybound accompanies the race. The engine echoes under the stone arches, the music lifts a semitone on the last lap and the mix makes room for team radio and cannon fire.

## Stage 3 — Redrock Ridge

**Advanced · 4 laps · 3.82 km per lap**

![Redline #42 entering the dam tunnel at Redrock Ridge](screenshots/redrock-ridge.jpg)

Drop off the mesa, sweep across the dam and dive straight into the sandstone tunnel. On the final lap, a freight train races you across the gorge. Keep an eye on the braking boards as you pull alongside. The tightest corner on the course is waiting at the end of the bridge.

- **Copper mine cableway.** Ten yellow buckets carry ore across the gorge and return empty. You pass beneath them twice each lap, first on the approach to the hairpin and again as you leave town.
- **Gorge hairpin.** In Manual, try dropping from fourth to second as you brake. Get the car turned, then shift back up as the road climbs over the section you just raced through.
- **Red-Rock Esses.** The road narrows between the last two bends. Leave room on entry, aim through the narrow link and unwind the steering early for the pit straight. This is a good place to find time on a record run.
- **The front five.** The five fastest qualifiers have repeatable base pace. The grid is more spread out, and rivals pull out of the draft earlier to set up a pass before the next bend. In Manual, watch for King and the chasers braking late and getting back on the throttle early at the gorge hairpin.
- **Chasing a personal best.** The arrow on the minimap shows your heading at the crossover. Once you’ve finished a race, the lap board keeps your latest split against your best race visible after the checkpoint banner clears.

## Stage 4 — Crescent Bay

**Expert · 2 laps · 7.03 km per lap**

![Redline #42 approaching Casino Étoile at Crescent Bay](screenshots/crescent-bay.jpg)

The course starts on the waterfront in the late afternoon. Race past Casino Étoile, thread the narrow streets of Old Town and climb through the vineyards beneath a Roman aqueduct.

- **Chasing the leaders.** King, Nova and Cobalt carry extra speed through the faster sections on lap one in both Automatic and Manual. That advantage fades over the first 40% of lap two.
- **Vineyard switchbacks.** Three bends come in quick succession. Choosing Vineyard Hairpin in Section Practice drops you on the approach to the middle hairpin.
- **Seafront pavilion.** The asphalt gives way to brick. Two banks of stone pillars divide the courtyard into four equal openings, with room to change your line between the two banks.
- **Lighthouse and bridge.** The road tightens around the headland before the run back across the white suspension bridge. Watch for dolphins on the final lap.

The soundtrack is **Départ Lancé**. Both Standard and Mirror have their own lap and race records.

## Stage 5 — Harbour City

**Master · 1 lap · 6 checkpoints**

![Redline #42 chasing the pack past the floodlit grandstands of Harbour City](screenshots/harbour-city.jpg)

The last race takes you through the waterfront at night. Watch for the monorail, leave room to change direction through the mountain hairpins and brake before the last tight turn. After the Arcade Race results, the credits follow the cars drifting through Harbour City. One panel lists the music for all five courses. Press Confirm, tap Skip or release and press the accelerator again to go straight to initials or the leaderboard. The full credits and licence notices are available under Settings → Credits.

In Manual, King, Nova and Cobalt carry more speed through Harbour City’s medium and fast bends.

## Racing the CPU

Watch the front wheels as rivals drift. Drivers make small corrections mid-slide and gradually straighten the car as the corner opens up.

Look for the pink POMZIK #17, lime VEKZIN #16 and ice-white ALPYROX #82 in traffic. Match the cars to their garage panels at Redrock Ridge, then spot POMZIK’s headphones on the streets of Harbour City. The teams and their sponsors are fictional. No real-world sponsorship or endorsement is implied.

All **39 rivals** race on both Standard and Mirror. There’s **no rubber banding**. Building a lead doesn’t make the CPU faster, and falling behind won’t make the leaders wait. Rivals can still use your slipstream, pull out to pass and cover the inside under braking.

**King (#1), Nova (#21) and Cobalt (#63)** are the three to beat. King sets the pace, Nova likes to drift and Cobalt is quick enough to challenge either of them. Traffic, collisions and a well-timed pass can change the finishing order.

The CPU uses the same slipstream and acceleration rules as your car. Watch the mirror after an overtake. A rival tucked in behind you can use the tow to catch up, then pull alongside before the braking boards. If the move stalls, they can fall back into your slipstream and try again once you’re clear.

- **Drift specialists.** Sixteen drivers, including Nova, now hold their slides longer through sweeping bends. They leave more room when traffic closes in.
- **Grip drivers** like #57 favour a planted line. **Late brakers** like #23 turn in later, so a gap on the inside can close quickly.
- **Power cars** #99, #44 and #4 have longer gearing. They gain speed on the straights and give some of it back in the bends.
- **Balanced drivers** like King (#1) can take a clean line or slide when the corner calls for it.

## Racing the clock

Each checkpoint adds time. Crossing the line adds a second bonus if there’s another lap to run. Redrock’s tighter timer gives you **43 seconds** back per complete lap before the final lap.

| Circuit | Laps | Checkpoint | Start of next lap |
| --- | ---: | ---: | ---: |
| Bluewater Park | 8 | +12 s | +15 s |
| Fort Cairn | 6 | +17 s | +20 s |
| Redrock Ridge | 4 | +18 s | +25 s |
| Crescent Bay | 2 | +48 s | +46 s |
| Harbour City | 1 | +23, +20, +20, +21, +20, +30 s | — |

## Across all five circuits

- **Circuit selection.** Stay on a course to watch four live camera passes. The full course track plays through section and transmission selection. The animated map shows the layout alongside difficulty, lap distance and lap count.
- **Finding the leader.** The gold **P1** marker follows the race leader on the minimap, including you when you take first. It tracks race distance even when cars are a lap apart.

- **Corner warnings.** Solid chevrons mark sharp turns. Wall hits cost a little more speed, and a full spin has its own tyre sound.
- **Contact.** A rear-end tap transfers momentum to the car ahead. Glancing scrapes normally stay grounded, while a heavy sideways wall hit costs more speed. Your car and the CPU use the same wall-impact and recovery rules.
- **Race calls.** If the radio is busy when you take first, the lead call can wait until the previous line finishes while you hold the position. The top ten, top three and lead calls each play at most once per race.
- **Cameras and controls.** Your chosen view stays in place through corners and underpasses. The mouse pointer hides during a race and returns in menus.
- **Performance display.** Press **F8** to show or hide frame rate, frame time, render resolution, draw calls and triangle count. You can also [start with the display enabled](https://takjohn.github.io/rolling-start/?perf=1).

## Your first race

Play directly in your browser with a keyboard, a compatible gamepad (including PS5 DualSense and Xbox controllers), or touch controls. Connect your controller and press a button to show its controls.

> **DualSense in Firefox on macOS**
> If you see PlayStation prompts but the buttons and sticks don’t respond over Bluetooth, connect your DualSense with a **USB-C data cable**. This worked in our testing. For wireless play, try Chrome. See [Mozilla bug 2096681](https://bugzilla.mozilla.org/show_bug.cgi?id=2096681).

Open **Settings → Controls** to check steering, pedals and shift buttons.

1. Choose **Automatic** to learn the circuit or **Manual** for control over drift entry and an extra 10 km/h in top gear. Press **Enter** or tap the transmission to start.
2. Hold the accelerator through the countdown. Tuck in behind a rival on the straight to pick up speed, then pull out to pass before you reach their bumper.
3. Keep an eye on the clock. Checkpoints give you more time. At **Bluewater Park**, try slowing to around **170 mph (274 km/h)** before the final bend and taking a clean line.
4. Once you know the corner, try carrying **180–190 mph (290–306 km/h)** through it in a drift. Compare lap times to see whether the extra speed helped.

![Redline #42 beneath sharks and rays in the Aqua Reef tunnel](screenshots/aquarium.jpg)

## Shifting by ear

In Manual, you can change gears during the rolling start without changing speed. Select **4th before the start line** to avoid engine braking when you take control. If you slow to a crawl during the race, shift down to first for the quickest getaway.

When accelerating through 1st, 2nd or 3rd, listen for the engine note to sharpen. The shift light turns amber at 8,300 RPM, **green at 8,500–8,800 RPM** and red above that. Shift up on green. At 9,000 RPM you’ll hear the limiter pulse. During a drift, shift back up once the rear swings out without waiting for the light.

## Mirror circuit and personal bests

Toggle **Mirror** before confirming a circuit to see the route flip. The layout applies to all four modes. Mirror keeps the same lap distance, banking and corner sequence, with the turns going the other way. At Bluewater Park, turn **right** into the mirrored final bend and tap **left** to catch the slide.

The results show your fastest lap and best full race for the selected circuit and transmission. Standard and Mirror each have separate AT and MT records, saved in this browser. Completed race laps count even if you run out of time. Practice runs are excluded.

## Section Practice

Choose **Section Practice**, a course, a section and a transmission. **D** (**P** with WASD) on the title screen opens section selection for the current course. The dotted line shows your run-up. Timing starts at the yellow dot and ends at the red square.

| Course | Sections in driving order |
| --- | --- |
| Bluewater Park | Skywheel Bend · Aqua Reef · Park Loop · Riptide |
| Fort Cairn | Castle Rush · Gatehouse Run · Loch Lightning · Pine Climb · Pine S |
| Redrock Ridge | Mesa Plunge · Sandstone S · Truss Bridge · Devil’s Elbow · Copperhead · Ridge Run |
| Crescent Bay | Casino Square · Old Town · Aqueduct Rise · Hilltop Drop · Vineyard Hairpin · Vineyard S · Corkscrew Cove · Lighthouse Run · Bridge Sprint |
| Harbour City | Waterfront · Neon Strip · Neon Fangs · Upper Loop · Expressway · Midnight Spiral · Market S · Dragon’s Back · Terrace Run · Airport Bend · Toll Plaza · Skyline 360 · Harbour Sprint · Final Chicane |

Keep driving after the split. Retry with **D** (**P** with WASD), **R**, **Square** on PlayStation, **X** on Xbox or **Retry** on touch. Use **Pause → Change section** to switch sections. Clean practice ghosts are saved in this browser separately for each section, layout and gearbox. The section list remembers your last confirmed choice on each circuit and shows your personal best for the current layout and transmission.

In Section Practice and Time Attack, use **Pause → Ghost** to switch playback on or off without restarting. You can also change it under **Settings → Ghost**.

## How to drift

The steps below use Bluewater Park’s normal layout. Reverse the steering directions in Mirror.

### Manual

1. **Set up.** Leave some room on your left. Keep the throttle down as you approach the bend.
2. **Start the slide.** At high speed, steer left and drop from fourth to third together. If you’re going faster than third can carry, the rear will step out without a brake tap. You can still tap the brake as you turn in, especially at lower speeds.
3. **Shift back to fourth** while the car is still sideways. Stay on the gas. Holding third too long costs speed.
4. **Adjust your line.** If you’re sliding towards the outside wall, steer further left to sharpen the angle. If the rear swings too far, give it a short tap right, then feed left steering back in. Holding right too long ends the slide.
5. **Exit.** As the straight opens up, ease the steering back to centre. Aim to have the car straight before you reach the next pack.

With the default arrow layout, hold **Z**, tap **A** as you press **←**, then tap **S** once the rear steps out. Use short steering taps to make corrections. If the front still pushes wide, ease off the gas briefly and try turning in earlier on the next run.

With **WASD**, hold **W**, tap **↓** to downshift as you turn with **A**, then tap **↑** to shift back up. You can also shift with **Q/E** or **←/→**.

For a sharper entry, try **4 → 2 → 4** with the number keys. The extra rotation needs an earlier correction. A single downshift is enough for this circuit.

### Automatic

Tap the brake as you turn left. The gearbox handles the downshift. Release the brake, keep the power on and use the same small steering corrections to hold the slide.

### On a phone or tablet

Turn your phone sideways. Drag anywhere on the left side to steer and lift your thumb to centre the wheel. Hold **GAS** with your right thumb. For an automatic drift, slide across to **BRAKE** briefly as you turn, then slide back to **GAS**. In Manual at high speed, tap **▼** as you turn in and **▲** as the rear steps out. Keep **GAS** held throughout.

Tap **Ⅱ → Controls → Touch** to change steering sensitivity. Start with **Normal**. Try **Quick** or **Fast** if you prefer shorter thumb movements.

## System requirements

Rolling Start runs directly in your browser. No installation is needed.

Use a modern browser with WebGL 2.0 support and enable hardware acceleration for smooth gameplay. A dedicated graphics card is recommended for higher resolutions.

## Controls

Open **Settings → Controls** from mode selection, or **Controls** in the pause menu. Use **L1 / R1** on PlayStation or **LB / RB** on Xbox to switch tabs. If you assign Select, Back or Pause to a shoulder button, that action takes priority. You can always use Left and Right on the tab row. Changes save automatically in this browser. **Reset defaults** applies only to the selected tab.

- **Keyboard** — Use the arrows beside **Keyboard layout** to choose Arrows, WASD or Custom. Select an action and press a new key. If the key is already assigned, the two actions swap. Custom uses one key per action. Enter, Esc, K, T and the 1–8 shortcuts stay fixed.
- **Controller** — Press a button to connect. Select an action, then press another listed button or trigger to swap their functions. On standard twin-stick controllers, **360° look around** defaults to RS. Choose LS to swap sticks or Off to disable stick look. Assign spare buttons or D-pad directions under **Optional camera buttons**. Adjust steering sensitivity and stick deadzone separately. Turn **Vibration** on or off for each controller. If your browser reports a non-standard layout, use **Calibrate controller** first.
- **Trigger calibration** — If the triggers do nothing or the right stick controls acceleration, open **Controls → Controller → Calibrate triggers**. Centre the sticks, then fully press and release the gas trigger followed by the brake trigger. Check that each reading goes from 0% to 100% independently.
- **Touch** — Choose Normal, Quick or Fast steering.
- **Wheel (experimental)** — Open **Controls → Wheel** and press a button on the wheel. Choose the device, then capture centre, left lock, right lock, full throttle and full brake. The browser must expose the steering and both pedals on one device. Separate pedal axes, shared axes and analogue buttons can be calibrated. Use **Response** to tune steering and pedal travel, and **Buttons** to assign paddles, menu actions and camera directions. A D-pad reported as buttons can control menus and look around during races. Assign the same look button again to clear it. Check the live gauges before racing. **Disable wheel** returns to normal controller handling.

**Connecting after launch** — Focus the game and press a wheel button. In **Controls → Wheel → Setup**, choose **Refresh devices** and check the input list. For USB testing, open [Rolling Start](https://takjohn.github.io/rolling-start/) directly in desktop Chrome. Embedded players can generate a browser report under **Force → Run browser check**. If Connect Logitech fails, **Browser report only** includes the latest connection error. Review the summary before sharing.

**Logitech and Fanatec wheel compatibility check** — In **Controls → Wheel → Force**, choose **Run compatibility check** in a desktop Chrome or Edge tab. Calibration is optional. Use PC mode for the G29 (USB ID 046d:c24f) or G923 compatibility mode disabled for the G PRO. For Fanatec ClubSport Wheel Base V2 (0eb7:0001) and V2.5 (0eb7:0004), use native PC mode. Other bases may emulate these IDs, so include your physical model and mode when sharing results. The G29 and ClubSport summaries list visible output report IDs and payload sizes. The check reads USB report layouts and can optionally open and close interfaces without sending motor commands. It cannot establish safe force feedback. Review the summary before opening a GitHub draft. GitHub receives the summary when the draft opens and the issue becomes public if you submit it. Copy and download keep the full JSON local.

**Experimental force feedback** is off by default and targets single-axis OpenFFBoard and Logitech G920 (046d:c262), G923 Xbox (046d:c26e) and G PRO Racing Wheel (046d:c268 or 046d:c272). Logitech requires matching Gamepad and WebHID IDs, HID++ long reports and timed effects (feature 0x8123). Use one wheel in native PC mode. Fanatec, RS50, G29, G923 PlayStation and TRUEFORCE are unsupported. If the device does not acknowledge commands, feedback disconnects and steering remains available. Physical hardware is unverified. Use a WebHID-capable browser in a secure, standalone tab. Secure the base, limit torque in the hardware settings, close other driving apps and keep the hardware stop accessible. In **Wheel → Force**, pair the matching base and test direction while holding the centred rim. Confirm the direction only if the pulse is clear. Disconnect if uncertain. Race effects start at 2% by default and are capped at 3% of the command range on G PRO or 8% on other supported bases. These percentages do not measure physical torque. Press **F8** to disconnect feedback. A pause stops the effect, while focus loss or unplugging requires pairing again.

**G PRO Racing Wheel** — Select PC and disable G923 compatibility mode, calibrate under **Controls → Wheel → Setup**, then choose **Force → Connect Logitech**. Both device names must identify a PRO Racing Wheel. Some RS50s share the USB ID. Centre the rim for the 75 ms direction test (1% command). If there is no clear pull, disconnect and use the compatibility check. The race uses short timed effects for steering resistance, lighter steering during slides, road texture, kerbs and impacts. No TRUEFORCE streaming or hardware settings changes.

### Manual shifting

Choose **Controls → Controller or Keyboard → Manual shifting**, or **Wheel → Buttons**. Sequential remains the default. Select Manual before racing to use your chosen shifting mode.

- **H-Shifter · Hold** keeps the last gear engaged. Tap another gear to change directly, including fourth to second. Assign an optional Neutral button to coast and free-rev.
- **H-Shifter · Neutral** engages a gear while you hold it. Release all gear buttons to coast in neutral.

Gears 1–4 default to **X, A, Y, B** on Xbox, **□, ✕, △, ○** on PlayStation and **1–4** on the keyboard. You can remap them or assign wheel buttons. In either H-shifter mode, **LB/L1** looks back, **RB/R1** changes camera and Pause provides retry options.

For reverse on a controller, slow to 3 mph or less, then press **D-pad down** and use the accelerator. Tap in Hold mode or keep the button down in Neutral mode. Select first to drive forward. Change the binding under **Controls → Controller → Reverse**. If you already use D-pad down for another action, check the displayed binding.

### Default controls

The table shows the default bindings for Sequential. Press **K** on the title screen to switch keyboard presets. Your custom layout remains available under **Controls → Keyboard**.

| Action | Arrows | WASD | DualSense | Touch |
| --- | --- | --- | --- | --- |
| Navigate menus | Arrow keys | Arrow keys | D-pad or left stick | Tap a choice |
| Confirm | Enter | Enter | ✕ | Tap selection |
| Back | Esc | Esc | Circle | Back |
| Automatic / Manual | 1 / 2 | 1 / 2 | L1 / R1 | Tap transmission |
| Steer | ← / → | A / D | Left stick | Touch the left side and drag to turn the wheel |
| Accelerate | Z or ↑ | W or Z | R2 | GAS pedal |
| Brake | X or ↓ | S or X | L2 | BRAKE pedal |
| Shift down / up | A / S | ↓ / ↑, Q / E or ← / → | L1 / R1 | ▼ / ▲ (Manual) |
| Select gear directly | 1–4 | 1–4 | — | — |
| Change camera | C or 5–8 | C or 5–8 | Triangle | Tap CAM |
| Look around (countdown and race) | — | — | RS by default or assigned buttons (release to centre) | — |
| Look back (hold) | Space | Space | Circle (Xbox B) | Hold CAM |
| Pause | Esc | Esc | Options | II |
| Retry section practice | D | P | Square | RETRY |

Choose **Settings → Audio & display → Speed units** from mode selection or **Pause → Settings → Speed units** during a race to switch between MPH and KM/H. The game remembers your choice in this browser.

**Camera shake** changes road vibration and impact movement. Choose Full, Reduced (25%) or Off. Your device’s Reduce Motion setting takes priority. Use **Fullscreen** on supported browsers or press **F** unless you’ve assigned it to a driving control.

The game remembers your driving camera, last confirmed transmission and last saved leaderboard initials in this browser. If a controller disconnects mid-race, reconnect it or switch to another input before resuming. Switching tabs silences the game, including the results and Victory Drive.

The same panel controls Master, Music, Engine, Effects and Voices. Voices controls the menu announcer and team radio. Left and Right adjust the selected level in 5% steps. Confirm mutes or restores it. On touchscreens, tap the meter or the − and + controls. Effects include tyres, impacts, crowds, menu sounds and the finish fanfare. Your browser saves each level locally.

During a race or countdown, **R** restarts immediately in all modes, **B** toggles music and **M** toggles all audio.

Press **H** while driving or toggle **Race HUD** under **Audio & display** to hide the instruments for recording. Touch controls stay available. The game remembers your Race HUD setting between races and browser sessions when storage is available. Custom driving bindings take priority over H.

Course Select shows your best Arcade race and Time Attack lap in their respective modes, separately for AT and MT and for each layout. Only recorded times appear.

Adjust **Engine** to hear a rev, **Effects** to hear a gear change or **Voices** to hear the announcer. Muted channels remember their previous levels between visits. With vibration enabled, use **Controls → Controller → Test vibration** for a short pulse on supported devices.

## Fork and build

Want to try a different handling model or add a feature? Fork this repo and edit the [TypeScript source](game/src). The game runs on Three.js and Vite. From the repository root, use Node.js 22 and npm.

```sh
cd game
npm ci
npm run dev
```

Open the local URL printed by Vite. Start with `src/main.ts` for the race loop, `src/physics.ts` for handling and `src/ai.ts` for rivals. Run `npm test` for the championship, ghost, section and final-lap music checks.

Use `npm run pages` to build the web version and copy `index.html` and `assets/` to the repository root. Commit both together. The browser loads the game first, then requests music and radio when needed. Keep the screenshots alongside the page for social previews.

For a standalone copy, run `npm run offline` and open `game/RollingStart.html`. This embeds every recording for offline play. Keep it separate from the Pages build. Each build replaces `game/dist`.

The MIT licence covers original game code. Check the asset terms below before distributing a fork.

## Licensing

Copyright © 2026 [Tak-John Cheung](https://github.com/takJohn).

You’re welcome to use, modify, share and sell my original Rolling Start code under the [MIT Licence](LICENSE). You owe me no fees or royalties, including for commercial use. Keep the copyright and permission notices in all copies or substantial portions of the code.

If you build on Rolling Start, I’d also appreciate a visible credit in your game or README. This is optional.

> Based on [Rolling Start](https://github.com/takJohn/rolling-start) by [Tak-John Cheung](https://github.com/takJohn).

This licence excludes music, artwork, sound effects, voice recordings and branding, including assets embedded in `index.html`. These assets and any third-party code remain subject to their respective terms. See the [credits](#credits) for individual licences and attribution.

## Credits

Development tools included OpenAI Codex and Google Gemini Antigravity.

- Original mobile controls, including the steering wheel and pedals, contributed by [@creativedrewy](https://github.com/creativedrewy) in [PR #1](https://github.com/takJohn/rolling-start/pull/1).
- Created by [Tak-John Cheung](https://github.com/takJohn) with [Three.js](https://threejs.org/) · [Three.js licence](THREE-LICENSE.txt)
- Produced by **XCH LONDON LIMITED**
- AI development tools — OpenAI Codex (Astra) and Gemini Antigravity (Neon and Nano Banana).
- Title and menu music — **Ready to Roll**, created by Tak-John Cheung using Suno.
- Harbour City music — **Neon Empire**, created by Tak-John Cheung using Suno.
- World Championship victory drive and credits — **What a Ride**, created by Tak-John Cheung using Suno.
- Victory lap, winning results, initials and leaderboard — **Victory Lane**, created by Tak-John Cheung using Suno. Skipping the lap keeps the track playing.
- Second place and below, and Time Attack results — **One More Run**, created by Tak-John Cheung using Suno. The music continues through results, initials and the leaderboard until you retry or return to title.
- Timeout — **Time Over**, created by Tak-John Cheung using Suno. A 3.6-second edit plays once before **One More Run**.
- Finish fanfare — **Finish Line**, a 2.2-second edit of a track created by Tak-John Cheung using Suno.
- Crescent Bay music — **Départ Lancé**, created by Tak-John Cheung using Suno.
- Redrock Ridge music — **Burn the Sky** (rock version), created by Tak-John Cheung using Suno.
- Fort Cairn music — **Skybound**, created by Tak-John Cheung using Suno.
- Gatehouse salute — [Cannon Shot](https://freesound.org/people/qubodup/sounds/187767/) by qubodup, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The two layouts use different shots.
- Bluewater Park music — **Full Throttle**, created by Tak-John Cheung using Suno.
- Arcade announcer and crew chief generated with ElevenLabs. The announcer has a short stadium reverb. The crew chief uses a separate radio channel with compression, distortion, static and push-to-talk clicks.
