import { NextRequest, NextResponse } from "next/server";
import { getSession } from "../../../../lib/session";
import { getPresignedUploadUrl } from "../../../../lib/storage";

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const { name, size, contentType } = body;

  if (!name) {
    return NextResponse.json({ error: "Missing required field: name" }, { status: 400 });
  }

  const { uploadURL, objectPath } = await getPresignedUploadUrl();

  return NextResponse.json({
    uploadURL,
    objectPath,
    metadata: { name, size, contentType },
  });
}
