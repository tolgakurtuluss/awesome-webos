# App catalog

[![App downloads](https://img.shields.io/endpoint?url=https%3A%2F%2Ftolgakurtuluss.github.io%2Fawesome-webos%2Fdownloads-badge.json&style=flat-square)](https://tolgakurtuluss.github.io/awesome-webos/)

Besides the curated list in the [README](README.md), this repository publishes a **Homebrew Channel-compatible app catalog** (`apps.json`). It is generated automatically from the list, so every app that meets the requirements below can be installed straight from the TV.

The download badge adds up how many times the `.ipk` files of the catalog's apps were downloaded on GitHub, from every source, not only through this catalog. Each build refreshes it, and the catalog website shows the count for every app.

> ⚠️ The catalog is unofficial and **not security-audited**. Apps in it can run with root access on your TV. Read [SAFETY.md](SAFETY.md) before installing anything.

## Use the catalog

Catalog URL:

```
https://tolgakurtuluss.github.io/awesome-webos/apps.json
```

Shortened Alternative Catalog URL:
```
https://tinyurl.com/awesomewebos
```


- **Homebrew Channel:** add the URL as a custom repository in the app's settings, then browse and install apps from it. Requires a rooted TV with the Homebrew Channel.
- **Glasshouse:** add it as an additional catalog by address (Glasshouse 0.101.0 or later).

Apps that are already in the official webosbrew repository (`repo.webosbrew.org`) stay in the README list, but are not duplicated in this catalog.

## How it works

1. Every day at 05:00 UTC, a GitHub Actions workflow reads the **Apps** section of the README. It can also be started manually.
2. For every GitHub repository in the list, it looks up the latest release and its `.ipk` asset.
3. It downloads the `.ipk`, reads the app `id`, version, title and icon from the `appinfo.json` inside, and calculates the SHA-256 hash.
4. It writes `apps.json` and publishes it with GitHub Pages.

The `.ipk` files are **not hosted here**. The catalog links to the release asset in each author's own repository, and Homebrew Channel verifies the hash before installing.

## Add your app

### 1. Prepare a GitHub release

Your app is picked up automatically when all of these are true:

- The repository is **public** on GitHub.
- The **latest release** is a normal release (not a draft, not a pre-release).
- The release has an **`.ipk` file attached** as a release asset. One `.ipk` per release is ideal.
- The `.ipk` contains a valid `appinfo.json` with a unique reverse-domain `id` (for example `com.yourname.yourapp`), a `version` and a `title`. Add an icon if you can, it is shown in the catalog.
- The `id` is not used by another app in the catalog or in the official webosbrew repository. Please avoid generic template ids such as `tld.my.*`.

Build the package with the official `ares-package` tool from the [webOS TV CLI](https://webostv.developer.lge.com/), then attach the file to a GitHub release.

### 2. Add your app to the README

Add one entry to the matching category under **Apps** in [README.md](README.md). Keep each entry in a single block: the line itself, and optionally the badges on the line directly below, with **no blank line in between**.

```markdown
- [My App](https://github.com/you/my-app) - One sentence about what it does. Requires root and the Homebrew Channel. ![Stars](https://img.shields.io/github/stars/you/my-app?style=flat-square)
```

- Link to the GitHub repository (`https://github.com/owner/repo`). Entries that do not link to GitHub stay in the list, but cannot be added to the catalog.
- Mention clearly in the description if root, Developer Mode, or a minimum webOS version is required.
- Native apps get the extra badge `![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square)`.
- You do not need to place your entry in star order. A monthly workflow sorts every category by GitHub stars.

Then open a pull request. Please read [CONTRIBUTING.md](CONTRIBUTING.md) first.

### 3. Wait for the next build

After your pull request is merged, your app appears in the next build (right after the merge, or the next daily build at the latest). Maintainers can also run the workflow manually.

To check, open `apps.json` and search for your app id.

### 4. Add the badge to your README (optional)

Once your app is in the catalog, you can show this badge in your README. It tells your users that they can install the app from the catalog, and it helps them find other webOS apps.

[![Available on Awesome webOS](https://img.shields.io/badge/Available_on-Awesome_webOS-fc60a8?style=flat-square&logo=awesomelists&logoColor=white)](https://tolgakurtuluss.github.io/awesome-webos/)

```markdown
[![Available on Awesome webOS](https://img.shields.io/badge/Available_on-Awesome_webOS-fc60a8?style=flat-square&logo=awesomelists&logoColor=white)](https://tolgakurtuluss.github.io/awesome-webos/)
```

## Optional: catalog overrides

Some cases need a small change in [`.github/catalog-overrides.json`](.github/catalog-overrides.json). Include it in your pull request, or ask in the pull request comments.

```json
{
  "asset": { "you/my-app": "_arm\\.ipk$" },
  "root": { "you/my-app": true },
  "allow_prerelease": ["you/my-app"],
  "exclude": []
}
```

- `asset`: selects which `.ipk` files to list when your release has several (for example different CPU variants). A release with exactly two `.ipk` files is listed automatically as two alternatives, labelled from the file name (for example `arm` and `arm64`). Use `asset` when there are more than two, or to choose and name them yourself:
  - one regular expression: `"you/my-app": "_arm\\.ipk$"` lists one file.
  - a list: `"you/my-app": ["_arm\\.ipk$", "_arm64\\.ipk$"]` lists each match as a separate entry.
  - a map of expression to label: `"you/my-app": {"_arm\\.ipk$": "webOS 4-5", "_arm64\\.ipk$": "webOS 6+"}`.
  - a map of expression to package options. Set `root` for packages with different requirements. The optional `label` names a variant when several packages match.
- `root`: `true`, `false` or `"optional"`. A package's own value takes precedence, including `false`. Packages without a value inherit the repository setting. If neither is set, the requirement stays unknown.
- `allow_prerelease`: only if your app has no stable release yet. Maintainers may decline this.
- `exclude`: keeps a repository out of the catalog, for example when you maintain your own catalog.

For example, these two packages share a repository. The standard package inherits the repository default and the second package requires root.

```json
{
  "asset": {
    "you/my-app": {
      "_standard\\.ipk$": "Standard",
      "_root\\.ipk$": { "label": "Root", "root": true }
    }
  },
  "root": { "you/my-app": false }
}
```

## Why is my app not in the catalog?

The workflow summary lists every skipped app with the reason. Common reasons:

- **No release, or no `.ipk` in the latest release.** Attach the file to a published release.
- **More than two `.ipk` files and no override.** Add an `asset` override.
- **Only a pre-release exists.** Publish a stable release.
- **The id already exists** in the official repository or in another catalog entry. Use your own unique id.
- **The hash does not match.** The asset was replaced after GitHub calculated its digest. Publish a new release instead of overwriting files.
- **The repository is not on GitHub**, or is private.

## Updates and removal

- **New version:** publish a new GitHub release with the new `.ipk`. The next daily build picks it up.
- **Do not overwrite** the assets of an existing release, publish a new one.
- **Removal:** open an issue or a pull request, and the repository will be added to `exclude`.

## Safety

Inclusion is not an endorsement or a security audit. Maintainers may exclude an app at any time, for example if it is abandoned, misleading, or unsafe. Only submit software you are allowed to distribute.
