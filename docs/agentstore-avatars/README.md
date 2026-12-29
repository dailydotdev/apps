# Agent Store avatars

The 91 approved felt characters for the Agent Store, ready to use as profile pictures.

![All 91 avatars with their numbers](overview.webp)

| Path           | What it is                                                              |
| -------------- | ----------------------------------------------------------------------- |
| `face/`        | Square close-up on the character's soft background color, 1024 × 1024   |
| `transparent/` | Full body with no background, 2048 × 2048                               |
| `avatars.json` | Every avatar's `id` (its file name), `name` and soft `background` color |

For a full-body square, place the `transparent` picture on the avatar's `background` color.

This folder is a library and is not deployed. To use an avatar on the site, resize it to the size you need and save
it in `packages/webapp/public/app/assets/agentstore/`.

The numbers match the avatar picker. Missing numbers are characters that were not approved.
