import * as THREE from "three";

/** Build a lightweight brushed-metal normal map on a canvas (no image downloads). */
export function createBrushedNormalMap(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;

  const context = canvas.getContext("2d");
  if (!context) {
    const fallback = new THREE.DataTexture(
      new Uint8Array([128, 128, 255, 255]),
      1,
      1,
      THREE.RGBAFormat,
    );
    fallback.needsUpdate = true;
    return fallback as unknown as THREE.CanvasTexture;
  }

  context.fillStyle = "rgb(128, 128, 255)";
  context.fillRect(0, 0, size, size);

  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 1200; i++) {
    const y = random() * size;
    const x = random() * size;
    const length = 20 + random() * 140;
    const green = 108 + Math.floor(random() * 40);
    context.strokeStyle = `rgba(128, ${green}, 255, ${0.16 + random() * 0.34})`;
    context.lineWidth = 0.5 + random() * 0.9;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + length, y + (random() - 0.5) * 1.6);
    context.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;

  return texture;
}
