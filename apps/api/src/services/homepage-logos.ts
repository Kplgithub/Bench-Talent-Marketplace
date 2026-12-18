import { q } from '../lib/db';
import { getSetting } from '../lib/settings';
import { BRAND_NAME } from '@benchhire/shared';

export const DEFAULT_LOGO_WALL_HEADING = `Some of the companies on ${BRAND_NAME}`;

export async function logoWallHeading() {
  const s = await getSetting<{ heading?: string }>('logo_wall', {});
  return s.heading?.trim() || DEFAULT_LOGO_WALL_HEADING;
}

export function serializeLogo(r: any) {
  return { id: r.id, name: r.name, link: r.link, position: r.position, visible: r.visible, url: `/api/public/homepage-logos/${r.id}` };
}

/** Visible logos for the homepage, in admin order. */
export async function publicLogoWall() {
  const [heading, rows] = await Promise.all([
    logoWallHeading(),
    q(`SELECT id, name, link, position, visible FROM homepage_logos WHERE visible ORDER BY position, created_at LIMIT 16`),
  ]);
  return { heading, logos: rows.map((r) => ({ id: r.id, name: r.name, link: r.link, url: `/api/public/homepage-logos/${r.id}` })) };
}
