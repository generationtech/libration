# ADR 0057 — A watched flight can be followed

Status: accepted (2026-12-30). Uses the seam left by [ADR 0030](0030-anchored-scene-frames-are-one-production-kind.md).

## Context

ADR 0030 allowed the map to be held on the Moon, the Sun, and later others, and left aircraft for a later decision. A flight that the user looked up has a place on Earth at every instant, as the ISS has, and "follow the plane" is the first thing one wants from it.

## Decision

- A trackable object has the new kind `flight`. Its id is the address of the aircraft (24 bits, six hex digits), which stays the same for the whole flight. Call signs can change.
- It is there only while that flight is watched, like a planet that is not drawn. When the user stops watching, or watches another flight, the map returns to Earth-fixed.
- Longitude and position lock work as for every other object. North stays up. The map is never turned to the heading of the plane.
- Its place is where it was last heard, moved on along its heading at its last speed for at most five minutes, and then held. A guess for longer would put it somewhere it is not.
- A saved view or a link does not bring a flight back. Its id only means something while it is in the air.

## Consequences

- When a flight is out of reach of receivers, over an ocean for example, the followed map stands still and then jumps when the plane is heard again.
