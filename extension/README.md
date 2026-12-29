# Player without ads

A Chrome extension that blocks the video ads of the embedded players on Movietime. The site can't
do this itself: a page has no access to the requests of an iframe from another domain.

It is only a list of rules (`rules.json`): no code, no access to page contents. The rules work on
the production site and on `localhost`, not on other sites.

## Install

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Press **Load unpacked** and choose this folder.
3. Reload the Movietime page.

Chrome or another Chromium browser, version 145 or newer, on a computer.

## Rules

| Rule | Blocks                                          | Why                                                         |
| ---- | ----------------------------------------------- | ----------------------------------------------------------- |
| 1    | The script `rmp-vast.*` on any domain           | Starts the ads of Alloha ("Плеер 3"), which changes domains |
| 2    | Ad networks seen in the Alloha and Collaps logs | Second layer, and the ads of Collaps                        |

The video servers are not listed anywhere: their addresses differ per title, so an allow-list would
break the films.

If ads come back, open DevTools → Network while one plays, find the request that loads it and add
its domain to rule 2. Then press the reload button of the extension in `chrome://extensions`.
If the site moves to another domain, change `topDomains` in both rules.
