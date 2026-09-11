tsParticles.load("tsparticles", {
  particles: {
    number: { value: 100 },
    size: { value: 3 },
    move: { speed: 1 },
    color: { value: "#00bfff" },
    line_linked: { enable: true, distance: 150, color: "#00bfff", opacity: 0.5, width: 1 }
  },
  interactivity: {
    events: { onhover: { enable: true, mode: "repulse" } },
    modes: { repulse: { distance: 100 } }
  }
});
