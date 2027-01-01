# VĐ3 Racing

Browser driving game on Hanoi's Ring Road 3. Vite, TypeScript, three.js; no physics library. PC first.
Read README.md for the commands and docs/VD3-Ha-Noi-Plan.md for the map plan. UI text is Vietnamese.

- `src/track` and `src/vehicle` (except `CarModel.ts`) are the simulation: no three.js, no DOM, fixed step, unit-tested.
- A place on the map is (s, d): metres along the centre line and metres to its right. World: x east, z south, y up. Heading 0 faces +z, and turning left increases it.
- The road is 29 km: `route.from` (-9220, Thang Long bridge) to `route.to` (19760, Thanh Tri bridge), with s = 0 still at Mai Dich. Never use 0 or `route.length` as an end. Ground road exists only on `track.roads`; `sections` and `water` in `track.json` say what the main road is and where the river is. Road pieces (`road-chunks.ts`), street life and traffic exist near the car only: nothing may grow with the length of the road.
- Levels overlap in plan. Always ask `Track.surface` with the car's own height.
- Picture and collisions are both built from `src/config/track.json` and `route.json`. `route.json` and `public/map/city.json` are written by `tools/map/build_map.py` from `data/osm`: change the script, not the output. Tuning values belong in `src/config`, not in code.
- The game loads `public/map/tiles`, cut from those files by `tools/map/tiles.py`: run it after every change of `city.json`, `route.json` or `track.json`, then `tools/map/verify.py`.
- Landmarks are code: `src/world/landmarks/*.ts` (north, middle, south for s 0..6180; thanglong, phamvandong, maidich, linhdam, phapvan, thanhtri beyond), tools in `kit.ts`. Each has a far and a near model and `clear` outlines that remove the map's plain blocks. `tools/shot.mjs` takes pictures from any place.
- Every fact about the real place has a row in `data/register/*.csv` with its source and `measured|observed|estimated|unknown`.
- Sky, weather and hour come from `src/world/sky-state.ts` (pure, tested) with values in `src/config/sky.json`; `SkyView`, `lamps`, `rain` and `night` only show it. All lights and sky meshes exist from the start: adding one while driving recompiles every shader and stalls the picture.
- Things beside the road: trees in `street-leaves.ts`, furniture in `street-things.ts` and `road-furniture.ts`, parked vehicles in `street-parked.ts`. Trees, shrubs and cars on a landmark's grounds are stands for the crowd (`landmarks/grounds.ts`), not part of its model.
- `relief.ts` puts balconies, hoods and coolers over the pictures of `facades.ts` on houses near the road: what a facade draws with `out` appears there, and nothing may cover a sign (`takenBy`).
- New facades go through `litWindows` (`src/world/night.ts`; landmarks get it from `skin` in `kit.ts`, `dark: true` turns it off).
- Songs are the owner's files in `public/music`, ignored by Git. `tools/vite/open-folder.ts` lists and serves them, and the models in `public/traffic`.
- Traffic: `src/traffic/Traffic.ts` and `Loop.ts` are simulation (pure, tested), `TrafficView.ts` draws it with instancing, `models.ts` makes any `.glb` in `public/traffic` fit (rules for names in `names.ts`). Vehicles live in a window of 1.3 km each way and enter or leave only at its ends. Values are in `src/config/traffic.json`. Tools that drive with `game.demo` pass through other cars; for other checks use `game.traffic.fill('none')`.
- Keep the OpenStreetMap credit in the menu, tab "Phím" (ODbL). Shop signs without a mapped name carry a trade only, never an invented business name.
- The game goes on while the player is in another window: `Game.leave` hands a moving car to an `Autopilot` and `beat.worker.ts` drives the loop when the browser asks for no frames. Only the menu pauses. Check with `npm run away`.
- Tyres hold more sideways at speed than real ones (`fastGrip`), and `RoadAssist` limits how fast a held key crosses the road (`crossing`): raise one without the other and the car weaves.
- Steering for keys goes through `KeySteer` and `RoadAssist`; `tests/feel.test.ts` holds the limits for how it should feel.
- Never present placeholder geometry as surveyed. Map data must follow the sources and rights rules in the plan (no Google imagery).
- `assets/cars/*.blend` are the owner's originals: read only. Run `npm run cars` after changing `tools/blender/export_car.py` or `tools/lighten-car.mjs`, and `node tools/traffic-models.mjs` after changing `tools/blender/city` (plain cars and scooters, moving and parked).
- After a visible change: `npm run build && npm run drive` (menu, mouse, sky or music: `npm run menu`; traffic: `npm run traffic`), then look at the pictures in `production/evidence`.
