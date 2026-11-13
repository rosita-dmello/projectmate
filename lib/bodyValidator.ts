import { NextApiRequest } from 'next';
import { z } from 'zod';

export default async function bodyValidator<T extends z.ZodTypeAny>(
  req: NextApiRequest,
  schema: T
): Promise<z.infer<T>> {
  return await schema.parseAsync(req.body);
}
