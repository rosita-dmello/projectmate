import { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '@/lib/prisma';
import { errorResponse, successResponse } from '@/lib/httpResponse';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  switch (req.method) {
    case 'GET':
      const { tag } = req.query;
      try {
        const data = await getProjectsByTag(tag);
        if (!data) {
          return successResponse({
            res,
            message: 'Tag parameter missing',
            results: [],
            statusCode: 200,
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
    default:
      return errorResponse({
        res,
        message: 'Bad Request',
        statusCode: 400,
        success: false,
      });
  }
}

async function getProjectsByTag(tag: string | string[] | undefined) {
  if (!tag) {
    return false;
  }
  const tagsList = Array.isArray(tag) ? tag : [tag];
  const includeOption = {
    author: {
      select: {
        name: true,
        image: true,
        username: true,
      },
    },
  };
  return await prisma.project.findMany({
    where: {
      tags: {
        hasSome: tagsList,
      },
    },
    include: includeOption,
    orderBy: { createdAt: 'desc' },
  });
}
