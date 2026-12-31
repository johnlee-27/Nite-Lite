# NiteLite

A night lamp that switches on when the room goes dark, and flips when you tap it. One LDR, one MOSFET, no microcontroller.

[![NiteLite: a breadboard night lamp with its yellow LED glowing](public/img/og.jpg)](https://nitelite-lamp.vercel.app)

**[Open the site](https://nitelite-lamp.vercel.app)** to tap the sensor on the 3D model, dim the room, and take it apart.

## Two switches, one gate

**Dark = on.** The LDR and R1 split the 9 V between them. In the dark the LDR's resistance climbs, the MOSFET's gate gets the bigger share, and past its 2 to 4 V threshold the LED lights.

**Tap = toggle.** Touch the LDR's lead and you touch the gate. The gate is insulated, so it behaves like a 1.5 nF capacitor: whatever charge a tap leaves there stays. Tap once and the lamp stays on after you let go. Tap again and it goes off.

The discovery: a gate tied to the divider should lose that charge in microseconds. A floating gate sits behind gigaohms and keeps it for seconds or longer. That is what turns a plain night lamp into a touch switch.

## Build it

| Part | Job |
| --- | --- |
| LDR (CdS photoresistor) | senses light, from a few kΩ in daylight to over 1 MΩ in the dark |
| R1 | splits the 9 V with the LDR; bigger waits for a darker room |
| N-channel MOSFET (IRFZ44N type) | the switch |
| LED + R2 | the lamp and its current limit |
| 9 V DC | bench supply or a 9 V battery |

+9 V → R1 → gate node → LDR → ground. The gate node drives the MOSFET's gate, and the LDR's free lead is the touch point. +9 V → R2 → LED → drain; source to ground.

## What's in here

| Folder | What it is |
| --- | --- |
| `public` | the site: plain HTML, CSS and JavaScript, with three.js for the model |
| `api`, `lib` | the private photo page: PIN check, uploads, storage |

The 3D model and the sliders are simulations built from datasheet values; the photos are our breadboard.

## Team

Swarit Khanang and Pushpak Rawal. First-semester Basic Electrical and Electronics Engineering mini project, December 2026.

Fonts: Bungee and IBM Plex, SIL Open Font License. 3D: three.js, MIT.
