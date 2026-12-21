# WeedsJS reuse plan for Rapeya

Local source: `Threejs resources/WeedsJS/` · Version 0.24.1 · [Interactive demo](https://maxliebscher.github.io/WeedsJS/) · [Plant library](https://maxliebscher.github.io/WeedsJS/plants.html)

The [local README](Threejs%20resources/WeedsJS/README.md) lists **164 catalog entries, 39 biomes and 29 interactive habitats**. The [MIT license](Threejs%20resources/WeedsJS/LICENSE) permits copying and modification. Retain the copyright and permission notice in copies or substantial portions of the software.

This is a reuse inventory, not a record of installed features. The locations and gameplay below are proposals for Rapeya.

## 1. Grass and ground vegetation

![Hay meadow](Threejs%20resources/WeedsJS/docs/media/hayfield.webp)

- Individual blades, short lawns, tall meadows, hay, fresh growth and dry stems.
- Uneven patches, natural clumps, roadside weeds, clover and wildflowers.
- Grass bending around moving bodies, mowing and regrowth.

**Rapeya:** Plant around Susama Niwas, Baba’s shop, the cricket ground, lanes and field edges. Mask the driveway, stairs and well-worn paths so grass stays out of them.

## 2. Ponds and wetlands

![Water lilies](Threejs%20resources/WeedsJS/docs/media/pond.webp)
![Shallow-water plants](Threejs%20resources/WeedsJS/docs/media/shallows.webp)

- White water lilies, yellow pond lilies, frogbit, duckweed, pondweed and water crowfoot.
- Arrowhead, flowering rush, marsh marigold, sedges, reeds, cattails and yellow iris.
- Bud-to-bloom stages and placement based on water level, depth and current supplied by the game.

**Rapeya:** Plant the shallows and pond margins, leaving open water for fishing. Use wetland plants in low areas during the monsoon. Keep the existing water renderer.

## 3. Agriculture and farming

![Maize](Threejs%20resources/WeedsJS/docs/media/maize.webp)
![Sunflowers](Threejs%20resources/WeedsJS/docs/media/sunflower.webp)

| Group | Available examples |
| --- | --- |
| Grains | Maize, wheat, barley, oats, rye, proso millet, foxtail millet, sorghum, buckwheat |
| Pulses | Lentils, peas, soybeans, field beans, lupins |
| Oil, cover and fibre crops | Mustard, rapeseed, sunflower, flax, oil radish |
| Roots and other crops | Potato, beet, tobacco, hops, Jerusalem artichoke |
| Vines and field borders | Grapevines, poppies, cornflowers, chamomile, brambles and nettles |

The library supports mixed planting, row spacing, broadcast sowing, uneven ripening, wheel-track patterns, storm damage, drought, crop maturity, stubble and straw. Harvest and regrowth support varies by plant and bed type.

**Rapeya:** Keep the existing rice plots and farming gameplay. Rice is not a dedicated catalog species. A paddy adaptation would need rice-shaped plants, flooded plots, bunds and planting patterns rather than simply renaming wheat.

## 4. Home vegetable and fruit gardens

![Tomatoes and peppers](Threejs%20resources/WeedsJS/docs/media/summer-tomatoes.webp)
![Climbing beans and cucumbers](Threejs%20resources/WeedsJS/docs/media/climbing-crops.webp)

- Tomatoes, bell peppers, cucumbers, beans, pumpkins and cabbages.
- Carrots, beetroot and potatoes, including optional underground geometry.
- Figs, strawberries, blueberries, gooseberries, raspberries and redcurrants.
- Individual picking, whole-bed harvesting and regrowth for supported beds.

**Rapeya:** Start with a kitchen garden behind Susama Niwas. Connect harvesting to family routines and inventory only after the beds are placed.

## 5. Flowers and decorative gardens

![Flower garden](Threejs%20resources/WeedsJS/docs/media/cottage.webp)
![Window boxes](Threejs%20resources/WeedsJS/docs/media/window-box.webp)

- Shrub and climbing roses, calendula, dahlias, lavender, daisies and sunflowers.
- Geraniums, trailing pelargoniums and nasturtiums for window boxes.
- Clipped hedges, topiary, flower borders and rose arches.

**Rapeya:** Use selectively around entrances, balconies, the temple and neighbouring homes. Match the real photographs before changing the family home.

## 6. Wall creepers and climbing plants

![Ivy on masonry](Threejs%20resources/WeedsJS/docs/media/ivy.webp)
![Gateway planting](Threejs%20resources/WeedsJS/docs/media/gateway.webp)

- Ivy, Boston ivy, Virginia creeper, honeysuckle, clematis, house vines and climbing roses.
- Wall ferns and stonecrop in masonry joints.
- Vines trained around gates, arches, posts, windows and custom surfaces.

**Rapeya:** Add sparse growth to older walls, fences and boundary posts. Keep doorways, signs and windows clear. [Climber lab](https://maxliebscher.github.io/WeedsJS/climbers.html)

## 7. Woodland and dense vegetation

![Woodland trail](Threejs%20resources/WeedsJS/docs/media/root-trail.webp)

- Wood, ostrich, royal and hart’s-tongue ferns, bracken and fiddleheads.
- Butterbur, giant horsetail, broad leaves and layered undergrowth.
- The woodland lab demonstrates exposed roots, winding trails and planting on meshes.

**Rapeya:** Fill shaded areas behind houses, along quieter lanes, near the temple and beside ponds. Select species and silhouettes appropriate to Odisha rather than importing a European woodland unchanged.

## 8. Moss and weathered surfaces

[Moss lab](https://maxliebscher.github.io/WeedsJS/moss.html)

Use moss, lichens and surface-following growth on rocks, old concrete, wall joints, drains and damp temple boundaries. Use moisture and shade to guide placement rather than covering every surface uniformly.

## 9. Interaction, weather and performance

| System | Proposed use in Rapeya |
| --- | --- |
| Shared wind and gusts | Drive bending and leaf flutter from the village weather. Supply shelter masks around buildings. |
| Moving-body contact | Bend nearby plants around the player, NPCs, Scorpio and Bullet. The contact API supports up to four nearby capsules, not every resident at once. |
| Wetness and drought | Change plant appearance with rain, drying ground and summer heat. |
| Seasonal growth | Coordinate flowering, maturity, mowing and regrowth with village time. |
| Terrain and density masks | Follow slopes, avoid buildings and roads, and keep the fishing bank accessible. |
| Seeded generation | Vary plants while keeping their positions stable across visits. |
| Leaf shading | Use thin-leaf light transmission and canopy shading for more natural foliage. |
| Instancing and detail levels | Reuse plant templates, show detail nearby and simplify distant fields. Limit density and view distance on mobile. |

[Contact lab](https://maxliebscher.github.io/WeedsJS/contact.html) · [Local API guide](Threejs%20resources/WeedsJS/docs/API.md)

## 10. What needs separate work

The inspected catalog does not list dedicated rice, sugarcane, coconut, mango, banyan, banana, bamboo, tulsi or lotus models. Water lilies are not lotus. People, buildings and vehicles are outside the library’s scope.

## Compatibility and integration

| Component | Rapeya | WeedsJS 0.24.1 |
| --- | --- | --- |
| Three.js | 0.128.0 | `>=0.185.1 <0.188.0`, developed against 0.187.0 |
| Renderer | Classic `WebGLRenderer` | Animated fields use `WebGPURenderer` with WebGPU or its WebGL 2 fallback |
| Custom shading | GLSL | TSL for animated fields |

**Not a drop-in dependency.** WebGL 2 fallback still uses `WebGPURenderer`; it does not make the animated materials compatible with Rapeya’s current renderer.

- **Lowest-risk trial:** Use `weedsjs/geometry` in a separate build step with a supported Three.js version. Export a few static plant templates in a format Rapeya can load, then instance them in the existing scene. This does not preserve live WeedsJS wind, contact or growth automatically.
- **Full animation:** Evaluate a renderer upgrade or port the needed effects. Test the existing home, vehicles, water, shadows and mobile performance before changing the whole project.

Sources: [Rapeya package](package.json) · [WeedsJS package](Threejs%20resources/WeedsJS/package.json) · [Geometry API](Threejs%20resources/WeedsJS/docs/API.md#individual-plant-geometry) · [Scene setup](Threejs%20resources/WeedsJS/docs/API.md#scene-setup) · [Costs and limits](Threejs%20resources/WeedsJS/docs/API.md#costs-and-limits)

## Recommended implementation order

1. Trial grass around the home and shop before expanding across the village.
2. Add pond lilies and shoreline vegetation.
3. Improve roadside weeds and worn paths.
4. Add moss and climbing plants to older walls.
5. Adapt the crop system for paddy fields and other local crops.
6. Add kitchen gardens and flowers.
7. Connect wind, rain and moving-body interactions.
8. Connect seasonal growth, harvesting and regrowth to gameplay.
