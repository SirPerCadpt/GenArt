# Sketch to-do list

Ideas for new sketches, in the order to build them. Each one draws in its own way, so it's a new sketch rather than a preset. Effort and speed risk are estimates until a sketch is built and tested.

When you start a sketch, use the `genart-new-sketch` skill. Tick it off only when it's built, added to the landing page and README, and checked with `genart-verify`. If you add or drop an idea, update this list.

## Next

- [x] **1. Oil paint:** paints large strokes first, then smaller ones where detail is missing. [Curved strokes](https://mrl.cs.nyu.edu/publications/painterly98/) follow the edges in the image. Code: `sketches/oil-paint/`.
- [ ] **2. Marbling:** treats the image as floating paint, then distorts it with [drops and combs](https://people.csail.mit.edu/jaffer/Marbling/Mathematics). Calculate each frame from the original image, so it doesn't get blurrier each time. Effort: low to medium. Speed risk: low.
- [ ] **3. Slime mould:** particles follow and leave trails, forming [vein-like networks](https://link.springer.com/book/10.1007/978-3-319-16823-4). The image attracts them and colours their trails. Limit the number of particles and the trail map size. Effort: medium. Speed risk: medium.
- [ ] **4. Engraving:** draws [evenly spaced lines](https://www.cg.tuwien.ac.at/courses/Visualisierung1/2015W/exercises/Streamlines_Jobard&Lefer.pdf) along the image's shapes, with thicker lines in dark areas. Effort: medium.
- [ ] **5. Reaction–diffusion:** grows spots, stripes and coral-like patterns, which [vary across the image](https://karlsims.com/rd.html) with its brightness. Effort: medium. Speed risk: high.

## Later: painting and drawing styles

- [ ] **Watercolour:** builds up colour from many [nearly transparent, uneven shapes](https://www.tylerxhobbs.com/words/a-guide-to-simulating-watercolor-paint-with-generative-art). Try this before [full watercolour physics](https://grail.cs.washington.edu/projects/watercolor/). Effort: medium.
- [ ] **Pointillism:** places dots of separate colours that blend by eye, inspired by [research into Seurat's colours](https://ir.lib.nycu.edu.tw/bitstream/11536/22313/1/000321946800017.pdf). Effort: low.
- [ ] **Stippling:** moves dots until their spacing matches [light and dark areas](https://www.cs.ubc.ca/labs/imager/tr/2002/secord2002b/secord.2002b.pdf). It could also join them into [one continuous line](https://cs.uwaterloo.ca/~csk/other/tsp/). Effort: medium, or high with the line.
- [ ] **Mosaic:** lays coloured tiles that [follow edges in the image](https://history.siggraph.org/?p=116956). Effort: medium to high.
- [ ] **String art:** winds one thread between pins, [choosing each line](https://archive.bridgesmathart.org/2022/bridges2022-63.html) to match the image. Effort: medium.

## Later: physical and natural models

- [ ] **Ink in water:** moves the image's colours through a [simulated fluid](https://www-pt.autodesk.com/research/publications/real-time-fluid-dynamics). Effort: high. Speed risk: high.
- [ ] **Electric dots:** dots [push each other apart](https://www.mia.uni-saarland.de/Research/Electrostatic_Halftoning/model.shtml) while dark areas pull them in. It needs a faster approximation, not a check of every pair. Effort: medium to high. Speed risk: high.
- [ ] **Branching growth:** grows [veins or roots](https://jasonwebb.github.io/2d-space-colonization-experiments) towards points placed in dark areas. Effort: medium. Speed risk: medium.
- [ ] **Vibrating sand:** sand gathers along the still lines of a [vibrating plate](https://github.com/luciopaiva/chladni), coloured by the image. Effort: low. Speed risk: low.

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
- If two sketches need the same code, move it to `shared/`. For example, Engraving and Mosaic could both use Oil paint's edge directions.
- Check whether these US patents are still active before using their methods commercially: [painting](https://patents.google.com/patent/US6011536) and [watercolour](https://patents.google.com/patent/US6198489).
