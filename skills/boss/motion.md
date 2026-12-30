# Making a website move

Read this in full first. Small feedback (a button, a menu) needs only `design.md`, beside this file. The page's words, links, colours and typeface stay the owner's. A finished design keeps its arrangement too: at rest it looks exactly as before, at every width, so move what is already there, and where section 3 asks for another layout, a sticky scene or a part that never stops, the design wins; the report names what you would rearrange. A plain page does not: movement on a bare page looks like stickers, so read `design.md` in full and arrange the whole page again. Adding pictures worth moving is part of the job.

## 1. Find what moves

1. List five things that really move, change or happen in this business: a tool at work, a material changing, light over the day, a hand's gesture, a queue. Not its logo, not a symbol of its trade.
2. Write three ideas for one lead moment, a line each: what the visitor sees first, what changes, what it is like at the end. Drop any that would fit another business of the same trade: the trade's symbol coming to life, a turning globe, floating shapes, drifting dots.
3. The one you keep takes a time, a number or an act from the owner's own words and makes it come true. Nothing to draw (advice, insurance)? Take the customer's trouble as it lies on their desk or screen, a letter, a bill, a calendar, and put it right; or make the page's own words and numbers the objects, huge, then cut, counted, sorted or stamped.

## 2. Pick the lightest thing that can do it

| The idea needs | Use |
|---|---|
| words, shapes, photos that move, turn, uncover, or change between a few states | the page's own CSS, a class for each state, and `element.animate()` for a sequence |
| a picture that follows the scroll | CSS `animation-timeline` inside `@supports`, or a small script with one `requestAnimationFrame`; the finished picture for everyone else |
| a long sequence with many parts, or shapes that become other shapes | the library the project already has; else GSAP (free, 28 kB) |
| many small things moving together (grains, drops, sheets), or a drawing made again for every picture | one `<canvas>`, 2D, no library |
| a real object with depth that the visitor can turn | Three.js (about 200 kB), loaded after the page is readable |
| something that must look real | a silent film that loops, section 5 |

A new library: name it, its size and why the row above could not do it.

A drawn object needs the care of a real drawing: true proportions, one light for the whole page, a light and a dark side, a small dark shadow where it touches and a wide soft one, tinted like the ground, and the marks the real one carries (a train ticket shows a place, a date and a seat you can read, a chart its numbers, never grey bars; made-up words on a prop are not claims about the owner). Things move the way the real ones do: their weight, their speed, what holds them, where they fall; solid things never pass through each other. Check the picture against the trade's own rules, which the owner's customers know: the side of the road, the order of the work, no bad line left unmarked.

## 3. Direct it

- **The first screen is the stage.** The lead is not a picture in a box beside the words. Its scene runs to the window's edges, its light and colour change the whole screen, slowly, and the words stand in a calm part that nothing crosses. Its main object is at least half the screen high, its details readable from a chair. On a phone the words come first and shorter in height, and the end of the story still fits on that first screen. All else is quieter and shorter. No same fade up on every block.
- **Whole from the first frame.** The headline, its line and the button are there at once, not word by word, and nothing ever passes over them. The scene is there too in its starting state, large, never an empty half, and changes within half a second.
- **Give it a turn.** It builds, one piece goes differently (it fits nowhere, it comes late), it is put right, a short stillness, an end that lands. Things that only arrive are a list, not a story.
- **It carries on down the page.** The same objects, light and line go on, changed by each section. Steps are told best by one large scene that stays in view (`position: sticky` in a tall parent) while each step changes it, not by a row of small pictures. The picture shows what the words beside it say at that moment. On a phone the scene sits at the top, at most half the screen, the words pass below it and never under it, and a menu link lands clear of it. Between two steps the same pieces travel to their new places: nothing swaps by fading or shows half transparent over something else. A picture smaller than 120 wide is decoration, unless it is one of many that act together: make it large or leave it out. No narrow column beside an empty half. The last section ends the story.
- **It never goes dead.** When the lead ends, one small part keeps living, slowly: steam, a clock's hand. Where it suits the idea, the visitor can do the job by hand: drag, press or point, with a finger on a phone, a real button for the keyboard.
- **Time.** An arrival 400 to 900 ms, a lead moment 2 to 5 s with its ending, a slow background 8 s or more for one round. Each part starts before the last has ended. Heavy things start slowly and settle, light ones start fast; nothing real moves at one even speed.
- **Scroll belongs to the visitor.** Never slow it, steal it or lock it. What has a before and an after follows the scroll, back too; what is an event (a stamp, a tick) plays once. A scene that stays in view lasts half a screen to one screen for each step, the step's words beside it, with no empty stretch at any width.

## 4. It must also work when nothing moves

- The page is written finished. Only a script or a rule that knows movement is allowed puts things in their starting place. Scripts off, an old browser, a print: every word and picture is there. A canvas has its finished picture as an image file under it, in the same place. So that the finished picture does not flash first, a short script in the `<head>` marks the page as moving, and unmarks it if nothing has started after two seconds.
- What starts when it comes into view also counts as seen when the visitor jumps past it: compare its place with the window on every scroll, and finish it.
- `prefers-reduced-motion: reduce`: show the best still picture, complete; a scene with steps becomes one still picture beside each step's words. Check it in scripts, canvas and film too.
- Anything that goes on by itself for more than 5 seconds has one small pause button in a corner of its scene, drawn like the page, whole on the screen, never on top of words, that works by keyboard. Nothing flashes more than three times a second. Stop what is off screen.
- Move only `transform`, `opacity`, `clip-path` and drawn lines, so nothing on the page jumps (a marker's sweep over text may move `background-size`; in SVG with `transform-box: fill-box` and an origin; a camera may move an SVG `viewBox`). A starting place must not widen the page. Hold the space of a picture before it loads. Biggest picture visible within 2.5 s on a phone.
- On a phone, make the scene lighter as well as narrower. No meaning may depend on hover.

## 5. A film that loops

5 to 10 seconds, no sound, one camera, one slow change, calm where the words sit. The last picture is the one just before the first; fade the end of filmed material into its start. `<video autoplay muted loop playsinline poster="…" width="…" height="…">`, loaded only when it comes near: WebM first, then MP4 (H.264), 2 MB or less each, and a sharp poster that stands alone, because some phones never start the film. Words on it keep 4.5 to 1 at its brightest and darkest.

## 6. Look at it moving

At 1440, at 390 and once at 360x700, take a strip: a picture every quarter second for six seconds, then one every quarter screen of scrolling and one in the middle of every change. Open the first, the last and the doubtful ones full size.

1. Hide the name and the headline: does the strip still show what this business does, unless the word is the lead?
2. Would you hang the finished picture on a wall? Can you read the marks on its objects?
3. Is any frame empty, half empty, broken or see-through? Is any word covered or unreadable, even once? Two neighbours the same in the first six seconds: the page is dead there.
4. Does every picture agree with the words beside it, and with how the trade really works?
5. Reduced motion, scripts off, 390 wide, keyboard only, pause: is everything there, with no sideways scroll?
6. Scroll fast to the bottom and back: is anything missing or stuck half way?
7. What is the weakest second? Fix it, then look at the strip again. At least three rounds.

Report under DEVIATIONS: the lead moment, the two ideas you dropped, what you added to the page or rearranged, any library and its size, and what question 7 turned up.
