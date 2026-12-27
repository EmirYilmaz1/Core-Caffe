# How the room is made

`cafe.py` models the empty café in Blender and renders it to `assets/room.png`.
It also writes `assets/view.json`, which says where a point of the room is in the
picture. The people, the cat and everything else that moves are drawn on top by
the code in `hooks/`.

```
python3.13 -m venv .venv
.venv/bin/pip install bpy==5.3.1 OpenEXR pillow scipy scikit-image
.venv/bin/python art/cafe.py assets --preview   # a quick picture to look at
.venv/bin/python art/cafe.py assets             # the real one
```

The app takes no pictures made of pixels behind a conversation, so `vector.py` draws
the same room again as shapes, `assets/room-1.svg` and so on. Run
it after every change of `room.png`:

```
.venv/bin/python art/cafe.py /tmp/room --surfaces   # what the camera sees where
.venv/bin/python art/vector.py /tmp/room/surfaces.exr assets
```

A terminal shows a room of its own, in pixels that `hooks/pixels.js` draws without any picture.

The user can choose other colours for some of the furniture. `PARTS` in `vector.py` says
which materials those are, and `hooks/design.js` has the colours.

Each colour theme has things of its own, behind the walls and on the table at the window.
They are functions in `cafe.py`, listed in `OWN`, and are drawn on their own:

```
.venv/bin/python art/cafe.py /tmp/things --things winter-back
.venv/bin/python art/cafe.py /tmp/things --things winter-back --surfaces
.venv/bin/python art/vector.py /tmp/things/surfaces.exr assets winter-back
```

This writes `assets/things-winter-back.svg`. It has to fit in one drawing of 131,072
characters, and `vector.py` says when it does not.

Behind a conversation the app plays only one single drawing, so everything there has to fit
in those 131,072 characters. For that, `small.py` draws the room with the shapes that show
most, four times: from `small-room-1.svg` with the most details to `small-room-4.svg`, for when
there are many guests. The café takes the finest one that fits. For the things of a theme
`vector.py --small` writes `small-winter-back.svg`, and `small.py` a finer one,
`small-winter-back-fine.svg`:

```
.venv/bin/python art/small.py /tmp/room/surfaces.exr assets
.venv/bin/python art/vector.py /tmp/things/surfaces.exr assets winter-back --small
.venv/bin/python art/small.py /tmp/things/surfaces.exr assets winter-back
```

The lamps, the clock and the string of the hanging plant are too thin for `small.py`, which left out some of them in
one version and others in the next. `node art/thin.mjs` adds them to all four, after each run of `small.py`.

The city, the moon and the trees of autumn are drawn by a script, without Blender: `node art/themes.mjs`.

The number of the `room-*.svg` files is also in `ROOMS` in `hooks/register.js`.

Furniture that people walk behind or sit on is also described in `hooks/plan.js`.
When it moves in one of the two files, it has to move in the other.
