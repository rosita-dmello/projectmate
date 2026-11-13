import { NextApiResponse } from 'next';

/**
 * @desc    Send any success response
 */
export const successResponse = <T = unknown>(args: {
  res: NextApiResponse;
  message: string;
  results: T;
  success: boolean;
  statusCode?: number;
}) => {
  const { res, message, results, success, statusCode = 200 } = args;
  return res.status(statusCode).json({
    message,
    success,
    results,
  });
};

/**
 * @desc    Send any error response
 */
export const errorResponse = (args: {
  res: NextApiResponse;
  message: string;
  statusCode?: number;
  success?: boolean;
}) => {
  const { res, message, success = false, statusCode = 500 } = args;
  return res.status(statusCode).json({
    success,
    message,
  });
};

/**
 * @desc    Send any validation response
 */
export const validationResponse = (args: {
  res: NextApiResponse;
  error: unknown;
}) => {
  const { res, error } = args;
  return res.status(400).json({
    success: false,
    message: 'Validation error',
    error,
  });
};
