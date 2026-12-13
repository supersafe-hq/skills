---
name: ui-motion
description: Opinionated UI motion and interaction standard. Use when adding or changing animation, transitions, hover or press states, gestures, or any UI that moves in a web or product app.
---

# UI motion

A strict motion standard for websites and product UI. Follow it on UI that is new or that a change touches. Existing UI that breaks a rule stays until a change touches it or the repo brings it in line. Marketing and brand pieces (for example, character or wordmark hero motion like [supersafe.com/press/motion](https://supersafe.com/press/motion)) may use longer entrance motion. Interactive UI chrome (buttons, menus, tooltips, dialogs, drawers, toasts) follows the rules below.

## 1. Animate with a job, and skip what repeats

1. Every animation must have one job: feedback, spatial context, a state change, or delight. If it has no job, do not ship it. Delight is a small moment of joy, and it follows every rule here so it never becomes overwhelming or tiresome:
   - It marks a rare moment, such as a save, a finished task, a first time, or an anniversary. Never a high-frequency or keyboard-triggered action (rules 2 and 3).
   - It plays once per moment. No ambient loops.
   - It uses the easing tokens, the 300ms cap for interactive UI, and the reduced-motion handling, and starts no smaller than `scale(0.95)`.
2. Frequency decides motion. A person may trigger these 100 or more times a day, so they do not animate: the command palette, rail and sidebar toggles, tab switches, and any open or close done with a keyboard shortcut.
3. A surface opened or closed by a key (a shortcut, Escape) appears and disappears with no motion.

## 2. Easing

4. Never use ease-in for UI.
5. Use ease-out for elements that enter or exit the screen.
6. Use ease-in-out only for elements already on screen that move or morph.
7. Use a strong curve. Define these CSS tokens once in the repo's base styles, and do not ship an ease-in token. Where the repo has no tokens yet, use the values below.

```css
--ease-out: cubic-bezier(0.23, 1, 0.32, 1);
--ease-in-out: cubic-bezier(0.45, 0, 0.55, 1);
```

## 3. Keep UI under 300ms

8. Interactive UI must finish in 300ms or less.
9. Brand or marketing hero motion may exceed 300ms only when it is not interactive UI. Product buttons, menus, and overlays do not get this exception.
10. A faster-spinning loader makes a wait feel shorter. Prefer a quicker spin over a slower one.
11. Delay the first tooltip by 400-600ms. While the pointer moves from that tooltip to an adjacent one, the next tooltip opens with 0ms delay.

Duration tokens:

| Use | Duration |
| --- | --- |
| Button press | 100-160ms |
| Tooltip | 125-200ms |
| First tooltip delay | 400-600ms, then 0ms for an adjacent one |
| Dropdown or popover | 150-250ms |
| Hard cap for interactive UI | 300ms |
| Brand or marketing hero motion | May exceed 300ms only when it is not interactive UI |

## 4. Real-world physics

12. Never animate from `scale(0)`. Start at `scale(0.95)` or larger.
13. On button `:active`, use `scale(0.97)`.
14. Scale popovers from their trigger with `transform-origin`. Keep modals centered.
15. When two elements of different shapes crossfade in place, like an icon swap or a label change, add a 2px blur.

## 5. Interruptible gestures

16. For an interruptible state change (open, close, drag, toggle), use CSS transitions or springs, not `@keyframes`. Keyframes restart from zero if they are interrupted mid-flight. Keyframes are allowed for loops and for a one-shot entrance that cannot be interrupted.
17. Springs must keep velocity when a drag reverses or Escape is pressed mid-motion.
18. Dismiss a drawer when flick velocity is greater than 0.11 px/ms (pixels traveled divided by milliseconds), or when the drag passes 40% of the drawer's travel. Apply friction past the boundary.
19. Capture pointer events on drag and ignore extra touch points.

## 6. Never drop frames

20. Move and resize with `transform`, and fade with `opacity`. Never animate layout properties (`width`, `height`, `top`, `left`, `margin`, `padding`). `color`, `background-color`, `border-color`, and `box-shadow` may fade on hover, focus, or a state change, in 150ms or less.
21. Never update a parent CSS variable during a drag.
22. Prefer CSS transitions and animations that can run off the main thread.

## 7. Edge cases

23. Wrap hover effects in `@media (hover: hover) and (pointer: fine)` so they do not stick on touch screens.
24. Honor `prefers-reduced-motion: reduce` by cutting spatial travel and keeping a clear fade.
25. Pause timers on hidden tabs. Bridge visual gaps between stacked toasts.

## 8. Great defaults

26. Most builders never tweak config, so defaults must ship sharp.
27. Mount a toaster once and let any code call `toast()` without hooks.
28. Test motion at 2x to 5x slow motion in DevTools. A person reviews it again the next day.

## Pre-ship checklist

Run this before shipping any UI or motion change:

- The motion has a job: feedback, spatial context, state change, or delight.
- A delight marks a rare moment, plays once, does not loop, and stays within the duration, easing, and reduced-motion rules.
- The command palette, rail and sidebar toggles, tab switches, and any open or close done with a keyboard shortcut have no animation.
- A surface opened or closed by a key appears and disappears with no motion.
- Easing is ease-out for enter and exit, ease-in-out only for on-screen morphs, and never ease-in.
- The `--ease-out` and `--ease-in-out` tokens (or their values, where the repo has no tokens yet) are used. There is no ease-in token.
- Duration is within the token table, and interactive UI is at or under 300ms.
- Nothing enters from `scale(0)`. Buttons press to `scale(0.97)`. Popovers scale from their trigger. Modals stay centered.
- Interruptible state changes use transitions or springs, not `@keyframes`. Loops and a one-shot entrance that cannot be interrupted may use keyframes.
- A drawer dismisses above 0.11 px/ms or past 40% of its travel, and the gesture keeps velocity.
- Movement and size use `transform`, and fades use `opacity`. No layout property is animated. Colour, background, border, and shadow fades take 150ms or less. No parent CSS variable is updated during a drag.
- Hover is wrapped in `@media (hover: hover) and (pointer: fine)`.
- `prefers-reduced-motion` cuts spatial travel and keeps a fade.
- Toasts pause on hidden tabs. Stacked toasts have no visual gap.
- Motion was reviewed at 2x to 5x slow motion. A person reviews it again the next day.
