# The code of Core Caffe

| File | Job |
|---|---|
| `hooks/register.js` | Listens to Claude Code and draws the panel |
| `hooks/cafe.js`, `hooks/talk.js` | Keep track of who does what, and of what was said |
| `hooks/chat.js`, `hooks/picture.js` | The two halves of the panel |
| `hooks/behind.js` | The café behind the conversation |
| `hooks/whole.js`, `hooks/lean.js` | Put all of it into one drawing that stands still |
| `hooks/life.ts`, `hooks/alive.js` | Light, steam, weather and whoever walks, on the graphics card, and what it has to know |
| `hooks/ways.js` | Who walks in and out at which moment |
| `hooks/rows.js`, `hooks/team.js`, `hooks/napkins.js` | What the café adds to the conversation |
| `hooks/cinema.js`, `hooks/extras.js` | The lights, the views, opening and closing |
| `hooks/beans.js`, `hooks/bill.js`, `hooks/truck.js` | The usage limit, the tokens of a job, and the break |
| `hooks/weather.js`, `hooks/records.js`, `hooks/recipes.js` | The weather, the music and the coffees |
| `hooks/pixels.js` | The café in a terminal |
| `hooks/visitors.js` | Finds out when Claude calls another AI |
| `hooks/language.js`, `languages/` | The texts, in every language |
| `hooks/design.js`, `hooks/yours.js` | What the user can choose, and where they do |
| `hooks/things.js` | What each theme has of its own, and what falls from the sky |
| `hooks/share.js` | The picture of the café to show to others |
| `hooks/windows.js` | Photos, voice typing and taking the picture, with PowerShell |
| `hooks/scene.js` | Who comes, works and leaves at which moment |
| `hooks/moves.js`, `hooks/barista.js` | How people walk, sit, type and make coffee |
| `hooks/rig.js`, `hooks/people.js` | The 3D figures: a skeleton, clothes and hair |
| `hooks/ink.js` | Turns moving 3D figures into animated SVG |
| `hooks/pets.js`, `hooks/walk.js` | The pets, and how they walk |
| `hooks/scenery.js`, `hooks/plan.js` | Light, door and signs, and where everything stands |
| `assets/`, `art/` | The empty room, and the scripts that make it, see [art/README.md](../art/README.md) |

There are no dependencies. Run the tests with `node --test "tests/*.test.js"`, and
the ones that load the mod into Claude Code itself with `claude plugin test`.
