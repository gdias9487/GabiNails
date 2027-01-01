import { GET as handleGet, POST as handlePost } from "../route";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return handleGet(request);
}

export async function POST(request: Request) {
  return handlePost(request);
}
