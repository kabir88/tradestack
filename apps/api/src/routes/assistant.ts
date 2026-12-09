import { Router, type IRouter } from 'express';
import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { authMiddleware } from '../middleware/auth';
import { tenantMiddleware } from '../middleware/tenant';
import { requirePermission } from '../middleware/rbac';
import { PERM } from '../lib/permissions';
import { assistantService } from '../services/assistant.service';

const router: IRouter = Router();

router.use(authMiddleware, tenantMiddleware);

// ─── Per-user rate limit ─────────────────────────────────
// Fixed window kept in memory: effective on a long-running server, best-effort
// on serverless instances. Bounds model spend if a session is abused.
const WINDOW_MS = 60_000;
const CHAT_LIMIT = Number(process.env['ASSISTANT_RATE_LIMIT_PER_MIN'] ?? 20);
const windows = new Map<string, { start: number; count: number }>();

function rateLimited(userId: string): boolean {
  const now = Date.now();
  const w = windows.get(userId);
  if (!w || now - w.start > WINDOW_MS) {
    windows.set(userId, { start: now, count: 1 });
    if (windows.size > 5_000) windows.clear();
    return false;
  }
  w.count += 1;
  return w.count > CHAT_LIMIT;
}

// ─── Validation ──────────────────────────────────────────
const chatSchema = z
  .object({
    messages: z
      .array(
        z
          .object({
            role: z.enum(['user', 'assistant']),
            content: z.string().trim().min(1).max(4_000),
          })
          .strict(),
      )
      .min(1)
      .max(20)
      .refine((m) => m[m.length - 1]?.role === 'user', 'The last message must be from the user'),
  })
  .strict();

const pasteSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    content: z.string().min(1).max(200_000),
  })
  .strict();

const ALLOWED_UPLOAD = /\.(txt|md|markdown|csv)$/i;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => cb(null, ALLOWED_UPLOAD.test(file.originalname)),
});

function validationError(res: Response, error: z.ZodError): void {
  res.status(422).json({
    success: false,
    error: error.issues.map((i) => i.message).join('; '),
    code: 'VALIDATION_ERROR',
  });
}

// POST /v1/assistant/chat
router.post(
  '/chat',
  requirePermission(PERM.INVENTORY_READ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (rateLimited(req.user.id)) {
        res.status(429).json({ success: false, error: 'Too many questions, wait a minute', code: 'RATE_LIMITED' });
        return;
      }
      const parsed = chatSchema.safeParse(req.body);
      if (!parsed.success) { validationError(res, parsed.error); return; }

      const reply = await assistantService.chat({ id: req.tenant.id, name: req.tenant.name, currency: req.tenant.settings.currency }, parsed.data.messages);
      res.json({ success: true, data: reply });
    } catch (err) {
      next(err);
    }
  },
);

// GET /v1/assistant/documents
router.get(
  '/documents',
  requirePermission(PERM.INVENTORY_READ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const documents = await assistantService.listDocuments(req.tenant.id);
      res.json({ success: true, data: documents });
    } catch (err) {
      next(err);
    }
  },
);

// POST /v1/assistant/documents  (JSON paste)
router.post(
  '/documents',
  requirePermission(PERM.INVENTORY_WRITE),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = pasteSchema.safeParse(req.body);
      if (!parsed.success) { validationError(res, parsed.error); return; }
      const result = await assistantService.addDocument(req.tenant.id, {
        title: parsed.data.title,
        content: parsed.data.content,
        sourceType: 'PASTE',
        mimeType: 'text/plain',
        createdById: req.user.id,
      });
      res.status(result.duplicate ? 200 : 202).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

// POST /v1/assistant/documents/upload  (multipart, field "file")
router.post(
  '/documents/upload',
  requirePermission(PERM.INVENTORY_WRITE),
  upload.single('file'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const file = req.file;
      if (!file) {
        res.status(422).json({
          success: false,
          error: 'Attach a .txt, .md or .csv file up to 1 MB',
          code: 'VALIDATION_ERROR',
        });
        return;
      }
      const text = file.buffer.toString('utf8');
      if (text.includes('�')) {
        res.status(422).json({ success: false, error: 'File must be UTF-8 text', code: 'VALIDATION_ERROR' });
        return;
      }
      const result = await assistantService.addDocument(req.tenant.id, {
        title: file.originalname.replace(/\.[^.]+$/, '').slice(0, 200) || 'Untitled document',
        content: text,
        sourceType: 'UPLOAD',
        mimeType: file.mimetype,
        createdById: req.user.id,
      });
      res.status(result.duplicate ? 200 : 202).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);

// POST /v1/assistant/sync  (rebuild the catalogue snapshot from live inventory)
router.post(
  '/sync',
  requirePermission(PERM.INVENTORY_WRITE),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const document = await assistantService.syncCatalogue(req.tenant.id, req.user.id, req.tenant.settings);
      res.status(202).json({ success: true, data: document });
    } catch (err) {
      next(err);
    }
  },
);

// POST /v1/assistant/documents/:id/reindex
router.post(
  '/documents/:id/reindex',
  requirePermission(PERM.INVENTORY_WRITE),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params['id']);
      if (!/^[0-9a-f-]{36}$/i.test(id)) {
        res.status(404).json({ success: false, error: 'Document not found', code: 'NOT_FOUND' });
        return;
      }
      await assistantService.reindexDocument(req.tenant.id, id);
      res.status(202).json({ success: true, data: { id } });
    } catch (err) {
      next(err);
    }
  },
);

// DELETE /v1/assistant/documents/:id
router.delete(
  '/documents/:id',
  requirePermission(PERM.INVENTORY_WRITE),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params['id']);
      if (!/^[0-9a-f-]{36}$/i.test(id)) {
        res.status(404).json({ success: false, error: 'Document not found', code: 'NOT_FOUND' });
        return;
      }
      await assistantService.deleteDocument(req.tenant.id, id);
      res.json({ success: true, data: { id } });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
