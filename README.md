# Whack-a-Mole

A VR whack-a-mole game built with [IWSDK](https://iwsdk.dev) (Immersive Web
SDK) 1.3.0-rc.0, from the `arcade-targets` starter with the `toucher` block:
whack helmeted moles with your hand or controller as they pop out of a 3x3
hole cabinet. Golden moles score 50; never whack the hedgehog.

Play it: https://kitbyfez.github.io/wackamole/ (open in Quest Browser, tap
Enter XR, press Start, whack away).

## Develop

```sh
npm install
npm run dev
```

Verify a change with `npx iwsdk-blocks verify` (check, typecheck, production
build, headless boot). Game tuning lives in `CONFIG` in `src/game.ts`.
