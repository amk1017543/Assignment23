Tech constraints:
- Use plain HTML + CSS + JavaScript (no frameworks) so it’s easy to deploy.
- Everything should run in the browser with no backend.
- Use the Web Audio API (AudioContext + OscillatorNode + GainNode) to generate sound (no external audio files).
- Create a clean, responsive UI that works on desktop and mobile.

Core features:
1) Render a three-octave piano keyboard (C3 to B5) with white and black keys laid out like a real piano.
2) Mouse interaction:
   - Click/tap a key to play the note while pressed.
   - Release to stop the note.
   - Support click-and-drag across keys to play glissando (change note as the pointer moves).
3) Visual feedback:
   - Highlight a key while it is sounding.
   - Add subtle animation/press effect.
4) Controls (“bells & whistles” but still simple):
   - Volume slider (0–100%).
   - Waveform selector (sine, square, triangle, sawtooth).
   - Sustain toggle: when ON, a note continues for ~1 second after release with a gentle fade; when OFF, stop immediately.
   - “Show note names” toggle (C, C#, D, etc) on the keys.
5) Accessibility:
   - Keys should be focusable and playable with Enter/Space when focused.
   - Provide ARIA labels for keys like “C4 key”.

Implementation details:
- Create a data structure for notes: label, frequency, whether black/white, and position.
- Map notes to frequencies for C3–B5 (36 semitones). Use A4=440Hz and calculate others OR hardcode the 12 frequencies.
- Use a single AudioContext that starts on first user interaction.
- For each active note, create an oscillator + gain node, ramp gain up quickly to avoid clicks, ramp down on release.
- Ensure only one note plays at a time (monophonic) to keep it simple. When dragging, stop the previous note and start the new one.

Project structure:
- index.html
- style.css
- script.js

Nice-to-have:
- A small header title (“Mini Piano”) and a short instruction line (“Click or drag across the keys to play”).
- A footer area where the currently playing note name is shown.
- Make the layout look polished with spacing, shadows, and correct key sizes.

Deliverables:
- Provide the full code for index.html, style.css, and script.js.
- Include clear instructions to run
- Ensure there are no console errors.
