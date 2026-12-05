import { Router } from 'express';
import { getDBStatus } from '../config/db.js';
import { env } from '../config/env.js';

const router = Router();

router.get('/', (_req, res) => {
  const database = getDBStatus();

  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      service: 'SpendWise API',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      environment: env.nodeEnv,
      database,
    },
  });
});

export default router;
