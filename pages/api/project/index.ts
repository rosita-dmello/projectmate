import { NextApiResponse, NextApiRequest } from 'next';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import {
  errorResponse,
  successResponse,
  validationResponse,
} from '@/lib/httpResponse';
import { prisma } from '@/lib/prisma';
import bodyValidator from '@/lib/bodyValidator';
import { postSchema } from '@/schema/index';
import { getServerAuthSession } from '@/lib/getServerAuthSession';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  switch (req.method) {
    case 'GET': {
      const { limit, cursorId, tag, tags, tagMode, search } = req.query;
      const projectLimit: number = Number(limit) || 7;
      try {
        const data = await getAllProject({
          limit: projectLimit,
          cursorId: cursorId ? cursorId.toString() : undefined,
          tag: (tag ?? tags) as string | string[] | undefined,
          tagMode: tagMode === 'any' ? 'any' : 'all',
          search: search ? search.toString() : undefined,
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
    }

    case 'POST': {
      try {
        const session = await getServerAuthSession({ req, res });
        if (!session || !session.user?.email) {
          return errorResponse({
            res,
            message: 'Unauthorized',
            statusCode: 401,
            success: false,
          });
        }
        const validatedBody = await bodyValidator(req, postSchema);
        const {
          title,
          description,
          content,
          githubRepository,
          tags,
          coverImg,
          liveUrl,
        } = validatedBody;
        const data = await addProject({
          title,
          description,
          content,
          githubRepository,
          tags,
          coverImg,
          email: session.user.email,
          liveUrl,
        });
        return successResponse({
          res,
          message: 'Project created successfully',
          results: data,
          statusCode: 201,
          success: true,
        });
      } catch (error: unknown) {
        if (error instanceof z.ZodError) {
          return validationResponse({
            res,
            error,
          });
        }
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

function getTagVariants(tag: string): string[] {
  const trimmed = tag.trim();
  return Array.from(
    new Set([
      trimmed,
      trimmed.toLowerCase(),
      trimmed.toUpperCase(),
      trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase(),
    ])
  );
}

async function getAllProject(args: {
  limit: number;
  cursorId?: string;
  tag?: string | string[];
  tagMode?: 'all' | 'any';
  search?: string;
}) {
  const { limit, cursorId, tag, tagMode = 'all', search } = args;
  const includeOption = {
    author: {
      select: {
        name: true,
        image: true,
        username: true,
      },
    },
  };

  const andConditions: Prisma.ProjectWhereInput[] = [];

  // Parse tag(s): supports comma-separated string or array of strings
  const rawTagList = Array.isArray(tag)
    ? tag.flatMap((t) => (typeof t === 'string' ? t.split(',') : []))
    : typeof tag === 'string'
    ? tag.split(',')
    : [];

  const cleanTags = Array.from(
    new Set(
      rawTagList
        .map((t) => t.trim())
        .filter((t) => t && t.toLowerCase() !== 'all')
    )
  );

  if (cleanTags.length > 0) {
    if (tagMode === 'any') {
      const allVariants = Array.from(
        new Set(cleanTags.flatMap((t) => getTagVariants(t)))
      );
      andConditions.push({
        tags: { hasSome: allVariants },
      });
    } else {
      // 'all' mode: project must have every selected tag
      cleanTags.forEach((t) => {
        andConditions.push({
          tags: { hasSome: getTagVariants(t) },
        });
      });
    }
  }

  if (search && search.trim()) {
    const query = search.trim();
    const searchVariants = Array.from(
      new Set([
        query,
        query.toLowerCase(),
        query.toUpperCase(),
        query.charAt(0).toUpperCase() + query.slice(1).toLowerCase(),
      ])
    );
    andConditions.push({
      OR: [
        { title: { contains: query, mode: 'insensitive' } },
        { description: { contains: query, mode: 'insensitive' } },
        { tags: { hasSome: searchVariants } },
      ],
    });
  }

  const where: Prisma.ProjectWhereInput =
    andConditions.length > 0 ? { AND: andConditions } : {};

  return await prisma.project.findMany({
    take: limit,
    ...(cursorId ? { skip: 1, cursor: { id: cursorId } } : {}),
    where,
    include: includeOption,
    orderBy: { createdAt: 'desc' },
  });
}

async function addProject(args: {
  title: string;
  description: string;
  content: string;
  githubRepository: string;
  tags: string[];
  coverImg?: string;
  email: string;
  liveUrl?: string;
}) {
  const {
    title,
    description,
    content,
    githubRepository,
    tags,
    coverImg,
    email,
    liveUrl,
  } = args;
  return await prisma.project.create({
    data: {
      title,
      description,
      content,
      githubRepository,
      tags,
      coverImg,
      liveUrl,
      author: {
        connect: {
          email,
        },
      },
    },
  });
}
