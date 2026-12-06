# ISS landing-page model

Source: [NASA ISS viewer](https://solarsystem.nasa.gov/gltf_embed/2378/),
provided by the project owner as `ISS_stationary.glb` inside `ISS_stationary.7z`.
Credit: NASA. This is a modified web derivative, not a live position feed or a
representation of the station's current configuration.

The original remains in the uploaded archive; only the optimized derivative is
included in the application. Do not replace the original with this reduced copy.

| Metric | Original | Web derivative |
| --- | ---: | ---: |
| File bytes | 44,495,916 | 2,953,620 |
| Texture bytes before geometry compression | 32,329,712 | 791,160 |
| Mesh primitives | 343 | 27 |
| Triangles | 247,547 | 149,114 |

Reproduce with glTF Transform CLI 4.2.1, installed in a separate tooling directory
so application dependencies and the lockfile stay unchanged:

```sh
gltf-transform optimize ISS_stationary.glb iss-intermediate.glb \
  --compress quantize --texture-compress webp --texture-size 512 \
  --simplify-ratio 0.3 --simplify-error 0.001 --instance false
gltf-transform meshopt iss-intermediate.glb iss.glb
```

The simplifier respects error limits, so its target ratio is not a guarantee.
Small details and texture resolution are reduced for the landing-page scale.
The output uses `EXT_texture_webp`, `KHR_mesh_quantization`, and
`EXT_meshopt_compression`. `HeroISS` configures Three.js's bundled Meshopt decoder;
no external decoder download is needed. Preserve UV coordinates outside [0, 1]
because the original uses repeated textures.

Original SHA-256:
`26dba905b4b7555edbcb0c5f5a61b5c18659f5166076ab27dbb0e64025759fca`

## Focus model

`iss-detail.glb` is loaded only when inspection opens. It restores the original
247,547 triangles, floating-point vertex attributes, and all original texture
dimensions and visible pixels. Textures use lossless WebP and geometry uses
Meshopt byte compression without quantization, simplification, or mesh merging.
The result is 22,771,508 bytes, compared with the previous 4,914,612-byte focus
asset. The landing-page model remains the smaller 2.95 MB version.
The original's 26 textures are at most 1024 pixels per side, so the former 2048
cap did not reduce their dimensions. Restored texture quality comes from removing
lossy WebP compression; no invented or upscaled texture detail is added.

To reproduce, install tooling in an ignored directory, leaving application
dependencies and the lockfile unchanged. Run the script from that directory
so its imports resolve against those tooling dependencies:

```sh
npm install --prefix outputs/model-tools @gltf-transform/cli@4.2.1
cp scripts/restore-iss-detail.mjs outputs/model-tools/restore-iss-detail.mjs
node outputs/model-tools/restore-iss-detail.mjs /path/to/ISS_stationary.glb public/models/iss-detail.glb
```

The script verifies original vertex values, triangle shapes and winding, texture
dimensions, and decoded visible pixels. Meshopt may cyclically rotate a triangle's
indices, preserving its shape and winding. Fully transparent RGB values may be
discarded by WebP, without affecting visible pixels.

The focus scene rotates at 0.12 radians/second (about 52 seconds per turn), pausing
during interaction and respecting reduced-motion preferences. Drag rotates the
view; wheel or two-finger gestures zoom. Panning is disabled to keep the station
centered. Zoom buttons and Reset view are keyboard accessible. Inspection uses
up to 2.5× device pixel ratio and maximum supported texture anisotropy.
Figures in its information panel are
typical real-world values, not live telemetry or the landing-page animation speed.

The scene centers and scales the model from its bounding box. An illustrative
circular orbit completes a revolution every 90 seconds, about 60 times faster
than reality, with a 51.6-degree inclination to Earth's equator. Earth and the
orbit share the same center and base axial tilt. Earth's drag rotation and release
momentum steer the orbital frame with a smooth delayed response; idle spin does
not steer it, and the ISS keeps its own 90-second revolution. This following motion
is an interaction effect rather than orbital precession. The orbit radius is 3.05 scene units versus Earth's 2.42,
exaggerating altitude so the enlarged model clears the globe. No live orbital
elements are used. Reduced-motion preference pauses the ISS at its current phase.

## Hubble inspection model

`hubble.glb` is the user-supplied `hubble_space_telescope.glb`, retained unchanged
(8,146,080 bytes). Embedded glTF metadata identifies **Hubble space telescope** by
**Cybertron B-127**, licensed under **CC BY 4.0**:

- Model: https://sketchfab.com/3d-models/hubble-space-telescope-e22236fab9634c959c0525c7ab9c83d7
- Author: https://sketchfab.com/robo-reboot
- License: https://creativecommons.org/licenses/by/4.0/

The inspection panel credits and links the creator and license. `hubble-preview.png`
is a rendered thumbnail of that model; `iss-preview.png` is a rendered thumbnail
of the existing ISS detail model. The switch card shows the alternative spacecraft.
Selecting it replaces the inspection model and facts, resets the view, and retains
rotation, zoom, loading/retry, and dismissal controls. Hubble loads only when
selected. The selection is shared with the landing page: it replaces the orbiting model,
updates the inspection button, and persists when the inspection dialog is reopened.
Both models use the illustrative 90-second orbit and exaggerated radius/size;
base inclination is 51.6 degrees for ISS and 28.5 degrees for Hubble. A failed
asset load leaves Earth available, and inspection Retry also retries the orbit model.

Hubble facts are approximate educational figures, not live telemetry. Altitude
changes with orbital decay; the panel links NASA's Hubble observatory overview.

## L2 observatories and landing zoom

`jwst.glb` is the supplied `jwst_james_webb_space_telescope.glb`, unchanged
(7,026,368 bytes). Embedded metadata identifies **JWST (james webb space telescope)**
by **Paul (Sketchfab)**, CC BY 4.0:
https://sketchfab.com/3d-models/jwst-james-webb-space-telescope-6c92c08a672640afb58ee44d248fd0fe
The mission panel provides creator, source, and license links.

`roman.glb` is the supplied `Nancy Grace Roman Space Telescope (A).glb`, unchanged
(2,672,000 bytes). The file embeds no author or license metadata; the UI identifies
it as user-supplied. It requires Draco compression decoding. The local glTF decoder
and WASM wrapper in `draco/` come from the installed Three.js distribution; Draco
uses Apache 2.0, included in that directory. No external decoder CDN is required.

`lib/astro/l2.ts` defines an educational Earth-relative frame: Sun at 149.5978707
million km, L2 at 1.5 million km outward from Earth, and separate non-planar halo-like
curves for Webb and Roman. A common rotating frame keeps the Sun/Earth/L2 geometry
in sync: one displayed year takes 900 seconds and a halo cycle takes 450 seconds.
Roman is explicitly a planned orbit. These curve coefficients/phases are design
approximations, not orbital elements, ephemerides, or numerical halo propagation.
Centers share a distance scale; spacecraft display sizes are exaggerated. The
camera follows Earth; the apparent Sun movement is relative to that moving origin.
Reduced-motion preferences pause the simulation; the Pause button also freezes it.

The home-page Ctrl+wheel and +/- journey blends Earth views into the existing
Explorer, with an L2 observatories mode and locally loaded model assets. Native
`inert` prevents pointer and keyboard activation of landing/Explorer controls at
intermediate zoom values. Keyboard +/- and Ctrl+wheel can still reverse the
transition; Escape returns to the landing page. The detailed ISS/Hubble dialog
retains its own controls. Existing links to specific Explorer objects retain their
normal navigation. The hidden landing canvas stops continuous rendering at the
Explorer endpoint, and the L2 canvas is unmounted when returning home.
