<p align="center">
  <a href="docs/cover-art/slam-a-winner-retro-v3.png"><img src="docs/cover-art/slam-a-winner-retro-v3.png" width="480" alt="Retro Slam-A-Winner cover with a ball dropping onto the prize wheel"></a>
</p>

<h1 align="center">Slam-A-Winner</h1>

<p align="center">Time a ball drop onto a spinning prize wheel in a browser remake of the arcade game.</p>

<p align="center"><a href="https://jaimegonzalezjr.com/games/slam/">Play in your browser</a> · <a href="#run-locally">Run locally</a> · <a href="https://portfolio.jaimegonzalezjr.com/work/slam">Portfolio</a></p>

## Index

- [Screenshots](#screenshots)
- [Overview](#overview)
- [Features](#features)
- [Tools and environment](#tools-and-environment)
- [Process](#process)
- [Run locally](#run-locally)
- [Verification](#verification)

## Screenshots

<table>
  <tr>
    <td><a href="docs/screenshots/drop-in-play.png"><img src="docs/readme/screenshots/drop-in-play.png" width="240" alt="A ball in flight above the spinning prize wheel"></a></td>
    <td><a href="docs/screenshots/scored-drop.png"><img src="docs/readme/screenshots/scored-drop.png" width="240" alt="The scoreboard after a 250-ticket win"></a></td>
    <td><a href="docs/screenshots/prize-guide-phone.png"><img src="docs/readme/screenshots/prize-guide-phone.png" width="240" alt="The wheel and payout guide at phone width"></a></td>
  </tr>
</table>

The captures show a ball in play, a 250-ticket payout, and the phone prize guide. Select any image to open the full-resolution capture.

## Overview

Slam-A-Winner is a playable 3D browser game based on my Unity project. Time your drop as the numbered pockets spin past the chute. Click or tap the cabinet, select **Drop ball**, or press **Space**. Your press advances the lift. The waiting ball rolls into the tube and falls onto the wheel.

## Features

- A belt lift with three preloaded balls, angled cleats, and support for multiple balls in play.
- Gravity, bounce, and collision from the drop tube through the rotating wheel.
- Numbered ticket pockets, two jackpot pockets, and a bonus pocket that queues two extra drops. The jackpot starts at 150 tickets, grows with ordinary drops, and resets after a win.
- Camera zoom and a **Wheel prizes** guide for reading the payouts.
- Preset and custom palettes with separate edge and ball glow. Name and save a palette with **Edit theme colors**. The browser remembers saved themes, the active selection, ticket totals, the jackpot, and the number of bonus drops won.

## Tools and environment

| Purpose | Tools |
| --- | --- |
| Application | JavaScript, HTML, CSS, Vite |
| Rendering | Babylon.js, glTF, SVG |
| Physics | Havok |
| Asset authoring | Blender and the original Unity project |
| Browser verification | Chromium and Playwright |

## Process

I created the original game and assets in Unity. For the browser port, the cabinet and wheel meshes were converted to glTF and the original drop and drain sounds were reused. The port keeps the wheel’s UV layout and draws a new SVG prize face. The artwork and scoring use one pocket table so each printed amount matches the pocket’s payout.

The belt moves balls into the chute before Havok takes over. Belt travel, the tube, and gravity determine when the ball reaches the wheel. The palette in `src/theme.js` drives the cabinet materials, floor, interface, and SVG wheel face.

The physical machine’s lift and scoring are described in the [Slam-A-Winner service manual](https://www.betsonparts.com/media/hbi/service-manuals/26/Slam-a-Winner.pdf).

The original Unity cover is archived in [cover artwork](docs/cover-art/slam-a-winner.webp).

## Run locally

Use Node.js 22.12 or newer, npm, and a browser with WebGL and WebAssembly SIMD support.

```sh
npm ci
npm run dev
```

Open the local address Vite prints. Use **Theme** to switch palettes, or enable **Sound** to hear the original cabinet effects.

## Verification

```sh
npm run build
npm run preview
```

The build writes a static bundle to `dist/`. In the preview, wait for **Ready**, drop a ball, and check the **Last drop** result and ticket total. Save a custom theme and reload to verify that the browser restores it. On a narrow screen, open **Wheel prizes** to check that the guide fits.
