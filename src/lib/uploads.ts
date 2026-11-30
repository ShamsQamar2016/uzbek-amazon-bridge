import "server-only";
import path from "node:path";

// Юкланган суратлар `public/` эмас, алоҳида папкада сақланади: Next.js production'да
// ишга тушгандан кейин `public/`'га қўшилган файлларни бермайди. Docker'да бу папка volume бўлади.
export function uploadDir(): string {
  return path.resolve(process.env.UPLOAD_DIR || "./data/uploads");
}

export const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

export const SAFE_NAME = /^[\w-]+\.(jpg|png|webp)$/;
