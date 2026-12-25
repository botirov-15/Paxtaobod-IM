import { Request, Response } from 'express';
import backendHandler from '../apps/backend/src/serverless';

/**
 * Vercel's static function entry point for every nested /api/* request.
 * The wildcard rewrite moves the original API path into the "path" query
 * parameter, avoiding framework-dependent catch-all filesystem routing.
 * This entry point is intentionally a fixed filename so Vercel can always resolve it.
 */
export default async function handler(req: Request, res: Response) {
  try {
    const incoming = new URL(req.url ?? '/', 'http://vercel.internal');
    const apiPath = incoming.searchParams.get('path');

    if (!apiPath || apiPath.startsWith('/') || apiPath.split('/').some(part => part === '..')) {
      return res.status(400).json({
        message: 'API manzili noto‘g‘ri.',
        code: 'INVALID_API_PATH',
      });
    }

    incoming.searchParams.delete('path');
    const query = incoming.searchParams.toString();
    req.url = `/${apiPath}${query ? `?${query}` : ''}`;

    return await backendHandler(req, res);
  } catch (error) {
    console.error('[Paxtaobod API route adapter failure]', {
      method: req.method,
      error: error instanceof Error ? error.message : String(error),
    });
    if (!res.headersSent) {
      return res.status(500).json({
        message: 'Server so‘rovni qayta ishlay olmadi.',
        code: 'API_ROUTE_ADAPTER_FAILURE',
      });
    }
    return res.end();
  }
}
