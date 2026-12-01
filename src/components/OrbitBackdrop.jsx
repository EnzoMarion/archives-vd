import { useEffect, useRef } from 'react';

const tau = Math.PI * 2;
const tracks = [0.83, 0.94, 1, 1.075, 1.22];

function fraction(value) {
    return value - Math.floor(value);
}

const stars = Array.from({ length: 68 }, (_, index) => ({
    x: fraction((index + 1) * 0.61803398875),
    y: fraction((index + 1) * 0.75487766624),
    depth: 0.25 + fraction((index + 1) * 0.569840291) * 0.75,
}));

function drawSky(ctx, width, height, time, offset, light) {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = light ? '#7740a8' : '#dac4ff';
    for (const star of stars) {
        ctx.globalAlpha = star.depth * (light ? 0.31 : 0.60) * (0.72 + Math.sin(star.x * 23 + time * 0.65) * 0.28);
        const size = star.depth > 0.82 ? 1.65 : 1;
        ctx.fillRect(star.x * width + offset.x * star.depth, star.y * height + offset.y * star.depth, size, size);
    }

    const narrow = width < 720;
    const radius = Math.min(width * (narrow ? 0.52 : 0.28), height * 0.40, 390);
    if (radius < 1) return;
    const centerX = width * (narrow ? 0.71 : 0.73);
    const centerY = narrow ? 190 : Math.min(height * 0.30, 278);

    ctx.save();
    ctx.globalAlpha = 1;
    ctx.translate(centerX + offset.x, centerY + offset.y);
    ctx.rotate(-0.41 + Math.sin(time * 0.21) * 0.045);
    ctx.scale(1, 0.53 + Math.sin(time * 0.31) * 0.035);

    const glow = ctx.createRadialGradient(0, 0, radius * 0.15, 0, 0, radius);
    glow.addColorStop(0, light ? '#9a56d13b' : '#9a30fb5b');
    glow.addColorStop(0.54, light ? '#ad75ec25' : '#8624f227');
    glow.addColorStop(1, light ? '#b884ef00' : '#8624f200');
    ctx.fillStyle = glow;
    ctx.fillRect(-radius, -radius, 2 * radius, 2 * radius);

    const rim = ctx.createLinearGradient(-radius, -radius, radius, radius);
    rim.addColorStop(0, light ? '#8146bf15' : '#7337c820');
    rim.addColorStop(0.37, light ? '#8345bb99' : '#9d4afa99');
    rim.addColorStop(0.62, light ? '#a657cbd6' : '#e5afffee');
    rim.addColorStop(1, light ? '#7243c372' : '#805aff82');

    for (const [index, track] of tracks.entries()) {
        const size = radius * track;
        ctx.globalAlpha = index === 2 ? 1 : 0.48 - index * 0.04;
        ctx.strokeStyle = rim;
        ctx.lineWidth = index === 2 ? 2 : 1;
        ctx.setLineDash(index === 1 ? [1, 10] : []);
        ctx.beginPath();
        ctx.arc(0, 0, size, 0, tau);
        ctx.stroke();
    }
    ctx.setLineDash([]);

    // The bright arc and its wake travel on the same ellipse.
    for (const [index, track] of [1, 1.075].entries()) {
        const size = radius * track;
        const head = time * (index ? -0.21 : 0.29) + (index ? 2.8 : 0.42);
        const direction = index ? -1 : 1;
        for (let segment = 0; segment < 18; segment += 1) {
            const strength = 1 - segment / 18;
            ctx.globalAlpha = strength ** 1.7 * (light ? 0.80 : 1);
            ctx.strokeStyle = light ? '#8b4bc9' : '#dfafff';
            ctx.lineWidth = 0.8 + strength * 2.8;
            const start = head - direction * segment * 0.079;
            ctx.beginPath();
            ctx.arc(0, 0, size, start, start - direction * 0.082, direction > 0);
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = light ? '#713ab4' : '#f6deff';
        ctx.beginPath();
        ctx.arc(Math.cos(head) * size, Math.sin(head) * size, index ? 1.9 : 2.6, 0, tau);
        ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
}

export default function OrbitBackdrop({ light, paused }) {
    const canvas = useRef(null);
    const motion = useRef({ time: 0, offset: { x: 0, y: 0 } });

    useEffect(() => {
        const layer = canvas.current;
        const ctx = layer.getContext('2d');
        if (!ctx) return undefined;
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
        const pointer = window.matchMedia('(pointer: fine)');
        const target = { x: 0, y: 0 };
        const scene = motion.current;
        const { offset } = scene;
        let width, height, frame, lastFrame;

        const moving = () => !paused && !reduced.matches && !document.hidden;
        function paint(now) {
            frame = undefined;
            if (!moving()) return;
            const delta = lastFrame === undefined ? 0 : now - lastFrame;
            if (lastFrame === undefined || delta >= 24) {
                lastFrame = now;
                scene.time += Math.min(delta, 50) / 1000;
                offset.x += (target.x - offset.x) * 0.085;
                offset.y += (target.y - Math.min(window.scrollY * 0.16, 150) - offset.y) * 0.085;
                drawSky(ctx, width, height, scene.time, offset, light);
            }
            frame = requestAnimationFrame(paint);
        }
        function sync() {
            cancelAnimationFrame(frame);
            lastFrame = undefined;
            if (moving()) frame = requestAnimationFrame(paint);
            else drawSky(ctx, width, height, scene.time, reduced.matches ? { x: 0, y: 0 } : offset, light);
        }
        function resize() {
            width = layer.clientWidth;
            height = layer.clientHeight;
            const scale = Math.min(window.devicePixelRatio || 1, 1.5);
            layer.width = Math.round(width * scale);
            layer.height = Math.round(height * scale);
            ctx.setTransform(scale, 0, 0, scale, 0, 0);
            sync();
        }
        function aim(event) {
            if (!moving() || !pointer.matches) return;
            target.x = (event.clientX / Math.max(width, 1) - 0.5) * 58;
            target.y = (event.clientY / Math.max(height, 1) - 0.5) * 38;
        }
        function resetAim() {
            target.x = 0;
            target.y = 0;
        }

        const observer = new ResizeObserver(resize);
        observer.observe(layer);
        resize();
        document.addEventListener('visibilitychange', sync);
        reduced.addEventListener('change', sync);
        window.addEventListener('pointermove', aim, { passive: true });
        window.addEventListener('blur', resetAim);
        document.documentElement.addEventListener('pointerleave', resetAim);
        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
            document.removeEventListener('visibilitychange', sync);
            reduced.removeEventListener('change', sync);
            window.removeEventListener('pointermove', aim);
            window.removeEventListener('blur', resetAim);
            document.documentElement.removeEventListener('pointerleave', resetAim);
        };
    }, [light, paused]);

    return <div className="lh-orbit" aria-hidden="true"><canvas ref={canvas} /></div>;
}
