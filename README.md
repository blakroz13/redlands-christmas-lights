# Christmas Lights Explorer — Redlands 2026

Created by Edinburgh Manor Studios. A free static tour of publicly listed Christmas lights in the Redlands, Queensland, planned for 23 December 2026.

Open the [tour](https://blakroz13.github.io/redlands-christmas-lights/), choose 10, 13 or 15 displays, then set your departure time and viewing route. To include your starting address in the first and last Google Maps legs, save it and adjust those two estimated drive times. The tour follows a fixed display order. Google Maps calculates directions when opened, and may take a different road based on traffic.

Mark displays visited or skipped along the way. The same display keeps its progress across routes in the same browser. Use **Reset tour progress** to clear all three routes, and **Forget saved address** to remove your starting address.

To personalise the welcome screen, open **Add your festive artwork** and choose the supplied image from the device. Repeat on each device or browser you want to personalise. The browser scales the image to at most 640 pixels on its longest edge and saves the optimised copy locally. **Remove artwork** clears it from that browser.

## Privacy and limitations

The site needs no account, subscription or API key. Address, estimates, progress and personalised artwork are stored in the current browser. Artwork stays on the device and may be lost when site data is cleared or when a private browsing session ends. Opening start or return directions shares the saved address with Google Maps. OpenStreetMap provides optional street tiles. If tiles fail, the route overlay, display pins, checklist and navigation controls remain available. A connection is required to load the hosted page and open Google Maps.

Opening hours come from public seasonal listings and can change with the weather or household availability. Arrival and return estimates include planned viewing time and approximate driving time. Allow extra time for parking and traffic. Use a passenger to operate the tour during travel.

## Maintenance

The app is self-contained in `index.html`. Update the public display data, route geometry and leg timings together if a stop changes. Confirm public listings and preserve map attribution before publishing. Keep private addresses and private test data out of source, Git history and project records.

GitHub Pages publishes the root of `main`. After a push, check the Pages build and compare the live HTML with the reviewed revision before reporting deployment.

## Verification

Run the route checks with Node.js 22 or later.

```powershell
node --test tests/routes.test.mjs
```

For browser checks, install Playwright in a development checkout or point `PLAYWRIGHT_CORE` at an existing `playwright-core/index.mjs`. Set `CHROME_PATH` to a local Chrome executable if using an existing installation without Playwright-managed Chromium.

```powershell
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tests/browser.mjs
node tests/browser.mjs https://blakroz13.github.io/redlands-christmas-lights/
```

The browser checks use fresh Chromium sessions for two emulated mobile viewports and one desktop viewport. They verify the rendered route and pins, timing across midnight, Google Maps parameters without transmitting a test address, browser-local preferences and progress, keyboard focus, and usability with street tiles blocked. Passing the production URL also verifies that the deployed HTML matches the local file byte for byte.
