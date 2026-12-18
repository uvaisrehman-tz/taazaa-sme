# TZI SME: final design (working prototype)

A static website with the final "SME final design" pages from the Taazaa SME design file. It needs no build step and no server code, so it runs on GitHub Pages as it is.

## Put it online with GitHub Pages

1. Create a new repository on GitHub (it can be public or private, depending on your plan).
2. Upload **everything inside this folder** to the root of the repository, including the hidden `.nojekyll` file.
   - In the browser: open the repository, choose **Add file → Upload files**, then drag in all the files and folders.
   - `.nojekyll` matters. Without it, GitHub skips files whose names start with `_`, such as `Episode-_FJheqCNqno.html`.
3. Open **Settings → Pages**. Under "Build and deployment", choose **Deploy from a branch**, pick `main` and `/ (root)`, and save.
4. After a minute or two, the site is live at `https://<your-user>.github.io/<repo-name>/`.

## Pages

| Page | File |
|---|---|
| Homepage (SME v4) | `index.html` |
| Experts, Articles, Podcasts, Videos, Contact | `Experts.html`, `Articles.html`, `Podcasts.html`, `Videos.html`, `Contact.html` |
| How we make TZI SME (linked from the footer) | `Process.html` |
| Expert profiles | `Expert-vu-thai.html`, `Expert-brian-miller.html`, `Expert-mitchell-cooper.html` |
| Podcast episodes | `Episode-5D0_N_M5_88.html`, `Episode-_FJheqCNqno.html`, `Episode-k1.html`, `Episode-k2.html`, `Episode-k3.html` |
| Articles, videos and quick takes | `Article-featured.html`, `Article-0.html` … `Article-13.html` |

## How it works

- Each page keeps the design's own layout and logic: the header that turns dark or light, the mobile menu, filters, the list and grid views, hover states, the YouTube video links, email sign-up and the booking window.
- `assets/tzi-player.js` is a small script that renders each page from the template inside it. It has no dependencies.
- `images/` holds every image the pages use. Fonts (DM Sans) load from Google Fonts, and the videos play from YouTube.

## Booking calendar

In the design, the "Book a call" window shows a placeholder where the Calendly scheduler goes. To show your real calendar, search all `.html` files for `calendly-url=""` and put your Calendly link between the quotes, for example `calendly-url="https://calendly.com/your-team/30min"`.
