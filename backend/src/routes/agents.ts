import { Router, Request, Response, NextFunction } from 'express';
import { dbAll } from '../db';

const router = Router();

interface Agent {
  id: string; name: string; email: string; team: string; created_at: string;
}

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const agents = await dbAll<Agent>('SELECT * FROM agents ORDER BY name ASC');
    res.json(agents);
  } catch (err) { next(err); }
});

export default router;
