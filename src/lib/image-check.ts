// Файлнинг биринчи байтларига қараб ҳақиқий турини аниқлайди (браузер юборган Content-Type'га ишонмаймиз).
export function detectImageType(buf: Uint8Array): ".jpg" | ".png" | ".webp" | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return ".jpg";
  if (
    buf.length >= 8 &&
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((b, i) => buf[i] === b)
  )
    return ".png";
  if (
    buf.length >= 12 &&
    String.fromCharCode(...buf.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...buf.slice(8, 12)) === "WEBP"
  )
    return ".webp";
  return null;
}
