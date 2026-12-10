// Vercel serverless entry point. Vercel serves web/ as static output and routes
// /api/* here; see README "Deploy to Vercel".
import { handle } from '../server/app.js';

export default async function handler(req, res) {
  await handle(req, res);
}
