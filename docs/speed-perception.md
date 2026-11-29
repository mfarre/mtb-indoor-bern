# Speed perception: trees close to the trail

Research reviewed on 29 November 2026.

Nearby trunks, undergrowth and ground detail are promising ways to make speed easier to judge. Their proximity, contrast and placement matter more than simply filling the scene with trees. **This milestone documents research and a proposed comparison; it does not establish that a vegetation change has improved braking or perceived speed in MTB Indoor - Bern.**

## Evidence and its limits

In a virtual steering experiment, Kountouriotis and colleagues manipulated ground optic flow independently of travel speed and visible path edges. Steering responded to the flow manipulation. Ground motion therefore contributes to vehicle control even when the road remains clearly visible. This supports testing reliable visual motion cues around the rider, but does not establish an ideal tree density for an MTB game. [The need for speed: global optic flow speed influences steering](https://pmc.ncbi.nlm.nih.gov/articles/PMC4892451/).

A roadside-tree experiment provides an important qualification. Forty-four simulator participants drove configurations with different tree offsets and spacing. Trees nearer the road were associated with lower speeds; changing the spacing between trees did not affect speed. This was a car-driving experiment, so its distances should not become MTB clearance rules. The useful distinction is proximity versus density, and the result should not be treated as a prediction for every rider. [Calvi, 2015: primary research abstract](https://iris.uniroma3.it/handle/11590/174329).

## References from other games

The official Descenders forest screenshot was visually inspected. It places large trunks near the foreground, smaller trees deeper into the scene and low vegetation beside textured dirt. The riding line and next landing remain distinguishable. Another official image uses close foliage and a bank beside an open dirt corridor. These are observations of still-image composition, not measurements of speed perception or footage-based analysis of camera movement. [Forest screenshot](https://noodlecake.com/wp-content/uploads/2022/06/iPhone_Plus-8.jpg), [trail screenshot](https://noodlecake.com/wp-content/uploads/2022/06/iPhone_Plus-5.jpg).

Riders Republic also uses woodland biking in its official presentation. PlayStation's editorial description specifically highlights first-person speed and wooded MTB sections. This is promotional commentary, not a developer finding that trees alone produce the effect. [Official Riders Republic page](https://www.playstation.com/en-us/games/riders-republic/).

Descenders separately describes bike physics and consequences for repeated crashes. That separation matters: scenery can communicate motion and risk; handling and crash mechanics give braking a purpose. [Official publisher description](https://noodlecake.com/games/descenders/).

## Proposed direction

Our design inference is to spend detail on the visible trail edges:

- Place irregular groups of grounded trunks, ferns, grass and small rocks near naturally wooded sections. Retain open meadows and village surroundings.
- Preserve the usable riding corridor and a visible margin beyond it. Check trunk radius, branches and camera clearance, especially around tight bends; keep the apex and exit readable.
- Combine foreground, middle-distance and distant references. Terrain and trail must join correctly so their depth cues remain credible.
- Keep placements stable and reuse geometry. Prioritize a few useful nearby references before increasing density throughout the scene.

These are visual-design proposals. Decorative trees do not mechanically force braking, particularly while the rider follows a fixed line. This work does not introduce tree collisions. Existing corner-grip and braking consequences must remain understandable and consistent.

## A controlled follow-up

Record matched runs with vegetation changes disabled and enabled, using the same route, speed, field of view, camera, lighting, resolution and frame rate. Include several speeds and both straight and curved sections. Ask riders to compare perceived speed and braking decisions without changing the physics between runs.

Record median and 95th-percentile frame time, draw calls and visible popping against the baseline. The current frame-rate target is the performance budget: additional scenery should fit it rather than trade smooth motion for density. Review corridor and branch clearances in moving captures before accepting placements. Still images can demonstrate placement; they cannot demonstrate improved speed perception.
