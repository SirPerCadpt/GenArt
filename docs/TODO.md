# Sketch to-do list

Ideas for new sketches, in the order to build them. Each one draws in its own way, so it's a new sketch rather than a preset. Effort and speed risk are estimates until a sketch is built and tested.

When you start a sketch, use the `genart-new-sketch` skill. Tick it off only when it's built, added to the landing page and README, and checked with `genart-verify`. If you add or drop an idea, update this list.

## Built first

- [x] **1. Oil paint:** paints large strokes first, then smaller ones where detail is missing. [Curved strokes](https://mrl.cs.nyu.edu/publications/painterly98/) follow the edges in the image. Code: `sketches/oil-paint/`.
- [x] **2. Marbling:** treats the image as floating paint, then distorts it with [drops, waves and combs](https://people.csail.mit.edu/jaffer/Marbling/Mathematics), plus simpler swirls. Each frame starts from the original image, so it doesn't get blurrier each time. Code: `sketches/marbling/`.
- [x] **3. Slime mould:** particles follow and leave trails, forming [vein-like networks](https://arxiv.org/abs/1503.06579). The image attracts them and shows through their trails. Code: `sketches/slime-mould/`.
- [x] **4. Engraving:** draws [evenly spaced lines](https://www.cg.tuwien.ac.at/courses/Visualisierung1/2015W/exercises/Streamlines_Jobard&Lefer.pdf) along the image's shapes, with thicker lines in dark or light areas. Code: `sketches/engraving/`.
- [x] **5. Reaction–diffusion:** grows spots, stripes and coral-like patterns, which [vary across the image](https://karlsims.com/rd.html) with its brightness. Code: `sketches/reaction-diffusion/`.

## Painting and drawing styles

- [x] **Watercolour:** builds up colour from many [nearly transparent, uneven shapes](https://www.tylerxhobbs.com/words/a-guide-to-simulating-watercolor-paint-with-generative-art). Try this before [full watercolour physics](https://grail.cs.washington.edu/projects/watercolor/). Code: `sketches/watercolour/`.
- [x] **Pointillism:** places dots of separate colours that blend by eye, inspired by [research into Seurat's colours](https://ir.lib.nycu.edu.tw/bitstream/11536/22313/1/000321946800017.pdf). Code: `sketches/pointillism/`.
- [x] **Stippling:** moves dots until their spacing matches [light and dark areas](https://www.cs.ubc.ca/labs/imager/tr/2002/secord2002b/secord.2002b.pdf). It could also join them into [one continuous line](https://cs.uwaterloo.ca/~csk/other/tsp/). Code: `sketches/stippling/`.
- [x] **Mosaic:** lays coloured tiles that [follow edges in the image](https://history.siggraph.org/?p=116956). It reuses Engraving's evenly spaced lines. Code: `sketches/mosaic/`.
- [x] **String art:** winds one thread between pins, [choosing each line](https://archive.bridgesmathart.org/2022/bridges2022-63.html) to match the image. Code: `sketches/string-art/`.

## Physical and natural models

- [x] **Ink in water:** moves the image's colours through a [simulated fluid](https://www-pt.autodesk.com/research/publications/real-time-fluid-dynamics). Code: `sketches/ink-in-water/`.
- [x] **Electric dots:** dots [push each other apart](https://www.mia.uni-saarland.de/Research/Electrostatic_Halftoning/model.shtml) while dark areas pull them in. It needs a faster approximation, not a check of every pair. It compares a blurred grid instead of every pair of dots. Code: `sketches/electric-dots/`.
- [x] **Branching growth:** grows [veins or roots](https://jasonwebb.github.io/2d-space-colonization-experiments) towards points placed in dark areas. Code: `sketches/branching-growth/`.
- [x] **Vibrating sand:** sand gathers along the still lines of a [vibrating plate](https://github.com/luciopaiva/chladni), coloured by the image. Code: `sketches/vibrating-sand/`.

## Next: mathematics and physics

In the order to build them. These are ideas from research, not tested designs.

- [ ] **1. Stained glass and low poly:** places points where the image has detail, then splits it into [Voronoi cells or Delaunay triangles](https://cjqian.github.io/docs/tri_iw_paper.pdf), each filled with its average colour. Voronoi cells with dark outlines look like [stained glass](https://drops.dagstuhl.de/storage/00lipics/lipics-vol293-socg2024/LIPIcs.SoCG.2024.91/LIPIcs.SoCG.2024.91.pdf). It can reuse Stippling's dot spreading, and find cells with a grid, as Stippling does. Effort: medium.
- [ ] **2. Fourier epicycles:** traces the image's edges as one closed line, then redraws it with [rotating circles](https://jaskamalkainth.github.io/blog_posts/experiments/fourier-epicycles/index.html) from a Fourier transform. More circles add more detail, which suits video. It can reuse Stippling's single line through points placed on edges. Effort: medium.
- [ ] **3. 3D relief:** turns brightness into height, then reduces the surface to fewer points where it's flat, following [Garland and Heckbert's height-field method](https://github.com/mnmly/hmm). It draws a turning wireframe or shaded triangles with simple 3D maths on the normal canvas. Also try a simpler ridge-line view, with stacked lines raised by brightness. Effort: medium to high.
- [ ] **4. Laplace fill (diffusion curves):** keeps the colours only along the image's edges, then fills everything in between by solving [Laplace's equation](https://www.cg.tuwien.ac.at/research/publications/2009/jeschke-09-solver/jeschke-09-solver-paper.pdf). This gives smooth, poster-like shading. The video shows the colours spreading out. Effort: medium.
- [ ] **5. Fourier frequencies:** rebuilds the image from its [2D Fourier transform](https://en.wikipedia.org/wiki/Fourier_transform), adding frequencies from the smoothest to the finest. Presets could keep only the strongest frequencies, or swap the image's phase and strength. It needs a small FFT in `shared/`, which Schrödinger waves can reuse. Effort: medium.
- [ ] **6. Schrödinger waves:** fires quantum wave packets at a landscape made from the image's brightness, using the [split-step Fourier method](https://en.wikipedia.org/wiki/Split-step_method). It shows where the waves are likely to be, coloured by their phase, so the image appears through interference. Edges need [absorbing borders](https://arxiv.org/pdf/physics/0607120), because waves otherwise wrap around. Effort: high. Speed risk: high.
- [ ] **7. Magnetic spins (Ising model):** each pixel is a tiny magnet that flips up or down. The image sets a local pull, and cooling slowly makes it appear from noise. It's a physical way of dithering. Effort: low to medium.
- [ ] **8. Wave interference:** drops ripple sources on bright points and simulates the 2D wave equation. Overlapping ripples form interference patterns coloured by the image. Effort: medium.
- [ ] **9. Harmonograph:** draws with [swinging pendulums](https://jnevins.com/harmonograph.html), like a Victorian drawing machine. The pen presses harder in dark areas. Effort: low.
- [ ] **10. Space-filling curve:** draws the image with one Hilbert curve that's more detailed where the image is dark. Effort: low.

## Maybe

These need a closer look before they join the list:

- **Crystal growth:** particles wander until they stick to a [growing cluster](https://paulbourke.net/fractals/dla/). This isn't the same method as Branching growth.
- **Folded lines:** lines grow into [coral-like folds](https://medium.com/@jason.webb/2d-differential-growth-in-js-1843fd51b0ce).
- **Smooth oil-paint filter:** [smooths colours but keeps edges sharp](https://diglib.eg.org/items/4cdcfa3c-afe3-4fd8-acaf-dbccce2ff216). It doesn't paint separate strokes, so its video may be less interesting.

## Check before building

- Read the original source and check its formulas. Most of these notes come from search summaries, not the full papers.
- Write the code from scratch. Check the licence before reusing any linked code.
- Give every simulation a fixed number of steps. Time limits must not change the result.
- Test a 4096 px image early, especially if the speed risk is high. If you draw at a lower resolution, check that fine patterns still look sharp.
- If two sketches need the same code, move it to `shared/`. For example, Stained glass and Fourier epicycles could share Stippling's dot spreading and single line, and Fourier frequencies and Schrödinger waves could share an FFT.
- Check whether these US patents are still active before using their methods commercially: [painting](https://patents.google.com/patent/US6011536) and [watercolour](https://patents.google.com/patent/US6198489).
