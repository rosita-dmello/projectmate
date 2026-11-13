import { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '@/lib/prisma';
import { errorResponse } from '@/lib/httpResponse';
import { getUsersWithProjects } from '@/lib/user';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  switch (req.method) {
    case 'GET':
      const { limit, cursorId } = req.query;
      const userLimit: number = Number(limit) || 35;
      try {
        const data = await getAllUsers({
          limit: userLimit,
          cursorId: cursorId ? cursorId.toString() : undefined,
        });
        return res.json(data);
      } catch (error) {
        return errorResponse({
          res,
          message: 'Internal Error',
          statusCode: 500,
          success: false,
        });
      }

    default:
      return errorResponse({
        res,
        message: 'Bad Request',
        statusCode: 400,
        success: false,
      });
  }
}

async function getAllUsers(args: { limit: number; cursorId?: string }) {
  const { limit, cursorId } = args;
  const users = await prisma.user.findMany({
    take: limit,
    ...(cursorId ? { skip: 1, cursor: { id: cursorId } } : {}),
    include: {
      project: {
        select: {
          title: true,
        },
      },
    },
  });

  return await getUsersWithProjects(users);
}
