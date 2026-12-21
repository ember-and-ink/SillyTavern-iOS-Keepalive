# SillyTavern iOS Keepalive

Lets you switch tabs or apps on an iPad or iPhone while SillyTavern waits for a reply.

iOS freezes a page about two seconds after you leave it. About 16 seconds after you switch apps it drops
the page's connections, and SillyTavern then cancels the generation. A page that is playing audio is left
alone, so this extension plays silence while a reply is on its way.

It does the same job as [Extension-Silence](https://github.com/SillyTavern/Extension-Silence), without a
player to find and start by hand.

## Install

In SillyTavern, open **Extensions → Install extension** and enter:

```
https://github.com/ember-and-ink/SillyTavern-iOS-keepalive
```

Needs SillyTavern 1.18 or newer. On anything other than an iPad or iPhone it does nothing.

## Use

There is nothing to start. iOS only allows audio after a tap, so your first tap or key press on the page
switches it on. Pressing Send counts.

The icon beside the wand menu shows what it is doing:

| Icon               | Meaning                                               |
| ------------------ | ----------------------------------------------------- |
| Hand               | Waiting for a first tap, anywhere on the page         |
| Split shield       | Ready                                                 |
| Bright shield      | Playing silence now, so you can switch apps           |
| Warning triangle   | Something interrupted it, and it is trying to restart |
| Faint plain shield | Turned off                                            |

Tap the icon to turn protection off or on.

It keeps playing for 60 seconds after a reply, so extensions that call a model afterwards can finish. You
can change that under **Extensions → iOS Keepalive**.

## Limits

- Safari shows its own speaker icon in the address bar while it plays. Leave it alone: iOS gives no
  protection to muted audio.
- iOS can still close the tab if the device runs low on memory.
- It will interrupt music or a podcast when a reply starts, and take over again if they resume.
- Tested in a Safari tab on iPadOS 27.2. Home Screen apps and other browsers are untested.

## Development

```bash
npm ci
npx --no -- task check
```

SillyTavern loads the files as they are. There is no build step.
