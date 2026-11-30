import { readFile } from "node:fs/promises";
import path from "node:path";
import { SAFE_NAME, uploadDir } from "@/lib/uploads";

const MIME: Record<string, string> = { ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };

export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!SAFE_NAME.test(name)) return new Response("Not found", { status: 404 });
  try {
    const data = await readFile(path.join(uploadDir(), name));
    return new Response(data, {
      headers: {
        "content-type": MIME[path.extname(name)],
        "cache-control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
