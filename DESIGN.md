# QuotaPilot design

## Alpine Express

The cockpit uses the same illustrated landscape at different scales. Cabin labels give exact balances while motion stays inside one provider’s span of cable. The ridge represents the current page of results and rescales with its largest measurement. Its plane follows a record ID through filtering when possible. The airship and model field share one selection. The lab reads cumulative deliveries from the existing simulation results without influencing its inputs. Native ranges, labelled buttons and text equivalents keep the controls available when motion is paused. The narrow menu omits the decorative preview.

## Flight deck

The plane carries a request. Its trail follows pointer and keyboard input. When the winner changes, the plane leaves the scene and returns with a new route number. The postal ticket repeats the result with the provider name and percentage. The lab uses its own reproducible workload.

- Mist blue, dark coastal ink #173b4a, paper #f5f1e5, ivory #fffbed and red oxide #ad432e. Pair status colors with names and numbers.
- Bodoni Moda for the poster and links, Inter for body text and controls, IBM Plex Mono for captions, figures and code. Local fonts and notices are bundled.
- The opening scene uses 4.3vw margins. Editorial pages use 7.4vw. Fine rules are 1px. Focus rings are 2px. The hero reflows by aspect ratio. Columns stack at 900px and the compact mobile layout starts at 680px.
- The plane follows a curved path above the mountains. The opening and the interactive scene use one SVG, so the plane arrives in position without a media handoff. Its bank and speed ease into the final pose. The cream pointer turns orange on interactive targets. Leave text, crosshair and drag feedback intact. The Intro shortcut and Skip intro button keep playback under user control. The routing chapter seeks through a separate six-second film in either direction. The native vertical scroll remains available throughout the chapters. The four labels double as jump controls.
- No-motion mode uses direct steering, manual chapter selection, static terrain and no automatic intro. The Watch intro button intentionally allows manual playback. Browser visibility and intersection observers limit offscreen animation.
- The opening scroll controls the paper plane and aligns it with the illuminated runway before the console comes into view. The optional guide stays behind the menu. Enter cockpit animates the same scroll range, with a shortcut for reduced motion.

## Alpine Crossing

A route can be read on the flight recorder or followed through a mountain pass. Both use the same trace. The camera follows a smooth centreline, rising over viaducts and banking ahead of each bend. Pointer steering is deliberately bounded so controls never require flying skill. The three gates are fixed chapters in a replay. A user can pause or seek any chapter, inspect the source record and return to the dashboard. The artwork is procedural. It requires no third-party services.

The GPU receives a static mesh in depth bands. The renderer skips bands behind the camera and beyond the visible valley. The far peaks, sky, river, trains and balloons have their own shader behaviour. The glider is projected from 3D vertices on a separate transparent canvas. Its wing trails persist briefly during forward motion. Hidden tabs pause playback, which also silences the soundscape. Day and night share the same terrain. The flight view has a separate light switch so a replay does not change the user's saved cockpit preference.

## Airmail cockpit

The flight deck continues the paper plane, blue sky, warm stone ridges and printed postmark from the opening. The upper view contains the interactive valley. The lower strip resembles a perforated airmail ticket and opens the exact routing record behind the selected flight. Traffic report brings the numeric view up in one action.

The illustrated fallback and tool headers use three planes of depth. The daylight and dusk palettes share terrain profiles. A small build tool renders deterministic mountain profiles, lake reflections, shoreline lights, crag shading and pine silhouettes for wide, portrait and letterhead compositions. The paper texture is generated once in the browser. The cable car, control tower beacon, plane, cloud streaks, birds and postmark belong to the same landscape. Dragging, selecting and playing a trace do not dispatch an API call.

The playback path uses cubic curves. Each miniature aircraft follows the tangent to its path and shrinks as it approaches its destination. The active plane, controls and names remain accessible as HTML elements. During a batch several dispatches may overlap. The optional route tones are synthesized locally after the user enables sound. The audio context closes when the recorder unmounts. Pause motion and the system reduced-motion preference disable decorative travel. Explicit replay still advances the selected record.

- The four overview metrics use the selected request range. The first miniature chart counts requests in 18 equal time intervals. The second shows the last 18 individual outcomes. Latency and token trends use up to 18 recent requests. The main chart spaces requests evenly in chronological order, with local time shown below.
- The quota bars use the smaller remaining percentage across request and token budgets. The detailed view shows both counts and the latest relevant request. All routes have click and keyboard alternatives to dragging.
- Overview, Quotas, History and Playground have direct navigation on desktop. All tools opens a dialog with every destination. At 980 CSS pixels and below the menu opens from a compact button. The landscape can collapse independently of navigation. On narrow displays the route map renders two recent aircraft per provider, dropping to one at 365 pixels and below. The full history stays available.
- Skip to workspace is the first control on the console. Native dialogs support Escape. Focus the plane and press the arrow keys and Enter, or select a provider directly. Pause motion stops decorative animation. System reduced motion is respected.
- The standalone edition generates 40 sample traces with illustrative latency, token use and timestamps. Their initial quota window has about 25 seconds left. The server never generates this history on load.
