# Celly: local holographic lab

This pass updates the existing lab, not a separate app. No publish or data migration is part of the change.

| Workstream | Risk to address | Acceptance check |
| --- | --- | --- |
| Tracking | A visually held pose must not count as a live gesture, and old worker/camera callbacks must not affect a new session. | Deterministic pinch, occlusion, reacquisition, worker and camera tests. |
| 3D | A detailed hand must follow the same points as its cursor. Adding a downloadable rig or smoothing in screen and render space can break alignment. | Use local geometry; exercise palm turns, pinches and fast moving fixtures; compare projected index tip with the pointer. Keep cell part IDs and gestures unchanged. |
| Offline | A warmed browser cache can conceal remote or missing assets. | Fresh Chromium context against the built loopback app; block any non-loopback request and exercise tracking, navigation, and local study features. |
| Interface | A camera status change must be readable without color; overlays must not block touch and pointer fallbacks. | Desktop and phone checks of the existing lab, onboarding, study and controls. |

Baseline: 198 unit tests and TypeScript passed before edits. Synthetic poses and a fake camera do not measure real-webcam accuracy, lighting robustness or user-perceived latency.
