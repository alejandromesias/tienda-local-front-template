# Animation guidelines

Rules of thumb for any animation in the store. What moves today is in [motion.md](motion.md). Numbers are starting points: the judge is a real phone.

## Get the feel right

- Start from a reference and take its real values (duration, curve, distance, delay, what moves together). Then tune.
- Change little per round, and give before and after numbers.
- Try it on a real phone before polishing or reviewing. Tests show that it works, not how it feels.
- Make the first try visible. A change too small to notice reads as nothing or as a glitch.

## What to move

- Give each animation a job: show what arrived, where something went, or that a tap was heard.
- The more often it is seen, the less it moves.
- Move blocks, not items: a heading, then its whole grid. Move the card, not only what is in it.
- One rhythm on every page: the first block at once, the rest 100 ms later.
- Keep the frame still: header, footer, breadcrumbs, anything with its own motion, and controls used again and again.

## Values

| Choice | Rule of thumb | The reveal |
| --- | --- | --- |
| Size change | The bigger the thing, the smaller the change | From 90% |
| Fade | Never from invisible: the page looks empty and slow | From 35% |
| Duration | Feedback 100 to 200 ms; menus and drawers 200 to 500 ms; large reveals 600 to 900 ms | 700 ms |
| Curve | Ease out for things that arrive; never ease in | `--ease-grow-scroll` |
| Origin | The middle, so no empty edge opens; a tall block from its part on screen | `50% min(50%, 30vh)` |

## Press feedback

- Answer at once and ease back: shrink with no transition, return in about 200 ms.
- The bigger the thing, the less it shrinks. A text link with no shape dims instead.
- A card answers to its own link only; a button inside it answers for itself.
- Use `scale`, so a hover lift on `translate` still works.

## The first screen

- No pause before the first move: it reads as a freeze.
- Start softly, so the move is not spent while the page is still loading.
- Use CSS only: a script starts after the page is drawn, so things would jump back.
- Watch what arrives late, such as a web font or a photo that lands mid-move.

## On scroll

- Start once the block is well inside the screen, with a fallback delay for a slow scroll.
- Animate once. What a jump has passed is just there.
- A link to a place on the page must land right: show that block at full size first.

## Motion that follows the scroll

- Prefer two states with one animation between them to many in-between positions.
- Decide ahead by the scroll speed, and shorten the change the faster the scroll.
- Animate only `transform`, `scale` and `opacity`, never size or position.

## Tools

CSS for moves known in advance. A motion library only for what CSS does poorly: dragging, interruptible springs, long linked sequences. This project has none.

## Never break the page

- Content never depends on a script to show. With reduced motion, print or no scripts it is simply there.
- With reduced motion, remove movement.
- Buttons and links work during the animation.

## Testing

A test that measures the page waits for the animation to end. To check a move, pause the animations at a set time and take screenshots.
