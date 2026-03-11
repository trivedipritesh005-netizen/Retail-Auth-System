import { z } from 'zod';
import { loginSchema } from './schema';

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  unauthorized: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
};

const userSchema = z.object({
  id: z.number(),
  username: z.string(),
  role: z.string(), // 'admin' | 'staff'
});

export const api = {
  admin: {
    login: {
      method: 'POST' as const,
      path: '/api/admin/login' as const,
      input: loginSchema,
      responses: {
        200: z.object({ message: z.string(), user: userSchema }),
        401: errorSchemas.unauthorized,
      },
    },
  },
  staff: {
    login: {
      method: 'POST' as const,
      path: '/api/staff/login' as const,
      input: loginSchema,
      responses: {
        200: z.object({ message: z.string(), user: userSchema }),
        401: errorSchemas.unauthorized,
      },
    },
  },
  user: {
    me: {
      method: 'GET' as const,
      path: '/api/user/me' as const,
      responses: {
        200: userSchema,
        401: errorSchemas.unauthorized,
      },
    },
    logout: {
      method: 'POST' as const,
      path: '/api/user/logout' as const,
      responses: {
        200: z.object({ message: z.string() }),
      }
    }
  }
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
