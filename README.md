# Arbi Hospital Dinga

Responsive static hospital website in `public/`, published with Cloudflare Pages. There is no custom server or database in this project.

## Cloudflare Pages

Use the GitHub repository's `master` branch, leave the build command empty, and set the output directory to `public`.

## Appointment requests

The site can submit requests to a Google Sheet through the Google Apps Script receiver in `apps-script/`. Follow [apps-script/README.md](apps-script/README.md) to create a private Sheet and deploy the receiver. Then set `BOOKING_ENDPOINT` in `public/app.js` to the deployed Web App URL ending in `/exec` and publish the commit. Until configured, the site explicitly reports that booking is not activated and does not say a request was sent.

Requests are not confirmed appointments. Hospital staff must contact the patient and confirm availability. The included receiver does not send WhatsApp messages.

## Contact buttons

Call, WhatsApp and Emergency buttons read their numbers from `CONTACT` at the top of `public/app.js`. Enter only numbers confirmed by the hospital (local format, e.g. `0300 1234567`). A button whose number is empty is hidden on the live site; on `localhost` it stays visible but greyed out so the layout can be reviewed.

Doctor qualifications and specialities can be added in the `doctors` list in `public/app.js` (`qualification`, `speciality`) once the hospital confirms them.

## Installable app (PWA)

`public/manifest.webmanifest`, `public/sw.js` and the icons in `public/images/icons/` make the site installable as "Arbi Hospital". The service worker is network-first, caches only the site's own files, and never touches form submissions or other websites, so updates reach installed users on their next visit. `public/_headers` stops Cloudflare from caching `sw.js`. To force-clear old caches after a large change, bump `VERSION` in `public/sw.js`.
