# Host GenArt

GenArt runs in each visitor's browser. The host only delivers the app and its sample images. Visitors' images, artwork and downloads are never sent to it, so you don't need a database, storage or an output folder.

## Before you publish

- **Sample images become public.** Anyone who can open the site can download everything in `assets/`, even if the GitHub repo is private. Remove any photos of people or images you don't have permission to share, then check the pictures in `assets/previews/` too. The only sample is `lisboa1.jpg`, and every sketch starts with it, so keep it. Earlier samples are in `archive/samples/`. They aren't on the site, but anyone who can see the repo can see them there and in its history. Move one back only if you have permission to share it. To use another image, change `DEFAULT_SAMPLE` in `shared/files.js`. The tests check that the image is included.
- **There's no sign-in.** Anyone with the link can use the app. To limit access, use your host's access controls or a private network such as a VPN.
- **Use HTTPS** for any site on the internet. Most hosts set it up for you.

## Option 1: static web host (recommended)

This works with hosts such as GitHub Pages, Cloudflare Pages, Netlify or your own web server. It can be in a subfolder, such as `https://example.com/GenArt/`.

| Host setting | Value |
|---|---|
| Build command | `npm run build` |
| Folder to publish | `dist` |
| Node.js version | 20 or newer |

To publish it yourself, run this and upload everything **inside** `dist/`:

```powershell
node scripts/build.mjs
```

`dist/` contains only the public files. Don't publish the whole project folder. Git ignores `dist/`, so set up the host to run the build command, or upload the folder yourself. Build again after each change.

### GitHub Pages

This repo is public, so GitHub Pages works with GitHub Free. The site's address is https://sirpercadpt.github.io/GenArt/. `.github/workflows/pages.yml` tests, builds and publishes only `dist/`. It never runs when you push, only when you start it.

**The repo is more public than the site.** Anyone can see all its files and history on GitHub, including `archive/`, deleted files and commit details. Deleting a file doesn't remove it from the history.

1. Make sure the workflow and the version you want to publish are in `main` on GitHub.
2. The first time, open **Settings > Pages**. Under **Build and deployment**, set **Source** to **GitHub Actions**. Don't choose **Deploy from a branch**, because that skips the build. The samples wouldn't load, and other project files would be on the site.
3. Open **Actions > Publish to GitHub Pages**. Select **Run workflow**, keep `main` selected and confirm.
4. When it finishes, open the site.

To publish an update, push it to `main` and run the workflow again. To take the site down, open **Settings > Pages** and unpublish it. This doesn't make the repo private.

### Security headers

`server.mjs` adds security headers, but static hosts don't use it. If your host lets you set headers, copy them from `HEADERS` in `server.mjs`.

## Option 2: Node.js host

Use this with a host that runs Node.js apps. Set the start command to `npm start`, and use these environment variables:

| Variable | Value |
|---|---|
| `HOST` | `0.0.0.0`, so the host can connect to the app |
| `PORT` | The port your host tells you to use. Many hosts set this for you. |

There are no packages to install, and no build is needed. Use your host's HTTPS, or put an HTTPS proxy in front of the app. If the app is in a subfolder, the proxy must remove the subfolder from each request. It must also redirect the subfolder's address to add a final `/`, such as `/GenArt` to `/GenArt/`.

## Option 3: container

```powershell
docker build -t genart .
```

```powershell
docker run --rm -p 127.0.0.1:8000:8000 genart
```

Then open http://127.0.0.1:8000/. This makes it available only on the computer running Docker, so you can put an HTTPS proxy in front of it. A container host can run the same image. If it needs another port, set `PORT`. The app doesn't need any storage or run as the root user.

## Option 4: your own network

To open GenArt on a phone or another computer on the same trusted network:

```powershell
.\run.cmd --host 0.0.0.0
```

1. Run `ipconfig` and find this computer's **IPv4 Address**.
2. On the other device, open `http://<IPv4 address>:8000/`.
3. If Windows Firewall asks, allow **private networks** only.

Anyone who can reach this computer on that port can open the app while it's running. This uses HTTP, so don't use it on public Wi-Fi or forward the port on your router. Use one of the other options to share it online.

## Check your hosted site

1. Open the landing page, then each sketch. Also refresh a sketch page.
2. Add an image, then download an image and a video. Test the phones and browsers people will use.
3. Check that `/.git/config` and `/server.mjs` don't show those files. If the app is in a subfolder, check them both there and at the site's main address. Some hosts show the landing page instead of an error, which is fine.
4. Look for errors in the browser console.

## Updates

A static site needs a new build and upload. On GitHub Pages, run the workflow again. A Node.js app needs its updated files and a restart. A container needs a new image. Some hosts do this automatically when you push to GitHub. If you still see the old version, refresh the page or clear your host's cache.
