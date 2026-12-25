# Page overhaul: progress

- Branch `feat/ui-overhaul`, made from local `main` f9344e4. The baseline is page 204, orrery 107 and nexus 95, all passing.
- Test ships: three pairs of my own copies. Pair 1 is dep-3 (8202) and wep-1 (8207), pair 2 is dep-4 (8203) and wep-2 (8208), pair 3 is dep-5 (8204) and wep-3 (8209). The scripts are in `~/fleet/oui`: `pair-up.sh N`, `deploy.sh N host|peer CODE` and `run.sh TAG N DIR job...`. Test scripts run inside the pair's private network, so stub ports cannot collide. Drop them with `FLEET_WHO=orrery-ui fleet drop <id>` after the owner has looked.
- A new pair needs `newchan.sh N` and `skip.sh N` once after `pair-up.sh N`. The two snapshots disagree about old message numbers, so the host confirms a new ~wep's first messages and drops them as repeats, and the peer's reads wait for good on a stuck channel. `newchan.sh` renames the kernel's fixed channels on these private copies (`/g1` to `/g9`) and `skip.sh` moves ~wep past the used channel numbers. Without them the sphere baseline fails on every pair.
- Wave 1 lanes: `ui/w1a` in `../orrery-ui-w1a`, `ui/w1b` in `../orrery-ui-w1b`.

## State

- [ ] Baseline matrices on each pair
- [ ] Wave 1
- [ ] Wave 2
- [ ] Wave 3
