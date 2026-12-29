(function (global) {
  "use strict";

  const CoralBuilder = (global.CoralBuilder = global.CoralBuilder || {});

  CoralBuilder.Config = {
    loop: {
      maxDeltaSeconds: 0.05,
      fpsUpdateInterval: 0.4,
    },
    ocean: {
      surfaceColor: "#1b9bb3",
      upperMidColor: "#0e6485",
      lowerMidColor: "#083c5c",
      deepColor: "#031b2e",
      surfaceShimmerAlpha: 0.18,
    },
    lightRays: {
      count: 6,
      minWidth: 70,
      maxWidth: 180,
      alpha: 0.075,
      swaySpeed: 0.35,
    },
    bubbles: {
      count: 34,
      minRadius: 2,
      maxRadius: 9,
      minSpeed: 22,
      maxSpeed: 68,
    },
    plankton: {
      count: 55,
      minRadius: 0.8,
      maxRadius: 2.3,
      driftSpeed: 12,
    },
    seabed: {
      heightRatio: 0.14,
      minHeight: 74,
      maxHeight: 130,
      sandTopColor: "#c8a97e",
      sandBottomColor: "#8b6d4b",
      ridgeBackColor: "#062c44",
      ridgeFrontColor: "#083854",
      kelpCount: 16,
    },
  };
})(window);
