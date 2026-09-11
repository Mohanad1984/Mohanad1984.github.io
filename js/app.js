// Partikel-Hintergrund (tsParticles 2.x); nur laden, wenn die Bibliothek vom CDN gekommen ist.
if (typeof tsParticles !== 'undefined') {
  tsParticles.load('tsparticles', {
    fullScreen: { enable: false },
    particles: {
      number: { value: 120, density: { enable: true, area: 800 } },
      size: { value: 3 },
      move: { enable: true, speed: 2 },
      color: { value: '#00bfff' },
      links: { enable: true, distance: 150, color: '#00bfff', opacity: 0.5, width: 1 },
      opacity: { value: 0.7 }
    },
    interactivity: {
      events: { onHover: { enable: true, mode: 'grab' }, onClick: { enable: true, mode: 'push' } },
      modes: {
        grab: { distance: 140, links: { opacity: 1 } },
        push: { quantity: 4 }
      }
    }
  });
}
