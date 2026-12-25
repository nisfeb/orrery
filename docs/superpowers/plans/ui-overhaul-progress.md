# Page overhaul: progress

- Branch `feat/ui-overhaul`, made from local `main` f9344e4. The baseline is page 204, orrery 107 and nexus 95, all passing.
- Test ships: three pairs of my own copies. Pair 1 is dep-3 (8202) and wep-1 (8207), pair 2 is dep-4 (8203) and wep-2 (8208), pair 3 is dep-5 (8204) and wep-3 (8209). The scripts are in `~/fleet/oui`: `pair-up.sh N`, `deploy.sh N host|peer CODE` and `run.sh TAG N DIR job...`. Test scripts run inside the pair's private network, so stub ports cannot collide. Drop them with `FLEET_WHO=orrery-ui fleet drop <id>` after the owner has looked.
- A new pair needs `newchan.sh N` and `skip.sh N` once after `pair-up.sh N`. The two snapshots disagree about old message numbers, so the host confirms a new ~wep's first messages and drops them as repeats, and the peer's reads wait for good on a stuck channel. `newchan.sh` renames the kernel's fixed channels on these private copies (`/g1` to `/g9`) and `skip.sh` moves ~wep past the used channel numbers. Without them the sphere baseline fails on every pair.
- Wave 1 lanes: `ui/w1a` in `../orrery-ui-w1a`, `ui/w1b` in `../orrery-ui-w1b`. Both are merged. After the merges the page test passes 245, orrery 109, nexus 97 and generator 134. The merged branch has not been on a ship yet.
- Baseline on unchanged version 160: sphere passes on all three pairs. Co-owner passes on all three (pair 1 with the others running, pairs 2 and 3 on a lone rerun after timing failures under load).
- Key-matrix passes only the first time on a ship. On this grubbery version a deleted body cannot be made again under its old id: the ship answers ok and the body never appears. The test deletes and remakes `situation/key-gate`, `person/key-gate-alias`, `person/key-gate-peer`, `person/key-gate-struck` and `org/key-gate-struck`, so later runs fail 7 checks. `~/fleet/oui/freshkey.sh DIR` makes a copy with new names, and with it those 7 pass. A read straight after a write can also miss it now and then, so rerun a single odd failure.
- Pair 2's host failed "a share on a row only a key wrote waits for the owner" in six runs. Deploying the same version 160 again restarted its jobs, and the check has passed since. The likely cause is a job stuck on a peer read from before the channel fix, which is not proven.
- Paused before the first wave 1 deploy: the seven reused-name checks failed more than three times on plain version 160, so the owner decides whether key-matrix may use fresh names on each run.

## State

- [x] Baseline matrices on each pair (key with fresh names, 161 checks on each pair)
- [ ] Wave 1
- [ ] Wave 2
- [ ] Wave 3
