import express from 'express';
import { healthCheck } from '../middleware/healthCheck';

const router = express.Router();

// Health check endpoint for production monitoring
router.get('/', healthCheck);

export default router;