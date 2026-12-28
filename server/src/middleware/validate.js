import { BadRequestError } from '../utils/errors.js';

/**
 * Validate req.body, req.query, and/or req.params against Zod schemas.
 * Replaces validated segments with parsed/coerced values.
 *
 * @param {{ body?: import('zod').ZodTypeAny, query?: import('zod').ZodTypeAny, params?: import('zod').ZodTypeAny }} schemas
 * @returns {import('express').RequestHandler}
 */
export function validate(schemas) {
  return function validateRequest(req, _res, next) {
    const errors = [];

    for (const target of ['params', 'query', 'body']) {
      const schema = schemas[target];
      if (!schema) continue;

      const result = schema.safeParse(req[target]);
      if (!result.success) {
        for (const issue of result.error.issues) {
          errors.push({
            location: target,
            path: issue.path.join('.'),
            message: issue.message,
          });
        }
      } else {
        req[target] = result.data;
      }
    }

    if (errors.length > 0) {
      return next(new BadRequestError('Validation failed', errors));
    }
    return next();
  };
}
