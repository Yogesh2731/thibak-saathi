/** Small photos save quickly on a weak village network. */
const MAX_SIDE = 1024;
const QUALITY = 0.7;

export async function shrinkPhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", QUALITY);
}

/** Lets a reviewer at a desk finish the farm check without a farm. */
export function drawDemoPhoto(): string {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 420;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#cfe3ea";
  ctx.fillRect(0, 0, 640, 420);
  ctx.fillStyle = "#8a6844";
  ctx.fillRect(0, 170, 640, 250);
  for (const y of [220, 290, 370]) {
    ctx.fillStyle = "#1d2b28";
    ctx.fillRect(0, y, 640, 6);
    ctx.fillStyle = "#3f7d3a";
    for (let x = 50; x < 640; x += 110) {
      ctx.beginPath();
      ctx.arc(x, y - 10, y / 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = "#1d2b28";
  ctx.font = "bold 44px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("DEMO", 320, 100);
  return canvas.toDataURL("image/jpeg", QUALITY);
}
