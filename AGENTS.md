# CRAFTIFIED design rules

Whenever the website palette changes, update the pet in the same change. Use the shared theme colours for its body, outline, face, shoes and shadow. Keep the walking pet and all four expressions legible in light and dark modes on mobile and desktop.

- The pet in `assets/images/ink-pet.svg` inherits the palette through SVG use. Keep its fallback colours in sync with `assets/css/craftified.css`.
- Keep the homepage walk on the lower right half of the banner. For pop-ups, trigger a single corner peek from the opening panel with the bubbling `cf:panel-open` event. Leave controls clear and respect reduced motion.
