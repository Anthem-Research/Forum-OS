# Mind Atlas — protocol v1

Mind Atlas extends Home World into a persistent PARC adventure and construction environment. The only directly controlled player character is the child. Autonomous agents use separate, inspectable decision rules.

Kami is the in-game name for the autonomous agents defined in this protocol. The singular and plural are both Kami. Technical identifiers and saved data remain unchanged.

## Portable model

The simulation engine (atlas-sim.js) has no DOM dependency. It accepts plain JSON and exposes agent(), world(), begin(), tick(), run(), paint(), packet(), decode(). A packet contains protocol "mind-atlas", version 1, agents[] and worlds[].

An agent has id, name, body, modules and policy. Body determines energy, sight, locomotion and module capacity. Memory retains observed tiles, long sight increases perception, battery increases capacity, heat shell enables hot terrain, solar recovers energy at charge tiles and radio shares mapped information. Policies gather crystals or explore first.

A world has id, name, width=16, height=10, tiles[160], start, base, weather and goal. Tile codes: 0 grass, 1 forest, 2 sand, 3 water, 4 rock, 5 lava, 6 crystal, 7 charge. Start and base are separate protected markers. Weather affects movement cost or perception. Each run has a finite turn limit. Agents sense locally, choose routes using their observed map, carry a crystal to the station and consume energy. Runs are deterministic. Solo, team and race modes are available.

The four fixed trials are not editable; copying them creates a separate sandbox. Completion unlocks modules. Designs and worlds are persisted in the existing game save, and JSON packets can be exchanged manually. Imported agents require discovered bodies and unlocked modules.

## Scope

Version 1 is a deliberately small, discrete navigation and resource-collection model. It does not simulate consciousness, biological evolution, physics at engineering fidelity, physical deployment, live multiplayer or arbitrary user-authored executable rules. Future versions can add explicit observation/action adapters, richer models, reproducible seeds, external hardware interfaces and collaborative scenarios. Untrusted imported JSON is normalized; it cannot execute code.

The existing home-world URL, PWA identity, local adventures and saved state remain compatible.


## Adventure integration (v5)
The detached studio is no longer loaded. The same native adventure map contains wild Kami encounters, a rival, nursery and four expedition areas accessed from Kami Grove. Existing protocol v1 designs and habitats are migrated without discarding them. A habitat is a walkable scene; editing terrain changes its serialized model and its collision rules immediately. Trial runs display autonomous movement in that same map. Turn-based duels track XP, levels, elemental moves, charge and coins; these are game mechanics, not a scientific model of intelligence. The separate headless simulation continues to implement the protocol for expeditions.


## v6 everyday exploration
Wild Kami roam in 16 encounter sites across existing maps. Befriending a kind adds it to the party once; subsequent encounters give experience. Friendly duels use two choices, an elemental move and Guard, with telegraphed strong attacks. Ten local environmental tasks use the appropriate companion to fetch, grow, light or warm an object, with persistent state changes, experience and coin rewards. The collection selects a companion directly. Existing habitat simulation and saved designs are preserved; advanced trials are optional.


## v7 family adventures
The legacy apple-tree interaction is replaced by a repeatable harvest cycle driven by Rainy → dry weather transitions. Apples are separate from legacy food, sell for 2 coins, and fuel magic flight and family flights. Physical destinations include BI Hotel, Magic shop, Cinema, Witch Island and an explorable cruise ship. Car travel is a parent-driven route with the child as passenger. New state fields are additive; old quest, Kami and habitat records remain intact. Fantasy wildlife includes amphibious walking sharks and kind witches; these are game fiction.
