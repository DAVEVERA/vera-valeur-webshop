import { NextResponse } from 'next/server';
import { demoGetPhotoAsset, demoRenderResultSvg } from '@/lib/visualizer/demo-store';
import { isDemoMode, isValidId } from '@/lib/visualizer/server-utils';

export const dynamic = 'force-dynamic';

export async function GET(
  req: Request,
  context: { params: { id: string } },
) {
  if (!isDemoMode()) {
    return NextResponse.json({ error: 'Not available' }, { status: 404 });
  }

  const { id } = context.params;
  if (!isValidId(id)) {
    return NextResponse.json({ error: 'Invalid asset id' }, { status: 400 });
  }

  const kind = new URL(req.url).searchParams.get('kind') ?? 'photo';

  if (kind === 'result') {
    const svg = await demoRenderResultSvg(id);
    if (!svg) {
      return NextResponse.json({ error: 'Render not found' }, { status: 404 });
    }
    return new NextResponse(svg, {
      status: 200,
      headers: {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Cache-Control': 'private, no-store',
      },
    });
  }

  const photo = demoGetPhotoAsset(id);
  if (!photo) {
    return NextResponse.json({ error: 'Photo not found' }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(photo.buffer), {
    status: 200,
    headers: {
      'Content-Type': photo.mime,
      'Cache-Control': 'private, no-store',
    },
  });
}
