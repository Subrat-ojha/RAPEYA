# Credits

The skinned villager characters and animation data in `src/assets/` are CC0 1.0 (public domain, no attribution required). Sources are credited here for provenance:

- `src/assets/villager.glb` — "Rigged male camper in plaid flannel shirt (Meshy)" ([vibeassets.io](https://vibeassets.io/a/zpepqtthci)), includes Walk and Run clips.
- `src/assets/villager-alt.glb` — "Rigged middle-aged man in navy quarter-zip and jeans" ([vibeassets.io](https://vibeassets.io/a/grzp782xf7)).
- `src/assets/villager-woman.glb` — "Michelle" character model from the three.js examples (`examples/models/gltf/Michelle.glb`, originally from Adobe Mixamo; use subject to the Mixamo terms).
- `src/assets/villager-clips.glb` — armature and animation clips extracted from "Cartoon game show host in sequined tuxedo" ([vibeassets.io](https://vibeassets.io/a/tm1p0ui12r)); only the clip library is kept, and the clips are retargeted onto the realistic skeletons at runtime in `src/retarget.js`.

The character meshes were cleaned with glTF-Transform (weld + meshoptimizer simplify + material cleanup) and inlined into the single-file build by Vite.

Other existing assets (lantern, textures) remain under their original licenses as noted in the source comments.
