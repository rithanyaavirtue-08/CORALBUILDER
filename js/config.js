(function (global) {
  "use strict";

  const CoralBuilder = (global.CoralBuilder = global.CoralBuilder || {});

  CoralBuilder.Config = {
    loop: {
      maxDeltaSeconds: 0.05,
      fpsUpdateInterval: 0.4,
    },
    ocean: {
      surfaceColor: "#24b7cc",
      upperMidColor: "#0e7599",
      lowerMidColor: "#07476b",
      deepColor: "#031e36",
      surfaceShimmerAlpha: 0.24,
      causticAlpha: 0.12,
    },
    lightRays: {
      count: 7,
      minWidth: 65,
      maxWidth: 175,
      alpha: 0.085,
      swaySpeed: 0.36,
    },
    plankton: {
      count: 65,
      minRadius: 0.9,
      maxRadius: 2.5,
      driftSpeed: 13,
    },
    bubbles: {
      ambientCount: 28,
      streamRate: 2.4,
      minRadius: 2,
      maxRadius: 9.5,
      minSpeed: 24,
      maxSpeed: 74,
    },
    diver: {
      maxSpeed: 250,
      acceleration: 1050,
      drag: 6.2,
      topMargin: 50,
      sideMargin: 34,
      bottomMargin: 28,
      bobAmplitude: 3.5,
      bobFrequency: 2.4,
      maxTiltRadians: 0.24,
      bubbleIntervalIdle: 1.1,
      bubbleIntervalMoving: 0.42,
    },
    coralCatalog: [
      {
        id: "brain",
        name: "Brain Coral",
        shortName: "Brain",
        hotkey: "1",
        initialCount: 5,
        primaryColor: "#f4a261",
        accentColor: "#ffe8a3",
      },
      {
        id: "staghorn",
        name: "Staghorn Coral",
        shortName: "Staghorn",
        hotkey: "2",
        initialCount: 6,
        primaryColor: "#ff6b6b",
        accentColor: "#ffd166",
      },
      {
        id: "mushroom",
        name: "Mushroom Coral",
        shortName: "Mushroom",
        hotkey: "3",
        initialCount: 5,
        primaryColor: "#ff758f",
        accentColor: "#ffd6e0",
      },
      {
        id: "seaFan",
        name: "Sea Fan",
        shortName: "Sea Fan",
        hotkey: "4",
        initialCount: 4,
        primaryColor: "#ff9f1c",
        accentColor: "#ffe066",
      },
      {
        id: "table",
        name: "Table Coral",
        shortName: "Table",
        hotkey: "5",
        initialCount: 3,
        primaryColor: "#2ec4b6",
        accentColor: "#9bf6e8",
      },
    ],
    damagedReef: {
      bleachedColors: {
        base: "#c8d0d6",
        highlight: "#e5ecf0",
        shadow: "#8b98a3",
        crack: "#6c7a86",
      },
      sections: [
        {
          id: "damaged-west",
          name: "West Ridge",
          xRatio: 0.13,
          requiredSpecies: "brain",
          slots: [
            { id: "west-1", offsetX: -24, offsetY: 0 },
            { id: "west-2", offsetX: 24, offsetY: 4 },
          ],
        },
        {
          id: "damaged-shelf",
          name: "Sunken Shelf",
          xRatio: 0.315,
          requiredSpecies: "staghorn",
          slots: [
            { id: "shelf-1", offsetX: -24, offsetY: 2 },
            { id: "shelf-2", offsetX: 24, offsetY: -2 },
          ],
        },
        {
          id: "damaged-atoll",
          name: "Center Atoll",
          xRatio: 0.5,
          requiredSpecies: "mushroom",
          slots: [
            { id: "atoll-1", offsetX: -24, offsetY: 0 },
            { id: "atoll-2", offsetX: 24, offsetY: 3 },
          ],
        },
        {
          id: "damaged-terrace",
          name: "Tidal Terrace",
          xRatio: 0.685,
          requiredSpecies: "seaFan",
          slots: [
            { id: "terrace-1", offsetX: -24, offsetY: -1 },
            { id: "terrace-2", offsetX: 24, offsetY: 3 },
          ],
        },
        {
          id: "damaged-lagoon",
          name: "East Lagoon",
          xRatio: 0.87,
          requiredSpecies: "table",
          slots: [
            { id: "lagoon-1", offsetX: -24, offsetY: 2 },
            { id: "lagoon-2", offsetX: 24, offsetY: 0 },
          ],
        },
      ],
    },
    scoring: {
      correctPlacement: 100,
      streakBonus: 25,
      sectionBonus: 150,
      incorrectPenalty: 15,
      levelClearBonus: 300,
    },
    levels: [
      {
        id: 1,
        name: "Calm Lagoon",
        subtitle: "Restore all 5 damaged reef sections to unlock Level 2.",
        hasCurrents: false,
        coralCounts: {
          brain: 5,
          staghorn: 6,
          mushroom: 5,
          seaFan: 4,
          table: 3,
        },
        sections: null, // Uses damagedReef.sections
      },
      {
        id: 2,
        name: "Ocean Current Challenge",
        subtitle: "Swim against shifting ocean currents to restore the outer reef!",
        hasCurrents: true,
        current: {
          baseSpeed: 105,
          surgeAmplitude: 55,
          cyclePeriod: 7.5,
          verticalAmplitude: 24,
        },
        coralCounts: {
          brain: 4,
          staghorn: 5,
          mushroom: 4,
          seaFan: 5,
          table: 4,
        },
        sections: [
          {
            id: "l2-crest",
            name: "Current Crest",
            xRatio: 0.13,
            requiredSpecies: "staghorn",
            slots: [
              { id: "l2-crest-1", offsetX: -30, offsetY: 1 },
              { id: "l2-crest-2", offsetX: 0, offsetY: -2 },
              { id: "l2-crest-3", offsetX: 30, offsetY: 2 },
            ],
          },
          {
            id: "l2-valley",
            name: "Drift Valley",
            xRatio: 0.315,
            requiredSpecies: "brain",
            slots: [
              { id: "l2-valley-1", offsetX: -24, offsetY: 1 },
              { id: "l2-valley-2", offsetX: 24, offsetY: 3 },
            ],
          },
          {
            id: "l2-arch",
            name: "Surge Arch",
            xRatio: 0.5,
            requiredSpecies: "seaFan",
            slots: [
              { id: "l2-arch-1", offsetX: -30, offsetY: 0 },
              { id: "l2-arch-2", offsetX: 0, offsetY: 3 },
              { id: "l2-arch-3", offsetX: 30, offsetY: 0 },
            ],
          },
          {
            id: "l2-eddy",
            name: "Eddy Basin",
            xRatio: 0.685,
            requiredSpecies: "mushroom",
            slots: [
              { id: "l2-eddy-1", offsetX: -24, offsetY: 2 },
              { id: "l2-eddy-2", offsetX: 24, offsetY: -1 },
            ],
          },
          {
            id: "l2-dropoff",
            name: "Outer Dropoff",
            xRatio: 0.87,
            requiredSpecies: "table",
            slots: [
              { id: "l2-dropoff-1", offsetX: -24, offsetY: 0 },
              { id: "l2-dropoff-2", offsetX: 24, offsetY: 2 },
            ],
          },
        ],
      },
    ],
    seabed: {
      heightRatio: 0.16,
      minHeight: 86,
      maxHeight: 150,
      sandTopColor: "#dfc08d",
      sandMidColor: "#c59f6b",
      sandBottomColor: "#8a6845",
      ridgeFarColor: "#073452",
      ridgeNearColor: "#094366",
      pebbleCount: 48,
      rockCount: 9,
      seaPlantCount: 24,
      coralClusterCount: 12,
    },
    palettes: {
      rocks: [
        { base: "#3a4c63", highlight: "#58718f", shadow: "#233042", moss: "#2d8a7e" },
        { base: "#4c4660", highlight: "#6d6588", shadow: "#2d293d", moss: "#3b967c" },
        { base: "#35535c", highlight: "#517c87", shadow: "#1e3239", moss: "#4ca684" },
      ],
      corals: {
        staghorn: [
          { main: "#ff6b6b", tip: "#ffd166", shadow: "#b83b4a" },
          { main: "#ff8c42", tip: "#ffe08a", shadow: "#bd5120" },
          { main: "#d96bff", tip: "#ffb8f8", shadow: "#8733b0" },
        ],
        brain: [
          { base: "#f4a261", ridge: "#ffe8a3", groove: "#b3582d" },
          { base: "#e76f8a", ridge: "#ffc2d1", groove: "#9c3351" },
          { base: "#2ec4b6", ridge: "#9bf6e8", groove: "#137a72" },
        ],
        tube: [
          { body: "#ff5d8f", rim: "#ffcad4", dark: "#9e244c" },
          { body: "#845ec2", rim: "#d5bdfc", dark: "#4b2e83" },
          { body: "#00bbf9", rim: "#9ef0ff", dark: "#006994" },
        ],
        seaFan: [
          { stem: "#ff9f1c", glow: "#ffe066" },
          { stem: "#ff4d6d", glow: "#ffb3c1" },
          { stem: "#c77dff", glow: "#e0aaff" },
        ],
        anemone: [
          { base: "#ff758f", tip: "#fff07c" },
          { base: "#5e60ce", tip: "#64dfdf" },
          { base: "#ff8552", tip: "#ffdfba" },
        ],
      },
      seaPlants: [
        { hue: 152, sat: 64, light: 36 },
        { hue: 166, sat: 68, light: 34 },
        { hue: 140, sat: 56, light: 38 },
        { hue: 174, sat: 62, light: 35 },
      ],
    },
  };
})(window);
