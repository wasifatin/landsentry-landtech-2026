/**
 * React Bits — Particles Component (Vanilla JS & Canvas Implementation)
 * Direct vanilla ES module equivalent of @react-bits/Particles-JS-CSS
 * ─────────────────────────────────────────────────────────────────────────────
 * Features:
 *  • 3D perspective drifting field of particles with organic twinkling
 *  • Constellation connecting lines between nearby particles
 *  • Interactive cursor physics: smooth repulsion and proximity velocity
 *  • High-DPI (Retina / 4K) crisp rendering
 *  • Palette-matched:
 *      Dark Mode:  Warm Gold (#C8B48A), Sage (#7F8C6A), Cream (#F5F0E6)
 *      Light Mode: Sage (#7F8C6A), Earth Bronze (#C8B48A), Deep Forest (#1E3B2F)
 *  • Automatic pause on background tab (zero CPU/battery waste)
 */

export class Particles {
  constructor(canvas, options = {}) {
    this.canvas = typeof canvas === 'string' ? document.getElementById(canvas) : canvas;
    if (!this.canvas || typeof this.canvas.getContext !== 'function') return;

    this.ctx = this.canvas.getContext('2d');
    if (!this.ctx) return;

    this.options = {
      particleCount: options.particleCount || 80,
      speed: options.speed !== undefined ? options.speed : 0.35,
      particleSpread: options.particleSpread || 10,
      moveParticlesOnHover: options.moveParticlesOnHover !== undefined ? options.moveParticlesOnHover : true,
      particleColors: options.particleColors || ['#c8b48a', '#7f8c6a', '#f5f0e6'],
      particleColorsLight: options.particleColorsLight || ['#7f8c6a', '#c8b48a', '#1e3b2f'],
      alphaParticles: options.alphaParticles !== undefined ? options.alphaParticles : true,
      disableRotation: options.disableRotation || false,
      connectDistance: options.connectDistance || 105,
      hoverRadius: options.hoverRadius || 135,
      minRadius: options.minRadius || 1.2,
      maxRadius: options.maxRadius || 2.8,
      ...options
    };

    this.particles = [];
    this.mouse = { x: null, y: null };
    this.animationFrameId = null;
    this.isRunning = false;
    this.width = 0;
    this.height = 0;
    this.dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;

    this._boundResize = this.handleResize.bind(this);
    this._boundMouseMove = this.handleMouseMove.bind(this);
    this._boundMouseLeave = this.handleMouseLeave.bind(this);
    this._boundVisibility = this.handleVisibilityChange.bind(this);

    this.init();
  }

  init() {
    this.handleResize();
    this.createParticles();
    this.bindEvents();
    this.start();
  }

  isLightMode() {
    return false;
  }

  getActiveColors() {
    return this.options.particleColors;
  }

  createParticles() {
    const colors = this.getActiveColors();
    this.particles = [];

    for (let i = 0; i < this.options.particleCount; i++) {
      const z = 0.3 + Math.random() * 0.7; // 3D depth layer
      const baseRadius = this.options.minRadius + Math.random() * (this.options.maxRadius - this.options.minRadius);
      const angle = Math.random() * Math.PI * 2;
      const speed = (this.options.speed * 0.5 + Math.random() * this.options.speed) * z;

      this.particles.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        z: z,
        radius: baseRadius * z,
        color: colors[Math.floor(Math.random() * colors.length)],
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        baseVx: Math.cos(angle) * speed,
        baseVy: Math.sin(angle) * speed,
        alpha: 0.25 + Math.random() * 0.55,
        baseAlpha: 0.25 + Math.random() * 0.55,
        twinkleSpeed: 0.01 + Math.random() * 0.03,
        twinklePhase: Math.random() * Math.PI * 2,
      });
    }
  }

  handleResize() {
    if (!this.canvas) return;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = window.devicePixelRatio || 1;

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.position = 'fixed';
    this.canvas.style.top = '0';
    this.canvas.style.left = '0';
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.canvas.style.pointerEvents = 'none';
    this.canvas.style.zIndex = '1';

    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(this.dpr, this.dpr);
  }

  handleMouseMove(e) {
    if (!this.options.moveParticlesOnHover) return;
    this.mouse.x = e.clientX;
    this.mouse.y = e.clientY;
  }

  handleMouseLeave() {
    this.mouse.x = null;
    this.mouse.y = null;
  }

  handleVisibilityChange() {
    if (document.hidden) {
      this.stop();
    } else {
      this.start();
    }
  }

  bindEvents() {
    window.addEventListener('resize', this._boundResize, { passive: true });
    window.addEventListener('mousemove', this._boundMouseMove, { passive: true });
    document.addEventListener('mouseleave', this._boundMouseLeave, { passive: true });
    document.addEventListener('visibilitychange', this._boundVisibility);

    // Watch for theme toggle changes on body
    if (typeof MutationObserver !== 'undefined' && document.body) {
      this.themeObserver = new MutationObserver(() => {
        this.updateColorsForTheme();
      });
      this.themeObserver.observe(document.body, { attributes: true, attributeFilter: ['data-theme'] });
    }
  }

  updateColorsForTheme() {
    const colors = this.getActiveColors();
    this.particles.forEach(p => {
      p.color = colors[Math.floor(Math.random() * colors.length)];
    });
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    if (typeof requestAnimationFrame === 'undefined') return;

    let lastTimestamp = -1;
    const loop = (timestamp) => {
      if (!this.isRunning) return;
      // Prevent infinite synchronous recursion in test environments (e.g. mock requestAnimationFrame)
      if (timestamp === lastTimestamp) return;
      lastTimestamp = timestamp;

      this.render();

      if (this.isRunning) {
        this.animationFrameId = requestAnimationFrame(loop);
      }
    };
    this.animationFrameId = requestAnimationFrame(loop);
  }

  stop() {
    this.isRunning = false;
    if (this.animationFrameId) {
      if (typeof cancelAnimationFrame !== 'undefined') {
        cancelAnimationFrame(this.animationFrameId);
      }
      this.animationFrameId = null;
    }
  }

  render() {
    const { ctx, width, height, mouse, options } = this;
    ctx.clearRect(0, 0, width, height);

    const lineBaseAlpha = 0.16;

    // 1. Draw constellation lines between nearby particles
    const count = this.particles.length;
    for (let i = 0; i < count; i++) {
      const p1 = this.particles[i];
      for (let j = i + 1; j < count; j++) {
        const p2 = this.particles[j];
        const dx = p1.x - p2.x;
        const dy = p1.y - p2.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < options.connectDistance) {
          const lineAlpha = (1 - dist / options.connectDistance) * lineBaseAlpha * Math.min(p1.alpha, p2.alpha);
          ctx.beginPath();
          ctx.strokeStyle = `rgba(200, 180, 138, ${lineAlpha})`;
          ctx.lineWidth = 0.8;
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
      }
    }

    // 2. Update and draw each particle
    for (let i = 0; i < count; i++) {
      const p = this.particles[i];

      // Mouse repulsion interaction
      if (options.moveParticlesOnHover && mouse.x !== null && mouse.y !== null) {
        const dx = p.x - mouse.x;
        const dy = p.y - mouse.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < options.hoverRadius && dist > 0) {
          const force = (1 - dist / options.hoverRadius) * 2.2 * p.z;
          const nx = dx / dist;
          const ny = dy / dist;
          p.vx += nx * force;
          p.vy += ny * force;
        }
      }

      // Smooth deceleration back to ambient drift speed
      p.vx = p.vx * 0.95 + p.baseVx * 0.05;
      p.vy = p.vy * 0.95 + p.baseVy * 0.05;

      p.x += p.vx;
      p.y += p.vy;

      // Wrap around edges seamlessly
      if (p.x < -10) p.x = width + 10;
      else if (p.x > width + 10) p.x = -10;

      if (p.y < -10) p.y = height + 10;
      else if (p.y > height + 10) p.y = -10;

      // Twinkling organic pulse
      if (options.alphaParticles) {
        p.twinklePhase += p.twinkleSpeed;
        p.alpha = Math.max(0.12, Math.min(0.9, p.baseAlpha + Math.sin(p.twinklePhase) * 0.22));
      }

      // Render particle with subtle soft halo glow
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();

      // Soft glow center for larger foreground particles
      if (p.z > 0.65) {
        ctx.globalAlpha = p.alpha * 0.35;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  destroy() {
    this.stop();
    window.removeEventListener('resize', this._boundResize);
    window.removeEventListener('mousemove', this._boundMouseMove);
    document.removeEventListener('mouseleave', this._boundMouseLeave);
    document.removeEventListener('visibilitychange', this._boundVisibility);
    if (this.themeObserver) {
      this.themeObserver.disconnect();
    }
  }
}
