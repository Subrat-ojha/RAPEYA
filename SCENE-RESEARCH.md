# Reusable browser scenes for Rapeya

Keep the existing map, family, vehicles and NPC schedules. [Rapeya](package.json) uses Three.js r128. Adapt individual JavaScript functions or import GLBs instead of embedding another app, which would bring a second camera and game loop. These are source and license checks, not runtime tests.

## Best starting points

- [3dcity demo](https://the-roshan.github.io/3dcity/) — closest HTML source match. Port individual [wells, bridges and animal builders](https://github.com/The-Roshan/3dcity/blob/main/index.html#L814-L1064) or [huts](https://github.com/The-Roshan/3dcity/blob/main/3dcity1.html#L386) from r134. Keep the [MIT notice](https://github.com/The-Roshan/3dcity/blob/main/LICENSE.txt). Use the shapes as starting points rather than copying the fantasy style.
- [Three.js ocean example, r128](https://github.com/mrdoob/three.js/blob/r128/examples/webgl_shaders_ocean.html) — same version. Try its Sky, sun direction and environment lighting on the existing pond first. Retain the [MIT notice](https://github.com/mrdoob/three.js/blob/r128/LICENSE); verify textures separately. Compare frame time before adding reflection passes to more ponds.
- [EZ-Tree](https://eztree.dev/) — [export GLB models](https://github.com/dgreenheck/ez-tree#about) for roadside trees, with fewer branches in the distance. The [library needs r167+](https://github.com/dgreenheck/ez-tree/blob/main/package.json), so avoid a runtime install. [MIT code](https://github.com/dgreenheck/ez-tree/blob/main/LICENSE); verify bundled textures separately.

## Other examples

- [Cheoma demo](https://cheoma.midagedev.com/) — [MIT](https://github.com/midagedev/cheoma/blob/main/LICENSE). Use its [village planner](https://github.com/midagedev/cheoma/blob/main/src/api/village-plan.js) for outlying rice fields and paths, not the Korean houses. Its [renderer uses r185](https://github.com/midagedev/cheoma/blob/main/package.json).
- [Mistwood Cottage demo](https://mistwood-cottage.vercel.app/) — useful for home lighting, fog and tea steam. [Three r177](https://github.com/amiradeu/mistwood-cottage/blob/main/package.json). [Amira Deuraseh’s project and third-party credits](https://github.com/amiradeu/mistwood-cottage#credits): for covered material, credit the creator, link the source and [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), and identify changes. Check third-party rights separately.
- [Indian Village Scene](https://mint.gg/free-3d-models/indian-village-scene) — listed as CC0, 2.3 MB, one static mesh. A stylized diorama, not a walkable village with separate houses. [VirtualVillageVersion2](https://github.com/Juixe7/VirtualVillageVersion2) is interactive but no clear reuse grant was verified; reference only.

## Photorealistic rural assets

- **Foreground foliage:** [Anthurium Botany 01](https://polyhaven.com/a/anthurium_botany_01) by Rico Cilliers and Rob Tuytel is a tropical shrub with glossy leaves and about 4,000 triangles. For shaded courtyards, start with the 1K glTF download and [Three.js r128’s GLTFLoader](https://github.com/mrdoob/three.js/blob/r128/examples/jsm/loaders/GLTFLoader.js).
- **Rice-field backdrop:** [Rice Paddy Near Bhumeshwar Hill](https://commons.wikimedia.org/wiki/File:Rice_Paddy_Near_Bhumeshwar_Hill.jpg) by Ritu2002 is a 3,264 × 2,448 photograph from Assam, India, not Odisha. Use it behind a fixed-camera scene or on a title screen, not as a 360° sky or walkable terrain.

Both downloads are [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/): you can modify and redistribute them in a commercial game without attribution. [Poly Haven’s terms](https://polyhaven.com/license) exclude website example renders from that grant; use the model and its textures.
