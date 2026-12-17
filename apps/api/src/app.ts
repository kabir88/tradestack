import 'dotenv/config';
import express, { type Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { errorMiddleware } from './middleware/error';
import healthRouter from './routes/health';
import authRouter from './routes/auth';
import pairsRouter from './routes/pairs';
import photosRouter from './routes/photos';
import catalogRouter from './routes/catalog';
import sourcesRouter from './routes/sources';
import catalogueRouter from './routes/catalogue';
import ordersRouter from './routes/orders';
import buyersRouter from './routes/buyers';
import paymentsRouter from './routes/payments';
import analyticsRouter from './routes/analytics';
import pricingRouter from './routes/pricing';
import certificatesRouter from './routes/certificates';
import assistantRouter from './routes/assistant';
import { productsRouter, stockRouter, locationsRouter } from './routes/products';
import { salesRouter } from './routes/sales';

const app: Express = express();

app.use(helmet());
app.use(morgan(process.env['NODE_ENV'] === 'production' ? 'combined' : 'dev'));
app.use(
  cors({
    origin: process.env['CORS_ORIGIN']?.split(',') ?? [],
    credentials: true,
  }),
);

// Payments webhook must be registered before express.json() to capture raw body for HMAC
app.use('/v1/payments', paymentsRouter);

app.use(express.json({ limit: '512kb' }));

app.use('/', healthRouter);
app.use('/v1/auth', authRouter);
app.use('/v1/inventory/pairs', pairsRouter);
app.use('/v1/inventory/pairs/:id/photos', photosRouter);
app.use('/v1/inventory/sources', sourcesRouter);
app.use('/v1/catalog', catalogRouter);
app.use('/v1/catalogue', catalogueRouter);
app.use('/v1/orders', ordersRouter);
app.use('/v1/buyers', buyersRouter);
app.use('/v1/analytics', analyticsRouter);
app.use('/v1/pricing', pricingRouter);
app.use('/v1/certificates', certificatesRouter);
app.use('/v1/assistant', assistantRouter);
app.use('/v1/products', productsRouter);
app.use('/v1/stock', stockRouter);
app.use('/v1/locations', locationsRouter);
app.use('/v1/sales', salesRouter);

app.use((_req, res) => {
  res.status(404).json({ success: false, error: 'Not found', code: 'NOT_FOUND' });
});

app.use(errorMiddleware);

export default app;
