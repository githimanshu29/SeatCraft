import express, { type Express } from 'express';

/** Creates the Express application instance without binding a network port. */
export function createApp(): Express {
  const app = express();

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  return app;
}
