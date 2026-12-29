# Contributing

Thanks for helping improve Awesome WebOS.

This list is a **curation, not a collection**. Add only resources that are genuinely useful, relevant to webOS TVs, and supported by enough evidence to recommend them. It is better to leave out a questionable item than to include it without verification.

## What belongs here?

- Useful webOS TV applications and homebrew tools.
- Alternative launchers and home-screen projects.
- Device-management, rooting, and recovery resources.
- Privacy and network-filtering tools.
- Developer tools, SDKs, APIs, and documentation.

## Before opening a pull request

1. Confirm that the resource is relevant to webOS TVs.
2. Open the link and verify that it points to the canonical project or documentation.
3. Read the documentation and assess whether you can personally recommend the resource.
4. Check for duplicates, archived repositories, deprecated projects, and missing documentation.
5. Keep descriptions objective, concise, grammatically correct, and useful to readers.
6. Do not guess compatibility, root requirements, security properties, or maintenance status.
7. Credit the person who shared a link when that attribution is known. A Reddit username means the person shared or recommended the link; it does not imply authorship or ownership.

## Entry format

Use a Markdown list entry with a title-cased project name, a dash, and a description that starts with an uppercase letter and ends with a period.

### If your project is based on Github repo, use this entry format

```md
- [Project Name](https://github.com/<your-user-name>/<your-repo-name>) - A concise description of what the project does. ![Stars](https://img.shields.io/github/stars/<your-user-name>/<your-repo-name>?style=flat-square)
```

### For non-GitHub resources, use the appropriate canonical project or documentation link and omit the Stars badge as below.

```md
- [Project Name](https://github.com/<your-user-name>/<your-repo-name>) - A concise description of what the project does.
```

### Tagging native apps

If the TV app is native code (C, C++, Rust, QML, SDL, OpenGL ES) rather than a web app or WebView, add the Native badge before the Stars badge:

```md
- [Project Name](https://github.com/<your-user-name>/<your-repo-name>) - A concise description of what the project does. ![Native](https://img.shields.io/badge/Native-blueviolet?style=flat-square) ![Stars](https://img.shields.io/github/stars/<your-user-name>/<your-repo-name>?style=flat-square)
```

Only use it when the TV app itself is native. A web UI that controls a native service, or a web app packaged as an `.ipk`, does not qualify.

## Root requirement in the catalog

Apps with an `.ipk` release also appear in the [app catalog](CATALOG.md), which shows each app's root requirement and lets people filter by it. The catalog can't tell this from the package, so it comes from [`.github/catalog-overrides.json`](.github/catalog-overrides.json). When you add or update an app, please add its root requirement there in the same pull request.

### 1. Find out what the app needs

Check the project's README or installation guide. Don't guess.

| The project says | Value |
|---|---|
| It needs a rooted TV (Homebrew Channel root, SSH as root, a root-only service) | `true` |
| It installs and works fully in Developer Mode, without root | `false` |
| It works without root, but some features need root | `"optional"` |

If the documentation doesn't say, leave the app out of `root` and mention it in the pull request. The catalog then shows no root information for it.

### 2. Add one line to the `root` section

Open `.github/catalog-overrides.json` and add the repository to the `"root"` object. The key is `owner/repo`, the same as in the entry's Stars badge.

```json
  "root": {
    "existing/app": true,
    "you/my-app": false,
    "someone/other-app": "optional"
  },
```

- Write `true` and `false` without quotes, and `"optional"` with quotes.
- Every line in the object ends with a comma except the last one.
- The repository value applies to all packages unless a [package override](CATALOG.md#optional-catalog-overrides) specifies its own root requirement.

### 3. Check that the file is still valid JSON

```sh
python3 -m json.tool .github/catalog-overrides.json > /dev/null && echo OK
```

A broken file stops the catalog build. After your pull request is merged, the app shows "Root: required", "Root: not required" or "Root: optional" on the catalog site and in the TV app.

## Pull request checklist

- [ ] The resource is relevant to webOS TVs.
- [ ] I checked the link and the project's documentation.
- [ ] The resource is not a duplicate.
- [ ] The description is factual, concise, starts with an uppercase letter, and ends with a period.
- [ ] A GitHub repository entry includes a Stars badge with the correct owner and repository name.
- [ ] The Native badge is only used for genuinely native (non-web) TV apps.
- [ ] The entry is in the most appropriate category.
- [ ] Compatibility and root requirements are only stated when supported by evidence.
- [ ] For an app with an `.ipk` release, I added its root requirement to `.github/catalog-overrides.json`.
- [ ] Attribution is accurate and does not imply that the person who shared the link created the project.
- [ ] I reviewed the rendered Markdown for formatting issues.

## Compatibility and maintenance

Where evidence is available, mention the specific TV model, webOS version, firmware, installation method, and root requirement. Do not imply that a project works on every TV. If a project is archived, deprecated, or lacks essential documentation, do not add it to the main list; raise an issue for discussion instead.

## Style

- Use English for consistency.
- Use canonical project links and official project names.
- Avoid promotional claims, rankings, and unsupported superlatives.
- Do not add tracking parameters to URLs.
- Prefer a short description that explains why the resource is useful.

## Opening an issue

Use one of the [issue forms](https://github.com/tolgakurtuluss/awesome-webos/issues/new/choose): suggest an app, report a problem with a listed app, report a catalog problem, or share an idea for the list or the site. If an app looks harmful or hijacked, please report it privately as described in [SECURITY.md](SECURITY.md).

Everyone taking part is expected to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

Thank you for contributing!
