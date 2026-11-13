import { NextApiRequest, NextApiResponse } from 'next';
import { errorResponse, successResponse } from '@/lib/httpResponse';
import { prisma } from '@/lib/prisma';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  switch (req.method) {
    case 'GET': {
      res.setHeader(
        'Cache-Control',
        'public, s-maxage=120, stale-while-revalidate=300'
      );
      const { search, limit } = req.query;
      try {
        const data = await getAllTags({
          search: search ? search.toString() : undefined,
          limit: limit ? Number(limit) : undefined,
        });
        return successResponse({
          res,
          message: data.length === 0 ? 'No tags found' : '',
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
    default:
      return errorResponse({
        res,
        message: 'Bad Request',
        statusCode: 400,
        success: false,
      });
  }
}

async function getAllTags(args?: {
  search?: string;
  limit?: number;
}): Promise<string[]> {
  const allProjects = await prisma.project.findMany({
    select: {
      tags: true,
    },
  });

  const tagCounts = new Map<string, number>();
  for (const project of allProjects) {
    for (const rawTag of project.tags) {
      const clean = rawTag.toLowerCase().trim();
      if (clean) {
        tagCounts.set(clean, (tagCounts.get(clean) || 0) + 1);
      }
    }
  }

  // Sort by count descending (most popular first), then alphabetically
  let sortedTags = Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([tag]) => tag);

  if (args?.search) {
    const query = args.search.toLowerCase().trim();
    sortedTags = sortedTags.filter((tag) => tag.includes(query));
  }

  if (args?.limit && args.limit > 0) {
    sortedTags = sortedTags.slice(0, args.limit);
  }

  return sortedTags;
}
