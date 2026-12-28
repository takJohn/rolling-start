ROLLING START    /    LAN MULTIPLAYER
2–8 drivers  •  40 cars  •  Five circuits and Mirror

HOST COMPUTER
Extract the whole folder. The host needs Node.js 20 or newer.
No npm install, internet connection or cloud account is needed to race.
Mac: double-click Start LAN.command.
Windows: double-click Start LAN.cmd.
Terminal on Mac, Windows or Linux: from this folder, run node host.mjs --open

Keep the terminal open. Allow incoming connections on your private network if prompted.
If the browser does not open, use the first URL printed in the terminal. The first driver
to join controls the lobby. To control the lobby from a phone, scan the opening screen's
QR code before joining on the computer. Keep the computer running.

OTHER DRIVERS
Connect to the same home Wi-Fi or wired network. Scan the QR code on the opening
screen or under Invite drivers in the lobby. You can also open the full http:// address shown in the host lobby, including the port,
six digits and trailing slash. The 127.0.0.1
address only works on the host. No installation is needed on guests.
On iPhone use Safari, allow local network access if prompted and turn sideways.
Drag on the left to steer and use the pedals on the right. CAM changes the view.

RACE
The first driver chooses Single Race (default) or Championship and sets Mirror. Everyone chooses Automatic or Manual
and presses Ready. The browser remembers the last confirmed transmission for each
driver name on this host address and port. New drivers default to Automatic.
Changing the circuit resets ready status. The host presses Start race.
In Single Race, the host chooses the course. Human grid positions are drawn
again when the roster changes or you return for another race. Returning drivers
avoid their previous position. Two drivers alternate sides. Your car stays with you.
P1–P8 identify drivers throughout the session. Look for the matching colour and ID
above other players and on the map. The gold crown marks the race leader.
The rolling start waits for every driver to load. Each driver has a different car number.
Use Esc, Start or the pause icon to resume or retire. Other drivers keep racing.
LAN results are separate from solo records. The first human across the line starts a
60-second finish window. Ten minutes maximum. The host can return everyone to the lobby.
Ctrl+C stops the server.

CHAMPIONSHIP
Race Bluewater Park, Fort Cairn, Redrock Ridge, Crescent Bay and Harbour City in order.
Mirror applies to all five rounds. All humans start behind every CPU. The first grid
is random. After that, the previous race decides the order among humans only.
The top three score 50, 44 and 41 pts. Fourth scores 37, down to 1 for 40th.
A human DNF scores zero. CPUs still racing are classified by progress.
Ties use best finishes, then the latest result. Check Standings or Race results.
The host selects Next round, then everyone readies up again. The final top three
take a victory drive. View standings skips the celebration on your device.

Join before round one. Retire from race keeps your seat for the next round.
Leaving or timing out forfeits your seat. A new CPU replaces you next round on
zero points. Remaining drivers can finish the series. End championship clears
the series for everyone. Keep the original host computer and server running.

TROUBLESHOOTING
Use a trusted home LAN. Avoid guest Wi-Fi with client isolation, VPNs and port forwarding.
If the QR code does not work, use Other address in the lobby and scan again. The host
uses TCP port 4178. Restarting it generates a new address. Keep the game in the foreground.
An interrupted connection applies the brakes after half a second. After 12 seconds
an absent driver retires. If the first driver leaves, the next driver controls the lobby.
Some browsers limit gamepads over plain HTTP. Use the local host URL for a controller,
or use keyboard or touch on a guest. Use only on a trusted private network.

Rolling Start by Tak-John Cheung. See LICENSE and game/index.html for software notices.
