import { User } from '@prisma/client';
import { prisma } from '@/lib/prisma';

type UserWithOptionalProjects = User & {
  project?: { title: string }[];
};

export const getUsersWithProjects = async (
  users: UserWithOptionalProjects[]
) => {
  if (users.length === 0) return [];

  // If projects are already included on the user object, use them directly
  const hasLoadedProjects = users.every((u) => Array.isArray(u.project));

  let projectMap: Map<string, string[]>;

  if (hasLoadedProjects) {
    projectMap = new Map(
      users.map((u) => [u.id, (u.project ?? []).map((p) => p.title)])
    );
  } else {
    const userIds = users.map((user) => user.id);
    const projects = await prisma.project.findMany({
      where: { authorId: { in: userIds } },
      select: { authorId: true, title: true },
    });

    projectMap = new Map<string, string[]>();
    for (const project of projects) {
      const titles = projectMap.get(project.authorId) ?? [];
      titles.push(project.title);
      projectMap.set(project.authorId, titles);
    }
  }

  return users.map((user) => {
    const userProjects = projectMap.get(user.id) ?? [];
    return {
      id: user.id,
      name: user.name,
      title: user.title,
      username: user.username,
      skills: user.skills,
      description: user.description,
      profilePicture: user.image,
      role: userProjects.length > 0 ? 'GS' : 'NS',
      projects: userProjects,
      numberOfProjects: userProjects.length,
    };
  });
};
