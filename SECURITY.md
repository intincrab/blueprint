# Security policy

## Supported versions

Fixes go into the latest release only. Pin a version in your page (`@v0.2.0`), and upgrade to get a fix.

| Version | Supported |
|---|---|
| 0.2.x | Yes |
| < 0.2 | No |

## What counts

Blueprint draws scenes that pages may take from anywhere, including JSON pasted into a CMS. Please report anything that lets a scene do more than draw itself, for example:

- a scene that runs script, injects markup or styles, or loads something from another site when it's rendered by `runtime/blueprint.js`;
- a scene file or a file name that makes `scripts/build.mjs`, `export.mjs`, `frames.mjs` or `check.mjs` write outside the output path, run a command, or run any code from the scene file at all (the scripts only parse scene files as data);
- a page made by `build.mjs` or the site that a scene can break out of.

A scene that only looks wrong, or a crash with an error message, is an ordinary bug: open an issue for it.

## Reporting a vulnerability

Please don't open a public issue. Report it privately:

1. On GitHub, go to the repository's **Security** tab and choose **Report a vulnerability**.
2. If that option isn't there, send a direct message to the maintainer on X ([@arcticlangoor](https://x.com/arcticlangoor)) and ask for a private channel.

Include the scene or file that shows the problem, the command or page you used, and what happens. You'll get a reply within a week. Once a fix is released, the report can be made public, with credit to you if you'd like it.
