# Frameplumb

Frameplumb is a free, offline **gallery wall planner and picture-hanging calculator**. Arrange frames on a wall elevation, enter the actual positions of their hanging hardware, then switch to a blueprint that turns each hook into a labeled mark to measure from the wall’s left edge and up from the floor.

![Frameplumb wall study with four art prints and layout controls](assets/wall-study.jpg)

## Try it in one minute

1. [Open the HTML file on GitHub](dist/Frameplumb.html), choose **Download raw file**, then open the downloaded file in your browser. No installation, server, or account is needed.
2. Try the example, or choose **Blank plan** and enter your wall and frame dimensions. Drag frames into place, use the arrow buttons to nudge, or enter an exact top-left position.
3. Open **Hanging point offsets** for each frame. Enter where the hardware sits, measured from that frame’s left edge and down from its top. One or two points per frame are supported, including hooks at different heights.
4. Switch to **Hanging marks**. Read the marked positions or select **Download mark list** for a CSV. Choose **Hook templates** for an actual-size one-frame paper guide. The browser’s regular Print command still prints the mark list. **Save plan** makes an editable JSON file you can reopen later.

The plan stays in this browser tab until you save it. Reloading starts the example again. Plans and reports are ordinary files on your own machine.

## Example: two hooks, five marks

The 3,600 × 2,400 mm sample wall has four frames and five hooks. The **Blue Hour** frame begins 1,360 mm from the left and 570 mm down from the top. Its first hook sits 120 mm from the frame’s left and 105 mm down from its top.

| Mark | Frame | From wall left | Above floor |
| --- | --- | ---: | ---: |
| 1 | Orbit Study | 1,010 mm | 1,610 mm |
| **2A** | **Blue Hour** | **1,480 mm** | **1,725 mm** |
| **2B** | **Blue Hour** | **1,990 mm** | **1,705 mm** |
| 3 | Field Notes | 2,470 mm | 1,685 mm |
| 4 | Terrace | 2,470 mm | 1,155 mm |

The CSV also includes the alternative vertical measurement from the top of the wall. If frames overlap, a frame crosses the wall edge, or hanging points are invalid, Frameplumb shows what needs fixing and stops the mark-list download. Frame edges may touch: allow whatever visible spacing you prefer.

![The same Frameplumb wall in hanging mode, with numbered crosshairs and a mark list](assets/hanging-marks.jpg)

## Print an actual-size hook template

A coordinate list is useful for placing the first hook; a paper template transfers the spacing to the second. Choose **Hanging marks → Hook templates**, pick the frame and A4 or US Letter, and use **Print / Save PDF**. The app chooses the orientation with the fewest sheets and keeps the exact frame geometry, including different hook heights. The Blue Hour example prints on **two landscape A4 sheets**: **2B is 510 mm right of and 20 mm below 2A**, not on the same level.

1. In print preview, match the indicated paper and orientation. Use **100% / Actual size**, no headers or footers, and no Fit to page. Measure the printed **100 mm check line** with a ruler. Do not transfer any marks from a scaled print.
2. If the template spans several sheets, overlap and align the matching labeled diamonds (two per seam). Trim the surplus edge on one sheet or hold the sheets against a light to match both targets, then tape the join.
3. Measure the first hook’s wall coordinates, put its printed crosshair on that point, and level the dashed line. Check the physical hardware and wall before marking or drilling.

The screen diagram is not to scale. Templates are capped at 12 sheets; for a wider span use the coordinate list. The selected display unit changes labels, not the template’s physical dimensions. The template is not a full frame outline or a recommendation for fasteners, safe drill locations or permitted loads. Try one sheet on your printer first.

## Measurement boundaries

- Supports up to 36 axis-aligned rectangular frames in one rectangular wall elevation, in millimetres or decimal inches. Calculations use integer tenths of a millimetre to avoid drift when switching units.
- Measure real hardware, not the front image. For a wire, measure with it pulled taut under the intended hanging arrangement. Recheck marks using paper outlines before drilling.
- This is a geometry aid, not a stud finder, load/anchor calculator, or wall inspection. It does not account for outlets, trim, doors, wall irregularities, or rotated frames.
- The single HTML has no requests, analytics, dependencies, or storage permissions at runtime. All preview artwork is original, inline SVG.

## Build and test

Run from the repository root with Node.js:

```sh
npm run build
npm test
```

For the offline browser suite, run `npm ci`, `npx playwright install chromium`, then `npm run test:browser`. Set `CHROMIUM_BIN` to use an existing Chromium executable, or pass the path of a downloaded HTML to the test script. The tests open a copy over `file://` with the browser offline and check real downloads, plan import, keyboard controls, pointers, narrow layouts, and accessibility.

The template suite also prints real Chromium PDFs and uses PyMuPDF to check media boxes, the 100 mm ruler, actual crosshair offsets and matching seams. After installing PyMuPDF in the Python environment you use for tests, run:

```sh
npm run test:templates
```

The paper transfer was checked in Chromium PDF output, not on a physical printer.

## Share

> Frameplumb turns a gallery wall into an exact hanging plan. Arrange frames, enter the hook positions, and print or save the marks. One HTML file, fully offline.
