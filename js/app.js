tsParticles.load("tsparticles", {
  particles: {
    number: { value: 120 },
    size: { value: 3 },
    move: { enable: true, speed: 2 },
    color: { value: "#00bfff" },
    line_linked: { enable: true, distance: 150, color: "#00bfff", opacity: 0.5, width: 1 },
    opacity: { value: 0.7 }
  },
  interactivity: {
    events: { onhover: { enable: true, mode: "grab" }, onclick: { enable: true, mode: "push" } },
    modes: {
      grab: { distance: 140, line_linked: { opacity: 1 } },
      push: { quantity: 4 }
    }
  }
});
document.getElementById("cookie-accept").addEventListener("click", function() {
  document.getElementById("cookie-notice").style.display = "none";
});
