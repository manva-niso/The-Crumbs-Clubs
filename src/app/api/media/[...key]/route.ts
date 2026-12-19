import { NextResponse } from "next/server";
import { getObjectFromS3 } from "@/lib/s3";

export async function GET(
  _req: Request,
  context: { params: Promise<{ key: string[] }> }
) {
  const { key } = await context.params;
  const objectKey = (key || []).join("/").replace(/\.\./g, "");
  if (!objectKey) {
    return NextResponse.json({ error: "Missing key" }, { status: 400 });
  }

  const obj = await getObjectFromS3(objectKey);
  if (!obj) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return new NextResponse(Buffer.from(obj.body), {
    status: 200,
    headers: {
      "Content-Type": obj.contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
