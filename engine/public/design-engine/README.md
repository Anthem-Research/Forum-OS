# PARC Procedural Design Engine
Shared runtime, v0.3.0. The existing botanical study is the laboratory. Island Studio is the first game integration. Both load `botany.js`; Studio loads `world-design.js` for the renderer-independent mesh and spatial rules. No third-party assets.

## Runtime modules

- `botany.js`: seeded 3D space-colonization graph with branch radii and crown envelopes.
- `world-design.js`: habitat sampling, botanical graph-to-mesh translation, terrain material and secondary landform fields, architectural grammar, settlement site scoring, grounded paths, and berry regeneration rate. Meshes contain typed position, normal, colour and optional line arrays; the library is independent of WebGL.
- `index.html`: laboratory for inspecting and exporting botanical morphology and illustrations. The lab and Studio share the graph implementation; the lab illustration renderer remains independent.

## Game design contract

The game height field remains authoritative; the design engine never resculpts a saved terrain. Landform variation affects only newly created islands. Dry, navigable and level conditions are resolved by the Studio. Forests preserve existing position, scale and seed records. Habitat changes select crown profile, scale and tint; a submerged or steep tree is hidden, not erased. The same terrain-aware eligibility determines timber availability. Freshwater proximity changes moisture and berry replenishment. Settlers retain pathfinding and clearance checks while preferring locations close to water and other homes. New houses store a stable facing; legacy houses use their ID. Footpaths are visual geometry derived from reachable routes, only drawn on valid same-level ground. No save reset or schema migration required.

## Performance and limitations

Tree templates are cached across individuals (three crown profiles, five seed variants, two detail levels). Forests above 120 planted trees use simplified templates; mesh rebuilds are throttled during painting; paths rebuild when the world revision or settlement changes. Tests check deterministic finite geometry, a dense 800-tree geometry budget, terrain and habitat response, existing settlement constraints and save/reopen behaviour. These are stylized environmental rules, not calibrated plant physiology, hydrological simulation, real erosion, temporal tree growth or structural engineering. Native tablet graphics/performance and further aesthetic refinement still require device testing.

## Drawing studio · v0.4
`drawing.html` accepts a photo of a single tree drawing on plain paper. `drawing-analysis.js` performs local paper/ink separation, component cleanup, silhouette-band measurement, trunk proportion, lean and colour sampling. The extracted profile is a bounded input to space-colonization; depth is inferred. It is not general-purpose semantic AI or photogrammetry. The original photo is neither transmitted nor stored. Drawing Studio previews the actual game mesh and supports manual adjustment. The botanical laboratory can also transfer its current parameters as a draft. `species.js` validates immutable versioned named designs, publishes them to same-origin browser storage, and supports portable JSON interchange. Island Studio reads this library; planted trees retain their species ID and the world save embeds the referenced definitions. Different browser profiles or devices require export/import. Device library limit: 24 species. Current support is for trees, not arbitrary objects or animals.
