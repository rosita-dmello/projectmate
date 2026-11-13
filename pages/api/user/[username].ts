import { errorResponse, successResponse } from '@/lib/httpResponse';
import { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'GET') {
    return errorResponse({
      res,
      message: 'Method Not Allowed',
      statusCode: 405,
      success: false,
    });
  }

  const { username } = req.query;

  if (!username) {
    return errorResponse({
      res,
      message: 'Bad Request - Missing username parameter',
      statusCode: 400,
      success: false,
    });
  }

  try {
    const data = await getUserDetailsByUsername(username as string);
    if (!data) {
      return errorResponse({
        res,
        message: 'User not found',
        statusCode: 404,
        success: false,
      });
    }

    return successResponse({
      res,
      message: '',
      results: data,
      statusCode: 200,
      success: true,
    });
  } catch (error) {
    return errorResponse({
      res,
      message: 'Internal Error',
      statusCode: 500,
      success: false,
    });
  }
}

const UserDetails: Prisma.UserSelect = {
  _count: {
    select: {
      project: true,
    },
  },
  id: true,
  name: true,
  image: true,
  title: true,
  description: true,
  skills: true,
  socialSites: true,
  username: true,
};

async function getUserDetailsByUsername(username: string) {
  return await prisma.user.findFirst({
    where: { username: { equals: username } },
    select: UserDetails,
  });
}
