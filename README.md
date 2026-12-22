# Anakin 🐾

An app to keep a record of Anakin's health, vaccines, pictures and other important data. It installs on the iPhone's
Home Screen as a web app and is hosted for free on GitHub Pages. The interface is in Spanish.

## What it does

- **Carnet:** his identity card, with the most recent photo in the album, age, weight and so on. Flip it to see the rest
  (chip, allergies, vet with a call button).
  The cat peeking over it takes the colours of his breed, or of the coat you pick.
- **Álbum:** a calendar with a photo for each day since he came home, or every photo in a grid. Take photos on the spot or
  pick many at once from the gallery: each one goes to the day it was taken (read from the photo itself). ▶ plays them in order.
- **Salud:** vaccines, deworming and vet visits, both given and pending. Marking one as given can schedule the next. Also his weight.
- **Diario:** anything worth remembering, mixed with his milestones and vaccines.
- **Pendientes:** things to buy, tricks to teach (three paws of progress) and errands.

## Hosting on GitHub Pages (once)

1. **Settings → Pages** → *Deploy from a branch* → `main`, `/ (root)` → **Save**.
2. After a minute it's at `https://<username>.github.io/Cat_ID_app/`.
3. Open it in Safari on the iPhone → **Share → Add to Home Screen**. Do this *before* adding data: what's saved in Safari
   doesn't move to the installed app.

## Good to know

- **Reminders:** a web app can't wake itself up without a server. *Avísame* adds the date to the iPhone's Calendar, with alerts
  a week before, the day before and the same day. The number on the app's icon is updated each time the app is opened.
- **Where the data is:** only on the device, never in this (public) repository. Deleting the app from the Home Screen deletes it.
  - **Backup:** *Ajustes → Crear copia de seguridad* makes a `.zip` with the photos as `.jpg` files.
  - **Sync (optional):** *Ajustes → Sincronización* keeps everything in a **private** GitHub repository, as in TV Tracker.
    It needs a fine-grained token with *Contents: Read and write* on that repository only.
- Photos are stored at up to 2048 px on their long side. The originals stay in the gallery.

## Development

Plain HTML/CSS/JavaScript modules, no build step. [Preact + htm](https://github.com/developit/htm) is in `js/vendor/` and the
typeface, [Shantell Sans](https://github.com/arrowtype/shantell-sans) (SIL OFL), in `fonts/`.

```sh
python3 -m http.server 8080   # then open http://localhost:8080
```

```
js/store.js      every record (profile, photos, doses, notes, to-dos), in memory and saved to IndexedDB
js/photos.js     date from EXIF, resizing, thumbnails
js/doodles.js    hand-drawn outlines and icons
js/cats.js       the drawn cat: breeds, coats and poses
js/theme.js      light and dark mode, and the colour of each section
js/reminders.js  calendar file and icon badge
js/backup.js     .zip backup and restore
js/cloud.js      sync through a private GitHub repository
js/views/        one file per screen
```

When you change app files, bump `VERSION` in `sw.js` so installed copies pick up the update.
