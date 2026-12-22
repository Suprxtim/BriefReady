# Landing-page scroll reveals

One Intersection Observer progressively enhances marked landing-page elements.
Below-fold content fades in and rises 14px over 440ms once. The workflow cards
and principle rows use 80ms stagger steps (160ms maximum); the interactive
preview's review panel follows its request panel by 80ms.

The page keeps native scrolling. There are no wheel/touch handlers, scroll
position changes, sticky scenes, animation dependencies or workspace animations.
Content starts visible. Already-visible or above-viewport elements are never
hidden. Browsers without Intersection Observer retain visible content.

Reduced motion disables reveals in JavaScript and CSS. Turning it on while the
page is open immediately shows pending elements and disconnects the observer.
Keyboard focus also reveals an element immediately, without waiting for motion.
Observers and listeners are removed when the landing page unmounts.

Verification: all 26 frontend tests pass, including one-time observer behavior,
focus visibility, changing motion preference, missing observer fallback and
cleanup. TypeScript and production build pass. Vite reports a 501.07 kB minified
main chunk (156.67 kB gzip), just above its 500 kB advisory threshold; bundle
splitting remains separate follow-up work. No new packages were added.

The DOM tests simulate intersection events; actual animation timing and visual
appearance still need a browser check. Native browser access was previously
unavailable in this session. No push or deployment is part of this change.
