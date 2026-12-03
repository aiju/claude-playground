# splat-fox-runner

狐火 (きつねび), "Foxfire Run": a small endless runner. A white fox runs up a mountain path at night through a tunnel of torii gates, collecting blue foxfire. Every three flames grow a tail, up to nine, and the tails are the light: the more you have, the more of the path you can see. Hitting a stone lantern, an offering box or the straw rope costs a tail, and losing the last one ends the run.

## Controls

- `←` `→` (or `A` `D`): change lane
- `↑`, `W` or `Space`: jump
- Touch: tap the left, right or middle of the picture

## How it is drawn

It uses the same idea as [splat-pixel-temple](../splat-pixel-temple), with its own copy of the code. Nothing is a sprite. Each frame about 7,500 anisotropic 3D Gaussians are stamped from a handful of prebuilt models (gate, cedar, lantern, box, rope, ground tile; trees and paving have a cheaper copy for the distance). Long shapes such as gate pillars and beams are runs of stretched splats that overlap far enough for the outline to come out straight. The splats are then lit by point lights (the fox, the flames, the lanterns), fogged, projected to 2D ellipses, blended back to front at 256×160, and snapped to a 40-colour palette with Bayer dithering. The winding, rolling path is a bend applied in camera space; the world itself is a straight line.

## Running it

Open `index.html` in a browser. It is a single file with no dependencies and no build step. (It has no `<!doctype>` or `<html>` wrapper because it is also published as a Claude artifact, which adds its own.) The best distance is kept in `localStorage`.
