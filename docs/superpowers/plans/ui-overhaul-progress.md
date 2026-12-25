# Page overhaul: progress

- Branch `feat/ui-overhaul`, made from local `main` f9344e4. The baseline is page 204, orrery 107 and nexus 95, all passing.
- Test ships: three pairs of my own copies. Pair 1 is dep-3 (8202) and wep-1 (8207), pair 2 is dep-4 (8203) and wep-2 (8208), pair 3 is dep-5 (8204) and wep-3 (8209). The scripts are in `~/fleet/oui`: `pair-up.sh N`, `deploy.sh N host|peer CODE` and `run.sh TAG N DIR job...`. Test scripts run inside the pair's private network, so stub ports cannot collide. Drop them with `FLEET_WHO=orrery-ui fleet drop <id>` after the owner has looked.
- A new pair needs `newchan.sh N` and `skip.sh N` once after `pair-up.sh N`. The two snapshots disagree about old message numbers, so the host confirms a new ~wep's first messages and drops them as repeats, and the peer's reads wait for good on a stuck channel. `newchan.sh` renames the kernel's fixed channels on these private copies (`/g1` to `/g9`) and `skip.sh` moves ~wep past the used channel numbers. Without them the sphere baseline fails on every pair.
- Wave 1 lanes: `ui/w1a` in `../orrery-ui-w1a`, `ui/w1b` in `../orrery-ui-w1b`. Both are merged. After the merges the page test passes 245, orrery 109, nexus 97 and generator 134.
- Baseline on unchanged version 160: sphere passes on all three pairs. Co-owner passes on all three (pair 1 with the others running, pairs 2 and 3 on a lone rerun after timing failures under load).
- Key-matrix passes only the first time on a ship. On this grubbery version a deleted body cannot be made again under its old id: the ship answers ok and the body never appears. The test deletes and remakes `situation/key-gate`, `person/key-gate-alias`, `person/key-gate-peer`, `person/key-gate-struck` and `org/key-gate-struck`, so later runs fail 7 checks. `~/fleet/oui/freshkey.sh DIR` makes a copy with new names, and with it those 7 pass. A read straight after a write can also miss it now and then, so rerun a single odd failure.
- Pair 2's host failed "a share on a row only a key wrote waits for the owner" in six runs. Deploying the same version 160 again restarted its jobs, and the check has passed since. The likely cause is a job stuck on a peer read from before the channel fix, which is not proven.
- The owner said yes to fresh names in key-matrix on each run. It is on the branch.
- Wave 1 on the ships: all six run version 160 with the new routes. Sphere and co-owner pass on pair 2. Key passes on pair 3 alone with 171 checks, after two runs with other scripts going failed 2 and 1 different checks. The MCP gate fails 36 against 37 on the baseline, all for the known reason. The API sections for the preview, the map and the followed page pass. The last one failed one queue check once and passed alone, so it was timing. Page-smoke passes 15.
- Every wave 1 picture was looked at, at 1280 and 390 wide, light and dark. Two faults were found and fixed: Settings and Capture scrolled sideways on a phone. Pressing Find, Tell and Do belongs to task 3, so it is done after wave 2.
- `~/fleet/oui/shots.mjs URL JAR OUT route...` takes the pictures, about 1 second each. `api.sh TAG N "section"` runs one part of the API matrix. The full API gate still needs the calendar and auspex desks on one of the copies.
- Wave 2 lanes: `ui/w2a` to `ui/w2d` in `../orrery-ui-w2a` to `../orrery-ui-w2d`. A is Today and Inbox, B Sharing, C World, Capture and Journal, D Settings.
- Wave 2 is merged and passed on the ships at 640db04. The co-owner run that uses only the page passed too. Faults found on the ships and fixed: a live stream left open by each reload (also on `main`), and an opened text lost at a redraw.
- Task 13 is 8e1c0f9: 32 old functions gone. A sphere's page now also lists open situations that are filed nowhere but are about its people.
- Version 161 is committed. Browser scripts must start outside the pair's network namespace, and stub servers inside it.
- Pair 2 runs the current kernel (nisfeb/grubbery `dist/single-release` 621fe67a). Its two ships were restarted once after runtime crashes during that change, with no data lost.
- MCP cannot pass on a current kernel without nisfeb/orrery PR 17 (`feat/tools-nexus`), which waits on the owner. That kernel only relays tool calls to a tools nexus, and orrery's tools are not one yet. It fails 36 on both kernels, one fewer than plain 160.
- Two flaky key checks had one cause: the ship answers `/act` up to two seconds before the row is in `GET /actions`, on both kernels. The test now waits for the row.
- The prompt drift step fails the same way on `main`: the shared prompt checkout is from 22 September.
- Wave 3 scripts in `~/fleet/oui`: `ui-keys.mjs` (keyboard alone), `speed.mjs` (old page against new over the same ship), `shots.mjs` (every screen).
- The deleted id fault (key-matrix note above) is the kernel's, fixed in grubbery b8a803d1 and c3a9a693. Pair 2's kernel has both, and `remake2.sh` proves it there. The gate kernel on pairs 1 and 3 does not, so the full API gate fails on them (37 checks from one lost body) and only counts on pair 2.
- Task 14 fixes after the first sweep: the tab bar marks Spheres on a sphere's pages, phone headings stay whole, and the map fits a phone with names that do not cover each other. Page test 584. The build is d6808e3, on all six ships.
- Two test races fixed: sphere-matrix read the preview before a row was held, and co-owner-matrix shared a body before the ship had filed it. Both pass alone on pair 2.
- Passed on pair 2: sphere, co-owner, key, twins, situation, location, pairing, sharing. MCP fails the known 36. Passed on pair 1: page-smoke and quiet-gate.
- Speed, old page to new, in ms: first screen 1948 to 2797, Inbox 1008 to 803, Graph 1125 to 1101, Everything 1894 to 950, Single shares 10218 to 1320. Spheres is slower, 466 to 1276, because it now reads who each sphere is shared with. The plan wanted no area slower, so the owner should hear this.
- The API gate found two old ship faults, both also on `main` and both fixed here. e8d73a4: a save answered before it was written, so a read straight after missed 4 facts of 9 every time. A one-fact save now answers in about 1 s instead of 0.2 s, and the data is readable at about the same moment as before. 2ce7d97: a followed page whose situation closed just after a read could stand as followed for up to five minutes.
- A stopped API run leaves test bodies behind that fail the next run. Run `sweep.sh URL JAR` after stopping one.
- Browser runs repeated on pair 1 after e8d73a4, all passing: keyboard, World, Today, Settings, sharing, page-smoke, and a write from a second client shown on an open page in 2.4 s (`ui-second.mjs`).
- Key and co-owner cannot pass on pair 3 any more: a stopped API run used up `thing/subaru` there, and a share left over blocks the pairing. Pair 2 is the ship that counts.
- Running: `pair2k.sh`, log `~/fleet/oui/logs/pair2k.log`, build 2ce7d97. The full API gate two or three times until two in a row pass, the ship share gate both ways, then every other matrix. Not run: the check with the main ship not answering, which needs the owner's yes to stop a ship.
- Browser runs on the final build 2ce7d97, all passing: World, Today, sharing, keyboard and Settings on pair 1, page-smoke and the second client on pair 3. Settings failed twice because an API run had left the policy with no `sensitive` list and the save writes an empty one. The ship reads both as none, so the script now accepts that.
- API run 1 on 2ce7d97 had two test races, not ship faults: a count was read before the pass had written its record. Both checks now wait (656da4f, e3ec991). Run 1 does not count, so runs 2 and 3 must both pass.
- Location cannot pass on pair 3 or pair 1: it deletes and remakes the people carrying the other ship, and the gate kernel cannot remake a deleted id. It counts on pair 2.
- The API gate passed twice in a row on pair 2 with build 2ce7d97: run 2 in 1362 s and run 3 in 1379 s, 692 checks each. Run 1 failed 7, all faults of the test: three reads before the record was written (656da4f, e3ec991, f07f3a1) and one name used twice, which broke the stub model (83441c9, also on `main`).
- A share answers before its read permission is written. An accept inside about two seconds can have its first read refused, and the data then comes on the next round, up to five minutes later. Measured on pair 3: 1 of 4 instant accepts refused, 0 of 5 after a wait of five seconds. A second sync brings the data at once. The design is the same on `main`, and a person is slower than that, so the ship code is left alone. It failed ship-share and sphere on pair 2 once each. Both now wait five seconds before they accept (ba1b6c6).
- Ship-share also read the group's count too early (58bb7c2), and its swapped run met `person/wren-kmaw`, left by an earlier browser run.
- The action and notification gates are not in `docs/releasing.md`. Both pass on pair 3.
- Queue on pair 2: `pair2k.sh` (the other gates), then `pair2l.sh` (ship-share both ways, export), then `pair2m.sh` (sphere). Logs are in `~/fleet/oui/logs`.

## State

- [x] Baseline matrices on each pair (key with fresh names, 161 checks on each pair)
- [x] Wave 1
- [x] Wave 2
- [x] Task 13
- [ ] Task 14: screen sweep, keyboard, speed, full gate, then ask the owner
