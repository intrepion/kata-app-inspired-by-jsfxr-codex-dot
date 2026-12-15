# Kata Sound Lab authored coverage

With Node 24, run `npm ci --prefix .github/coverage`, then `npm --prefix .github/coverage run report`.
The report covers both authored TypeScript files and the preview server. It runs the shipped synth suite, drives actual UI handlers with DOM/Canvas/Web Audio stand-ins, verifies the real synth-generated WAV header, and checks ordinary loopback assets. It does not attest sound from speakers or real browser visuals.
No coverage gate or runtime change is made.

Set `SOUND_LAB_COVERAGE_DETAILS` to a writable file path to export detailed
coverage counters. Five defensive branches stay in the denominator: imported
waveforms are normalized to the same set as the built radio buttons; Undo and
Redo are disabled when their corresponding stacks are empty; the startup
storage flag only becomes false when a later save fails (which is tested);
and the HTTP server repeats containment after rejecting dot-leading path
components and alternate separators.
