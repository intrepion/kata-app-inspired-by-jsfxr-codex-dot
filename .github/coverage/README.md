# Kata Sound Lab authored coverage

With Node 24, run `npm ci --prefix .github/coverage`, then `npm --prefix .github/coverage run report`.
The report covers both authored TypeScript files and the preview server. It runs the shipped synth suite, drives actual UI handlers with DOM/Canvas/Web Audio stand-ins, verifies the real synth-generated WAV header, and checks ordinary loopback assets. It does not attest sound from speakers or real browser visuals.
No coverage gate or runtime change is made.
