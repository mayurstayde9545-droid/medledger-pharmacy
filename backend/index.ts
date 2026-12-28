import {
  router,
  json,
  error,
  requireAuth,
  requireRole,
  roles,
  isRoleError,
  db,
  ai,
} from '@appdeploy/sdk';

type Medicine = {
  id: string;
  name: string;
  generic?: string;
  company?: string;
  category?: string;
  batch?: string;
  expiry?: string;
  qty: number;
  tabletsPerStrip?: number;
  price: number;
  mrp: number;
  gst: number;
  barcode?: string;
};
const clean = (value: unknown) =>
  typeof value === 'string' ? value.trim() : '';
const list = async (table: string) =>
  (await db.list(table, { limit: 200 })).items;
const required = (value: unknown) =>
  typeof value === 'string' && value.trim().length > 0;
const admin = [requireAuth(), requireRole('admin')];
const staff = [requireAuth(), requireRole('staff')];

export const handler = router({
  'GET /api/me': [
    ...staff,
    async ctx =>
      json({
        userId: ctx.user!.userId,
        name: ctx.user!.name,
        email: ctx.user!.email,
        role: ctx.role?.role || 'staff',
      }),
  ],
  'GET /api/medicines': [...staff, async () => json(await list('medicines'))],
  'POST /api/medicine-scan': [
    ...staff,
    async ctx => {
      const body = ctx.body as { image?: string; mimeType?: string };
      if (!body.image || !body.mimeType || !/^image\/(jpeg|png|webp)$/.test(body.mimeType))
        return error('Please capture a JPG, PNG or WebP medicine photo.', 400);
      if (body.image.length > 8500000)
        return error('Photo is too large. Please retake it with the camera.', 413);
      try {
        const result = await ai.extract({
          prompt: 'Read only information visibly printed on this medicine package, strip, bottle or box. Do not guess missing details. Return expiry as YYYY-MM-DD only when the full month and year are legible; otherwise return an empty string. Return MRP as a number only when clearly printed. Do not infer a price, batch, manufacturer or medicine identity. This is label reading, not a recommendation or prescription.',
          images: [{ data: body.image, mimeType: body.mimeType }],
          schema: {
            type: 'object',
            properties: {
              name: { type: 'string', description: 'Printed brand or medicine name with strength if visible; empty if unclear.' },
              generic: { type: 'string', description: 'Printed generic or active ingredient name; empty if not visible.' },
              company: { type: 'string', description: 'Printed manufacturer or marketer; empty if not visible.' },
              category: { type: 'string', description: 'Printed dosage form such as tablet, capsule, syrup or injection; empty if not visible.' },
              batch: { type: 'string', description: 'Printed batch or lot number; empty if not legible.' },
              expiry: { type: 'string', description: 'Expiry date in YYYY-MM-DD format only when fully legible; otherwise empty.' },
              mrp: { type: 'number', description: 'Printed maximum retail price as a numeric INR amount; use 0 when not legible.' }
            },
            required: ['name', 'generic', 'company', 'category', 'batch', 'expiry', 'mrp'],
            additionalProperties: false
          },
          thinkingMode: 'FAST',
          maxRetries: 1
        });
        const medicine = result.data as {
          name?: string; generic?: string; company?: string; category?: string;
          batch?: string; expiry?: string; mrp?: number;
        };
        return json({
          medicine: {
            name: clean(medicine.name),
            generic: clean(medicine.generic),
            company: clean(medicine.company),
            category: clean(medicine.category),
            batch: clean(medicine.batch),
            expiry: /^\d{4}-\d{2}-\d{2}$/.test(clean(medicine.expiry)) ? clean(medicine.expiry) : '',
            mrp: Number.isFinite(Number(medicine.mrp)) && Number(medicine.mrp) > 0 ? Number(medicine.mrp) : ''
          }
        });
      } catch (err) {
        const rpcError = err as { statusCode?: number; responseText?: string };
        if (rpcError.statusCode != null)
          return error('Medicine photo reading failed (' + rpcError.statusCode + '). Please retry with a clearer photo.', 502);
        return error('Could not read this medicine photo. Please try again with the label in focus.', 502);
      }
    },
  ],
  'POST /api/medicines': [
    ...admin,
    async ctx => {
      const b = ctx.body as Record<string, unknown>;
      if (
        !required(b.name) ||
        !Number.isFinite(Number(b.qty)) ||
        Number(b.qty) < 0 ||
        Number(b.mrp) < 0 ||
        Number(b.price) < 0
      )
        return error(
          'Enter a medicine name and valid non-negative stock and prices.',
          400
        );
      const [id] = await db.add('medicines', [
        {
          name: clean(b.name),
          generic: clean(b.generic),
          company: clean(b.company),
          category: clean(b.category),
          batch: clean(b.batch),
          expiry: clean(b.expiry),
          qty: Number(b.qty),
          tabletsPerStrip: Math.max(1, Number(b.tabletsPerStrip) || 10),
          price: Number(b.price),
          mrp: Number(b.mrp),
          gst: Number(b.gst) || 0,
          barcode: clean(b.barcode),
        },
      ]);
      return id ? json({ id }) : error('Could not save medicine.', 500);
    },
  ],
  'GET /api/customers': [...staff, async () => json(await list('customers'))],
  'POST /api/customers': [
    ...staff,
    async ctx => {
      const b = ctx.body as Record<string, unknown>;
      if (!required(b.name)) return error('Customer name is required.', 400);
      const [id] = await db.add('customers', [
        {
          name: clean(b.name),
          phone: clean(b.phone),
          email: clean(b.email),
          address: clean(b.address),
        },
      ]);
      return id ? json({ id }) : error('Could not save customer.', 500);
    },
  ],
  'GET /api/suppliers': [...staff, async () => json(await list('suppliers'))],
  'POST /api/suppliers': [
    ...admin,
    async ctx => {
      const b = ctx.body as Record<string, unknown>;
      if (!required(b.name)) return error('Supplier name is required.', 400);
      const [id] = await db.add('suppliers', [
        {
          name: clean(b.name),
          phone: clean(b.phone),
          email: clean(b.email),
          gstin: clean(b.gstin),
          address: clean(b.address),
        },
      ]);
      return id ? json({ id }) : error('Could not save supplier.', 500);
    },
  ],
  'GET /api/purchases': [...staff, async () => json(await list('purchases'))],
  'GET /api/expenses': [...staff, async () => json(await list('expenses'))],
  'POST /api/expenses': [
    ...admin,
    async ctx => {
      const b = ctx.body as Record<string, unknown>;
      const amount = Number(b.amount);
      if (!required(b.title) || !Number.isFinite(amount) || amount <= 0)
        return error('Enter an expense description and an amount greater than zero.', 400);
      const [id] = await db.add('expenses', [{
        title: clean(b.title),
        amount,
        date: clean(b.date) || new Date().toISOString().slice(0, 10),
      }]);
      return id ? json({ id }) : error('Could not save expense.', 500);
    },
  ],
  'POST /api/purchases': [
    ...admin,
    async ctx => {
      const b = ctx.body as Record<string, unknown>;
      const qty = Number(b.qty),
        cost = Number(b.cost);
      if (
        !required(b.medicine) ||
        !required(b.batch) ||
        !Number.isFinite(qty) ||
        qty <= 0 ||
        !Number.isFinite(cost) ||
        cost < 0
      )
        return error(
          'Enter medicine, batch, positive quantity and valid cost.',
          400
        );
      const [id] = await db.add('purchases', [
        {
          invoiceNo: clean(b.invoiceNo),
          supplier: clean(b.supplier),
          medicine: clean(b.medicine),
          batch: clean(b.batch),
          expiry: clean(b.expiry),
          qty,
          cost,
          date: clean(b.date) || new Date().toISOString().slice(0, 10),
        },
      ]);
      if (!id) return error('Could not save purchase.', 500);
      const page = await db.list<Medicine>('medicines', { limit: 200 });
      const match = page.items.find(
        m =>
          m.name.toLowerCase() === clean(b.medicine).toLowerCase() &&
          m.batch === clean(b.batch)
      );
      if (match)
        await db.update('medicines', [
          {
            id: match.id,
            record: {
              ...match,
              qty: Number(match.qty) + qty,
              price: cost,
              expiry: clean(b.expiry) || match.expiry,
            },
          },
        ]);
      else
        await db.add('medicines', [
          {
            name: clean(b.medicine),
            batch: clean(b.batch),
            expiry: clean(b.expiry),
            qty,
            tabletsPerStrip: 10,
            price: cost,
            mrp: cost,
            gst: 0,
            company: clean(b.supplier),
          },
        ]);
      return json({ id });
    },
  ],
  'GET /api/sales': [...staff, async () => json(await list('sales'))],
  'POST /api/sales': [
    ...staff,
    async ctx => {
      const b = ctx.body as {
        customer?: string;
        items?: Array<{
          medicineId: string;
          qty: number;
          name: string;
          batch?: string;
          unitPrice: number;
          tabletsPerStrip?: number;
          gst: number;
        }>;
        subtotal: number;
        tax: number;
        discount: number;
        total: number;
        payment: string;
        date?: string;
      };
      if (
        !Array.isArray(b.items) ||
        !b.items.length ||
        !Number.isFinite(Number(b.total)) ||
        Number(b.total) < 0
      )
        return error('Add at least one valid bill item.', 400);
      const page = await db.list<Medicine>('medicines', { limit: 200 });
      for (const line of b.items) {
        const m = page.items.find(x => x.id === line.medicineId);
        if (
          !m ||
          !Number.isInteger(line.qty) ||
          line.qty < 1 ||
          m.qty + 0.000001 < line.qty / Math.max(1, Number(line.tabletsPerStrip) || Number(m.tabletsPerStrip) || 10)
        )
          return error(
            'Insufficient stock or invalid medicine line: ' + line.name,
            409
          );
        if (m.expiry && m.expiry < new Date().toISOString().slice(0, 10))
          return error('Expired batch cannot be sold: ' + m.name, 409);
      }
      for (const line of b.items) {
        const m = page.items.find(x => x.id === line.medicineId)!;
        await db.update('medicines', [            { id: m.id, record: { ...m, qty: Math.max(0, m.qty - line.qty / Math.max(1, Number(line.tabletsPerStrip) || Number(m.tabletsPerStrip) || 10)) } },
        ]);
      }
      const billNo = 'ML-' + Date.now().toString().slice(-8);
      const [id] = await db.add('sales', [
        {
          billNo,
          customer: clean(b.customer) || 'Walk-in customer',
          items: b.items,
          subtotal: Number(b.subtotal) || 0,
          tax: Number(b.tax) || 0,
          discount: Number(b.discount) || 0,
          total: Number(b.total),
          payment: clean(b.payment) || 'Cash',
          date: clean(b.date) || new Date().toISOString().slice(0, 10),
        },
      ]);
      return id
        ? json({ id, billNo })
        : error(
            'Stock updated but bill record failed. Contact support before retrying.',
            500
          );
    },
  ],
  'GET /api/team': [...admin, async () => json(await roles.list())],
  'POST /api/team/invite': [
    ...admin,
    async ctx => {
      const b = ctx.body as { email?: string; role?: string };
      if (!required(b.email) || !['admin', 'staff'].includes(b.role || ''))
        return error('Enter a valid email and staff/admin role.', 400);
      try {
        const invite = await roles.invite({
          email: clean(b.email),
          role: b.role!,
          joinPath: '#/join',
        });
        return json({
          emailed: invite.emailed,
          joinUrl: invite.emailed ? null : invite.joinUrl,
        });
      } catch (e) {
        if (isRoleError(e)) return error(e.code, 403);
        throw e;
      }
    },
  ],
  'POST /api/team/join': [
    requireAuth(),
    async ctx => {
      const b = ctx.body as { code?: string };
      if (!required(b.code)) return error('Invite code is required.', 400);
      try {
        return json(await roles.acceptInvite({ code: b.code! }));
      } catch (e) {
        if (isRoleError(e)) return error(e.code, 400);
        throw e;
      }
    },
  ],
});
