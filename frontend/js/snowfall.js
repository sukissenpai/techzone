(() => {
  const layer = document.querySelector('.snowfall-layer') || document.createElement('div');
  layer.classList.add('snowfall-layer');
  layer.setAttribute('aria-hidden', 'true');
  const flakes = [];

  const addFlakes = () => {
    layer.replaceChildren();
    flakes.length = 0;
    const count = window.innerWidth < 700 ? 18 : 34;
    for (let i = 0; i < count; i += 1) {
      const flake = document.createElement('span');
      flake.className = 'snowfall-flake';
      const size = 3 + Math.random() * 5;
      flake.style.setProperty('--snow-size', `${size}px`);
      flake.style.setProperty('--snow-opacity', `${0.42 + Math.random() * 0.42}`);
      const particle = {
        element: flake,
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        size,
        speed: 0.55 + Math.random() * 0.95,
        drift: -0.22 + Math.random() * 0.44
      };
      flake.style.transform = `translate3d(${particle.x}px, ${particle.y}px, 0)`;
      flakes.push(particle);
      layer.append(flake);
    }
  };

  const animate = () => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    flakes.forEach(flake => {
      flake.y += flake.speed;
      flake.x += flake.drift;
      if (flake.y > height + flake.size) {
        flake.y = -flake.size;
        flake.x = Math.random() * width;
      }
      if (flake.x < -flake.size) flake.x = width + flake.size;
      if (flake.x > width + flake.size) flake.x = -flake.size;
      flake.element.style.transform = `translate3d(${flake.x}px, ${flake.y}px, 0)`;
    });
    window.requestAnimationFrame(animate);
  };

  addFlakes();
  if (!layer.isConnected || layer.parentElement !== document.documentElement) {
    document.documentElement.append(layer);
  }
  window.requestAnimationFrame(animate);

  let resizeTimer;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(addFlakes, 180);
  }, { passive: true });

})();
